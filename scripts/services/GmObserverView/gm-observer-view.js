/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import {
  CANVAS_SURFACE_COLORS,
  MODULE_ID,
  SYSTEM_ID,
  TOOLKIT_ID,
  VISIBILITY_CANVAS_COLORS,
  VISIBILITY_STATES,
} from '../../constants.js';
import { isTokenDefeated } from '../../chat/services/infra/shared-utils.js';
import { scheduleCanvasPerceptionUpdate } from '../../helpers/perception-refresh.js';
import { getCachedSettingValue } from '../../utils/setting-value-cache.js';
import { getDetectionBetween } from '../../stores/detection-map.js';
import { resolveGmObserverTokenPresentation } from './gm-observer-view-policy.js';
import {
  clearGmObserverWallHighlights,
  syncGmObserverWallHighlights,
} from './gm-observer-wall-highlights.js';

const SETTING_KEY = 'gmObserverView';
const SHOW_MODE_INDICATOR_SETTING_KEY = 'showGmObserverViewIndicator';
const SHOW_WALL_HIGHLIGHTS_SETTING_KEY = 'showGmObserverWallHighlights';
const DARKNESS_STRENGTH_SETTING_KEY = 'gmObserverViewDarknessOpacity';
const DEFAULT_DARKNESS_STRENGTH = 0.7;
const TOKEN_PRESENTATION_KEY = '_pvGmObserverViewPresentation';
const MODE_INDICATOR_ID = 'sf2e-sightlines-gm-observer-indicator';
const MODE_INDICATOR_POSITION_KEY = 'sf2e-sightlines-gm-observer-indicator-pos';
const MODE_INDICATOR_DRAG_THRESHOLD = 4;
const ACTIVE_BODY_CLASS = 'sf2e-sightlines-gm-observer-view-active';
const HIDDEN_FILTER_UNIFORMS = Object.freeze({
  stripeColor: colorNumberToRgb(VISIBILITY_CANVAS_COLORS.hidden),
  outlineColor: colorNumberToRgb(VISIBILITY_CANVAS_COLORS.hidden),
  stripeOpacity: 0,
  muteAmount: 0.25,
  brightness: 0.82,
});
const CONCEALED_FILTER_UNIFORMS = Object.freeze({
  stripeColor: colorNumberToRgb(VISIBILITY_CANVAS_COLORS.concealed),
  outlineColor: colorNumberToRgb(VISIBILITY_CANVAS_COLORS.concealed),
  stripeOpacity: 0,
  muteAmount: 0.25,
  brightness: 0.82,
});
const UNDETECTED_FILTER_UNIFORMS = Object.freeze({
  stripeColor: colorNumberToRgb(VISIBILITY_CANVAS_COLORS.undetected),
  outlineColor: colorNumberToRgb(VISIBILITY_CANVAS_COLORS.undetected),
  stripeOpacity: 0.24,
  stripeCross: 0,
  muteAmount: 0.45,
  brightness: 0.72,
});
const UNNOTICED_FILTER_UNIFORMS = Object.freeze({
  stripeColor: colorNumberToRgb(VISIBILITY_CANVAS_COLORS.unnoticed),
  outlineColor: colorNumberToRgb(VISIBILITY_CANVAS_COLORS.unnoticed),
  stripeOpacity: 0.24,
  // Crossed stripes tell it from Undetected without the colour
  stripeCross: 1,
  muteAmount: 0.45,
  brightness: 0.72,
});
const STATE_FILTER_UNIFORMS = Object.freeze({
  concealed: CONCEALED_FILTER_UNIFORMS,
  hidden: HIDDEN_FILTER_UNIFORMS,
  undetected: UNDETECTED_FILTER_UNIFORMS,
  unnoticed: UNNOTICED_FILTER_UNIFORMS,
});

let presentedTokens = new Set();
let tokenPresentationStates = new WeakMap();
let ownedTokenFilters = new WeakMap();
let ownedTokenOutlines = new WeakMap();
const compositeSoundwaveFilters = new WeakMap();
const ownedCompositeSoundwaveFilters = new WeakSet();
let hatchFilterClass = null;
const stateGlyphs = new Map();
let darknessColorState = null;
let primaryVisionModeState = null;
let detachedVisionSources = new Set();
let restoringDetachedVisionSources = 0;
let modeIndicatorCleanup = null;

export function hasGmObserverHiddenPresentation(token) {
  return token?.[TOKEN_PRESENTATION_KEY] === 'hidden';
}

function observerDarknessStrength() {
  const configured = Number(
    getCachedSettingValue(DARKNESS_STRENGTH_SETTING_KEY, DEFAULT_DARKNESS_STRENGTH),
  );
  if (!Number.isFinite(configured)) return DEFAULT_DARKNESS_STRENGTH;
  return Math.min(1, Math.max(0, configured));
}

function rgbColorNumber(value, fallback) {
  if (typeof value === 'string') {
    const match = value.trim().match(/^#?([0-9a-f]{6})$/i);
    if (match) return Number.parseInt(match[1], 16);
  }
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.min(0xffffff, Math.max(0, Math.round(numeric)));
}

function mixRgbColors(fromColor, toColor, amount) {
  const from = rgbColorNumber(fromColor, 0xd1d1ff);
  const to = rgbColorNumber(toColor, from);
  const mix = Math.min(1, Math.max(0, Number(amount) || 0));
  const channel = (shift) =>
    Math.round(((from >> shift) & 0xff) * (1 - mix) + ((to >> shift) & 0xff) * mix);
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

function hasCurrentObservers() {
  const tokens = globalThis.canvas?.tokens;
  if (tokens?._draggedToken && !isTokenDefeated(tokens._draggedToken)) return true;
  return (tokens?.controlled ?? []).some((token) => !isTokenDefeated(token));
}

function isPreviewToken(token) {
  return !!(
    token?._original ||
    token?._previewType ||
    token?.isPreview ||
    token?.document?.isPreview
  );
}

function isTokenCulled(token) {
  try {
    return typeof token?._testCulled === 'function' && token._testCulled() === true;
  } catch {
    return false;
  }
}

function getHatchFilterClass() {
  const BaseFilter = globalThis.foundry?.canvas?.rendering?.filters?.AbstractBaseFilter;
  if (!BaseFilter) return null;
  if (hatchFilterClass?.__pvBaseFilter === BaseFilter) return hatchFilterClass;

  hatchFilterClass = class GmObserverHatchFilter extends BaseFilter {
    static __pvBaseFilter = BaseFilter;

    static get defaultUniforms() {
      return {
        uSampler: null,
        ...UNDETECTED_FILTER_UNIFORMS,
        stripeSpacing: 18,
        stripeWidth: 0.09,
      };
    }

    static _createFragmentShader() {
      const precision = globalThis.PIXI?.Program?.defaultFragmentPrecision ?? 'mediump';
      return `
        precision ${precision} float;
        varying vec2 vTextureCoord;
        uniform sampler2D uSampler;
        uniform vec4 inputSize;
        uniform vec3 stripeColor;
        uniform vec3 outlineColor;
        uniform float stripeOpacity;
        uniform float stripeSpacing;
        uniform float stripeWidth;
        uniform float stripeCross;
        uniform float muteAmount;
        uniform float brightness;

        void main() {
          vec4 baseColor = texture2D(uSampler, vTextureCoord);
          vec2 pixel = vTextureCoord * inputSize.xy;
          vec2 texel = 1.35 / max(inputSize.xy, vec2(1.0));
          float nearbyAlpha = baseColor.a;
          nearbyAlpha = max(nearbyAlpha, texture2D(uSampler, vTextureCoord + vec2(texel.x, 0.0)).a);
          nearbyAlpha = max(nearbyAlpha, texture2D(uSampler, vTextureCoord - vec2(texel.x, 0.0)).a);
          nearbyAlpha = max(nearbyAlpha, texture2D(uSampler, vTextureCoord + vec2(0.0, texel.y)).a);
          nearbyAlpha = max(nearbyAlpha, texture2D(uSampler, vTextureCoord - vec2(0.0, texel.y)).a);
          nearbyAlpha = max(nearbyAlpha, texture2D(uSampler, vTextureCoord + texel).a);
          nearbyAlpha = max(nearbyAlpha, texture2D(uSampler, vTextureCoord - texel).a);
          nearbyAlpha = max(nearbyAlpha, texture2D(uSampler, vTextureCoord + vec2(texel.x, -texel.y)).a);
          nearbyAlpha = max(nearbyAlpha, texture2D(uSampler, vTextureCoord + vec2(-texel.x, texel.y)).a);

          float outline = smoothstep(0.04, 0.45, nearbyAlpha - baseColor.a) * 0.55;
          float hatch = max(
            step(1.0 - stripeWidth, fract((pixel.x + pixel.y) / stripeSpacing)),
            step(1.0 - stripeWidth, fract((pixel.x - pixel.y) / stripeSpacing)) * stripeCross
          ) * baseColor.a;
          float luminance = dot(baseColor.rgb, vec3(0.299, 0.587, 0.114));
          vec3 muted = mix(baseColor.rgb, vec3(luminance), muteAmount) * brightness;
          vec3 marked = mix(muted, outlineColor, 0.04 * baseColor.a);
          marked = mix(marked, stripeColor, hatch * stripeOpacity);
          vec3 outputColor = mix(marked, outlineColor, outline);
          gl_FragColor = vec4(outputColor, max(baseColor.a * 0.9, outline));
        }
      `;
    }
  };
  return hatchFilterClass;
}

/**
 * The Font Awesome character of a state's icon, read from its CSS class so that the canvas always
 * shows the icon the windows show.
 */
function stateGlyph(presentation) {
  if (stateGlyphs.has(presentation)) return stateGlyphs.get(presentation);
  const icon = document.createElement('i');
  icon.className = VISIBILITY_STATES[presentation]?.icon ?? '';
  document.body.append(icon);
  const character = getComputedStyle(icon, '::before').content?.match(/"(.)"/u)?.[1];
  const { fontFamily, fontWeight } = getComputedStyle(icon);
  icon.remove();
  // Not remembered while the icon font's stylesheet is still missing
  if (!character) return null;
  const glyph = { character, fontFamily, fontWeight };
  stateGlyphs.set(presentation, glyph);
  return glyph;
}

/**
 * Draw the state's icon on a graphite chip at the token's top right corner. The icon tells the
 * state without its colour, and the token art stays clean.
 */
function drawStateBadge(badge, token, presentation) {
  const glyph = stateGlyph(presentation);
  badge.visible = !!glyph;
  if (!glyph) return;
  const { background, icon } = badge;
  const gridSize = globalThis.canvas?.dimensions?.size ?? 100;
  const width = token.w ?? gridSize;
  const height = token.h ?? gridSize;
  const size = Math.min(gridSize * 0.34, width * 0.5, height * 0.5);
  // A token refreshes many times a second while it moves
  const drawn = `${presentation} ${width} ${height} ${gridSize}`;
  if (badge.drawn === drawn) return;
  badge.drawn = drawn;

  background.clear();
  background.lineStyle(Math.max(1, size * 0.05), CANVAS_SURFACE_COLORS.border, 1);
  background.beginFill(CANVAS_SURFACE_COLORS.panel, 1);
  background.drawRoundedRect(-size / 2, -size / 2, size, size, size * 0.16);
  background.endFill();

  icon.text = glyph.character;
  Object.assign(icon.style, {
    fontFamily: glyph.fontFamily,
    fontWeight: glyph.fontWeight,
    fontSize: Math.round(size * 0.58),
    fill: VISIBILITY_CANVAS_COLORS[presentation],
  });
  badge.position.set(width - size / 2, size / 2);
}

function createStateBadge() {
  const { Container, Graphics, Text } = globalThis.PIXI;
  if (!Graphics || !Text) return null;
  const badge = new Container();
  badge.background = badge.addChild(new Graphics());
  badge.icon = badge.addChild(new Text(''));
  badge.icon.anchor.set(0.5);
  // The canvas is often zoomed in past the size the text is drawn at
  badge.icon.resolution = 3;
  return badge;
}

function removeOwnedFilter(token, { destroy = false } = {}) {
  const owned = ownedTokenFilters.get(token);
  if (!owned) return false;
  const filters = owned.mesh?.filters;
  if (Array.isArray(filters)) {
    const index = filters.indexOf(owned.filter);
    if (index >= 0) filters.splice(index, 1);
  }
  if (destroy) {
    try {
      owned.filter?.destroy?.();
    } catch {
      /* best-effort GPU cleanup */
    }
    ownedTokenFilters.delete(token);
  }
  return true;
}

function removeOwnedOutline(token, { destroy = false } = {}) {
  const owned = ownedTokenOutlines.get(token);
  if (!owned) return false;
  try {
    owned.container?.parent?.removeChild?.(owned.container);
  } catch {
    /* token may already be destroyed */
  }
  if (destroy) {
    try {
      owned.outlineFilter?.destroy?.();
      owned.container?.destroy?.({ children: true });
    } catch {
      /* best-effort GPU cleanup */
    }
    ownedTokenOutlines.delete(token);
  }
  return true;
}

function renderTokenMeshWithFilter(mesh, filter, renderer) {
  if (!mesh || !filter || typeof mesh.render !== 'function') return;
  const originalFilters = mesh.filters;
  const originalTint = mesh.tint;
  const originalWorldAlpha = mesh.worldAlpha;
  const originalPluginName = mesh.pluginName;
  const pluginName =
    globalThis.foundry?.canvas?.rendering?.shaders?.BaseSamplerShader?.classPluginName;

  try {
    mesh.filters = [filter];
    mesh.tint = 0xffffff;
    mesh.worldAlpha = 1;
    if (pluginName) mesh.pluginName = pluginName;
    mesh.render(renderer);
  } finally {
    mesh.filters = originalFilters;
    mesh.tint = originalTint;
    mesh.worldAlpha = originalWorldAlpha;
    mesh.pluginName = originalPluginName;
  }
}

function colorNumberToRgba(color) {
  return [((color >> 16) & 0xff) / 255, ((color >> 8) & 0xff) / 255, (color & 0xff) / 255, 1];
}

function colorNumberToRgb(color) {
  return colorNumberToRgba(color).slice(0, 3);
}

function attachOwnedOutline(token, presentation) {
  const color = VISIBILITY_CANVAS_COLORS[presentation];
  const Container = globalThis.PIXI?.Container;
  const Sprite = globalThis.PIXI?.Sprite;
  const FilterClass =
    globalThis.foundry?.canvas?.rendering?.filters?.OutlineOverlayFilter;
  const mesh = token?.mesh;
  if (
    color === undefined ||
    !Container ||
    !FilterClass ||
    !mesh ||
    typeof token?.addChild !== 'function'
  ) {
    removeOwnedOutline(token);
    return null;
  }

  let owned = ownedTokenOutlines.get(token);
  if (owned?.mesh !== mesh || owned?.container?.destroyed) {
    removeOwnedOutline(token, { destroy: true });
    owned = null;
  }
  if (!owned) {
    const outlineFilter = FilterClass.create({
      outlineColor: colorNumberToRgba(color),
      knockout: true,
      wave: false,
    });
    outlineFilter.animated = false;
    outlineFilter.thickness = 2;

    const container = new Container();
    container.name = 'SF2e Sightlines GM Observer State Outline';
    let outlineSprite = null;
    let badge = null;
    if (typeof Sprite === 'function' && mesh.texture && typeof container.addChild === 'function') {
      try {
        outlineSprite = new Sprite({ texture: mesh.texture });
      } catch {
        outlineSprite = new Sprite(mesh.texture);
      }
      outlineSprite.filters = [outlineFilter];
      outlineSprite.eventMode = 'none';
      container.addChild(outlineSprite);
      badge = createStateBadge();
      if (badge) container.addChild(badge);
    } else {
      container.updateTransform = () => {};
      container.render = (renderer) => renderTokenMeshWithFilter(mesh, outlineFilter, renderer);
    }
    container._pvStateOutlineFilter = outlineFilter;
    owned = { container, outlineFilter, outlineSprite, badge, mesh };
    ownedTokenOutlines.set(token, owned);
  }

  try {
    Object.assign(owned.outlineFilter.uniforms, {
      outlineColor: colorNumberToRgba(color),
      // This layer is only the Observer state contour. Rendering its source
      // pixels for Hidden paints an orange copy of the token over Core's
      // animated hearing mesh and makes a static hue look like soundwaves.
      knockout: true,
      wave: false,
    });
    if (owned.badge) drawStateBadge(owned.badge, token, presentation);
    if (owned.outlineSprite) {
      const sprite = owned.outlineSprite;
      sprite.texture = mesh.texture;
      const localX = Number(mesh.position?.x ?? 0) - Number(token.position?.x ?? 0);
      const localY = Number(mesh.position?.y ?? 0) - Number(token.position?.y ?? 0);
      sprite.position?.set?.(localX, localY);
      sprite.anchor?.copyFrom?.(mesh.anchor);
      sprite.pivot?.copyFrom?.(mesh.pivot);
      sprite.skew?.copyFrom?.(mesh.skew);
      sprite.rotation = mesh.rotation ?? 0;
      if (Number.isFinite(mesh.width)) sprite.width = mesh.width;
      if (Number.isFinite(mesh.height)) sprite.height = mesh.height;
      sprite.visible = true;
      sprite.renderable = true;
      sprite.alpha = 1;
      sprite.tint = 0xffffff;
    }
    if (owned.container.parent !== token) token.addChild(owned.container);
    owned.container.eventMode = 'none';
    owned.container.interactive = false;
    owned.container.alpha = 1;
    owned.container.visible = true;
    owned.container.renderable = true;
    // State color belongs above Core's soundwave mesh; Foundry interaction chrome remains higher.
    owned.container.zIndex = 0.5;
    return owned.container;
  } catch {
    removeOwnedOutline(token, { destroy: true });
    return null;
  }
}

function attachOwnedFilter(token, presentation) {
  const mesh = token?.mesh;
  if (!mesh) return null;

  let owned = ownedTokenFilters.get(token);
  if (owned?.mesh !== mesh) {
    removeOwnedFilter(token, { destroy: true });
    owned = null;
  }

  if (!owned) {
    const FilterClass = getHatchFilterClass();
    if (!FilterClass) return null;
    owned = { mesh, filter: FilterClass.create({}) };
    owned.filter.padding = 5;
    ownedTokenFilters.set(token, owned);
  }

  mesh.filters ??= [];
  if (!mesh.filters.includes(owned.filter)) mesh.filters.push(owned.filter);
  Object.assign(
    owned.filter.uniforms,
    STATE_FILTER_UNIFORMS[presentation] ?? UNDETECTED_FILTER_UNIFORMS,
  );
  owned.filter.enabled = true;
  return owned.filter;
}

function captureOwnedChange(changes, surface, property, forced) {
  if (!surface || !(property in surface)) return;
  changes.push({ surface, property, original: surface[property], forced });
  surface[property] = forced;
}

function isSoundwaveFilter(filter) {
  if (!filter) return false;
  if (ownedCompositeSoundwaveFilters.has(filter)) return true;
  const modes = globalThis.CONFIG?.Canvas?.detectionModes ?? {};
  for (const modeId of ['hearing', 'feelTremor']) {
    try {
      if (modes[modeId]?.constructor?.getDetectionFilter?.() === filter) return true;
    } catch {
      /* unavailable detection mode */
    }
  }
  return false;
}

function compositeSoundwaveFilter(source) {
  if (!source || (typeof source !== 'object' && typeof source !== 'function')) return source;
  const cached = compositeSoundwaveFilters.get(source);
  if (cached) return cached;
  const FilterClass = globalThis.foundry?.canvas?.rendering?.filters?.OutlineOverlayFilter;
  if (!FilterClass?.create) return source;
  try {
    const filter = FilterClass.create({
      outlineColor: source.uniforms?.outlineColor ?? [1, 1, 1, 1],
      alphaThreshold: source.uniforms?.alphaThreshold ?? 0.6,
      knockout: false,
      wave: true,
    });
    filter.animated = source.animated ?? true;
    filter.thickness = source.thickness ?? 1;
    compositeSoundwaveFilters.set(source, filter);
    ownedCompositeSoundwaveFilters.add(filter);
    return filter;
  } catch {
    return source;
  }
}

function hiddenSoundwaveFilterForCurrentObservers(target) {
  const observers = [
    globalThis.canvas?.tokens?._draggedToken,
    ...(globalThis.canvas?.tokens?.controlled ?? []),
  ].filter((observer, index, all) =>
    observer && !isTokenDefeated(observer) && observer !== target &&
    typeof observer?.document?.getFlag === 'function' && all.indexOf(observer) === index,
  );
  const senses = observers.map(observer => getDetectionBetween(observer, target)?.sense);
  const modes = globalThis.CONFIG?.Canvas?.detectionModes ?? {};
  const modeId = senses.includes('hearing')
    ? 'hearing'
    : senses.some(sense => sense === 'tremorsense' || sense === 'feelTremor')
      ? 'feelTremor'
      // Hidden is a known-location, imprecise presentation. Core may clear its
      // transient detection filter before Observer View restores the token, so
      // use PF2e's hearing waves as the stable fallback for that stored state.
      : 'hearing';
  try {
    return modes[modeId]?.constructor?.getDetectionFilter?.() ?? null;
  } catch {
    return null;
  }
}

function hasActiveSoundwaveSurface(token) {
  const mesh = token?.detectionFilterMesh;
  return (
    isSoundwaveFilter(token?.detectionFilter) &&
    mesh?.visible === true &&
    mesh?.renderable === true &&
    Number(mesh?.alpha ?? 1) > 0
  );
}

function restoreTokenPresentation(token) {
  const state = tokenPresentationStates.get(token);
  if (state) {
    for (const change of state.changes) {
      try {
        if (change.surface?.[change.property] === change.forced) {
          change.surface[change.property] = change.original;
        }
      } catch {
        /* surface may have been destroyed by Core */
      }
    }
  }

  removeOwnedFilter(token);
  removeOwnedOutline(token);
  tokenPresentationStates.delete(token);
  presentedTokens.delete(token);
  try {
    delete token[TOKEN_PRESENTATION_KEY];
  } catch {
    token[TOKEN_PRESENTATION_KEY] = null;
  }
  return !!state;
}

function forceTokenArtVisible(token, { presentation }) {
  const changes = [];
  const hiddenSoundwaveFilter = presentation === 'hidden'
    ? compositeSoundwaveFilter(
      isSoundwaveFilter(token?.detectionFilter)
        ? token.detectionFilter
        : hiddenSoundwaveFilterForCurrentObservers(token),
    )
    : null;
  if (hiddenSoundwaveFilter && token?.detectionFilter !== hiddenSoundwaveFilter) {
    captureOwnedChange(changes, token, 'detectionFilter', hiddenSoundwaveFilter);
  }
  const preserveSoundwave =
    presentation !== 'concealed' && hasActiveSoundwaveSurface(token);
  const restoreHiddenSoundwave =
    presentation === 'hidden' && isSoundwaveFilter(token?.detectionFilter);
  captureOwnedChange(changes, token, 'visible', true);
  captureOwnedChange(changes, token, 'renderable', true);
  captureOwnedChange(changes, token?.mesh, 'visible', true);
  captureOwnedChange(changes, token?.mesh, 'renderable', true);
  captureOwnedChange(changes, token?.mesh, 'alpha', token?.document?.hidden ? 0.5 : 1);
  const coreWouldShowBorder =
    !token?.document?.isSecret &&
    (token?.controlled === true || token?.hover === true || token?.layer?.highlightObjects === true);
  if ((presentation === 'normal' || presentation === 'concealed') && coreWouldShowBorder) {
    captureOwnedChange(changes, token?.border, 'visible', true);
  }
  if (restoreHiddenSoundwave) {
    captureOwnedChange(changes, token?.detectionFilterMesh, 'visible', true);
    captureOwnedChange(changes, token?.detectionFilterMesh, 'renderable', true);
    captureOwnedChange(changes, token?.detectionFilterMesh, 'alpha', 1);
    captureOwnedChange(
      changes,
      token?.detectionFilterMesh,
      'blendMode',
      globalThis.PIXI?.BLEND_MODES?.NORMAL ?? 'normal',
    );
  } else if (!preserveSoundwave) {
    captureOwnedChange(changes, token?.detectionFilterMesh, 'visible', false);
    captureOwnedChange(changes, token?.detectionFilterMesh, 'renderable', false);
  }

  if (STATE_FILTER_UNIFORMS[presentation]) {
    attachOwnedFilter(token, presentation);
    attachOwnedOutline(token, presentation);
  } else {
    removeOwnedFilter(token, { destroy: true });
    removeOwnedOutline(token, { destroy: true });
  }

  tokenPresentationStates.set(token, { changes });
  presentedTokens.add(token);
  token[TOKEN_PRESENTATION_KEY] = presentation;
}

function expectedCoreVisibilityGroupState() {
  const canvas = globalThis.canvas;
  if (!canvas?.scene?.tokenVision) return false;
  if (!globalThis.game?.user?.isGM) return true;
  return !!canvas.effects?.visionSources?.some?.((source) => source?.active);
}

function detachVisualVisionSources() {
  const sources = Array.from(globalThis.canvas?.effects?.visionSources ?? []);
  let changed = false;
  for (const source of sources) {
    if (!source?.active || typeof source.remove !== 'function') continue;
    source.remove();
    if (source.active) continue;
    detachedVisionSources.add(source);
    changed = true;
  }
  return changed;
}

export function wrapGmObserverVisionSourceAdd(wrapped, ...args) {
  if (restoringDetachedVisionSources > 0 || !gmObserverView.isActive()) {
    return wrapped(...args);
  }

  // Foundry rebuilds token sources when `hidden` changes. Keep source geometry
  // current for AVS, but never activate it for an intermediate rendered frame.
  if (this?.active && typeof this.remove === 'function') this.remove();
  if (this) detachedVisionSources.add(this);
  return undefined;
}

function restoreDetachedVisionSources() {
  if (!detachedVisionSources.size) return false;
  let changed = false;
  for (const source of detachedVisionSources) {
    try {
      const object = source?.object;
      if (source?.destroyed || object?.destroyed) continue;
      if (object && 'vision' in object && object.vision !== source) continue;
      if (typeof source?.add !== 'function') continue;
      restoringDetachedVisionSources += 1;
      try {
        source.add();
      } finally {
        restoringDetachedVisionSources -= 1;
      }
      changed = true;
    } catch {
      /* the source may have been replaced while Observer View was active */
    }
  }
  detachedVisionSources = new Set();
  return changed;
}

function restorePrimaryVisionModePresentation() {
  if (!primaryVisionModeState) return;
  try {
    if (primaryVisionModeState.uniforms?.saturation === 0) {
      primaryVisionModeState.uniforms.saturation = primaryVisionModeState.saturation;
    }
  } catch {
    /* primary shader may already have been replaced or destroyed */
  }
  primaryVisionModeState = null;
}

function syncPrimaryVisionModePresentation() {
  const canvas = globalThis.canvas;
  const source = canvas?.visibility?.visionModeData?.source;
  const uniforms = canvas?.primary?.sprite?.shader?.uniforms;
  if (source?.visionMode?.id !== 'darkvision' || !uniforms || !('saturation' in uniforms)) {
    restorePrimaryVisionModePresentation();
    return false;
  }

  if (primaryVisionModeState?.uniforms !== uniforms) {
    restorePrimaryVisionModePresentation();
    primaryVisionModeState = { uniforms, saturation: uniforms.saturation };
  }

  // PF2e's monochrome darkvision is a final Primary-canvas shader, so it otherwise desaturates
  // Observer View's token-only hatch and outline after those markings have rendered.
  uniforms.saturation = 0;
  return true;
}

function restoreCanvasPresentation() {
  let darknessChanged = false;
  const visionSourcesChanged = restoreDetachedVisionSources();
  restorePrimaryVisionModePresentation();
  const visibility = globalThis.canvas?.visibility;
  if (visibility && 'visible' in visibility) {
    visibility.visible = expectedCoreVisibilityGroupState();
  }

  if (darknessColorState) {
    try {
      if (
        darknessColorState.config?.darknessColor === darknessColorState.appliedColor &&
        darknessColorState.appliedColor !== darknessColorState.originalColor
      ) {
        darknessColorState.config.darknessColor = darknessColorState.originalColor;
        globalThis.canvas?.environment?.initialize?.();
        darknessChanged = true;
      }
    } catch {
      /* canvas may already be torn down */
    }
    darknessColorState = null;
  }
  return darknessChanged || visionSourcesChanged;
}

function syncDarknessColor() {
  const config = globalThis.CONFIG?.Canvas;
  if (!config || !('darknessColor' in config)) return false;
  const observerColor = globalThis.CONFIG?.PF2E?.Canvas?.darkness?.gmVision ?? 0xd1d1ff;

  if (darknessColorState?.config !== config) {
    darknessColorState = {
      config,
      originalColor: config.darknessColor,
      appliedColor: null,
    };
  } else if (config.darknessColor !== darknessColorState.appliedColor) {
    // Respect a new base color supplied by Core, PF2e, or another module while active.
    darknessColorState.originalColor = config.darknessColor;
  }

  const appliedColor = mixRgbColors(
    observerColor,
    darknessColorState.originalColor,
    observerDarknessStrength(),
  );
  darknessColorState.appliedColor = appliedColor;
  if (config.darknessColor === appliedColor) return false;

  config.darknessColor = appliedColor;
  try {
    globalThis.canvas?.environment?.initialize?.();
  } catch {
    /* environment may still be drawing */
  }
  return true;
}

function syncCanvasPresentation() {
  if (!gmObserverView.isActive()) {
    return { active: false, darknessChanged: restoreCanvasPresentation() };
  }

  const visionSourcesChanged = detachVisualVisionSources();
  const visibility = globalThis.canvas?.visibility;
  if (visibility && 'visible' in visibility) visibility.visible = false;
  const darknessChanged = syncDarknessColor();
  syncPrimaryVisionModePresentation();
  return { active: true, darknessChanged, visionSourcesChanged };
}

function refreshSceneControls() {
  try {
    globalThis.ui?.controls?.render?.();
  } catch {
    /* scene controls may not be rendered */
  }
}

function localizeOrFallback(key, fallback) {
  const localized = globalThis.game?.i18n?.localize?.(key);
  return localized && localized !== key ? localized : fallback;
}

function parseIndicatorCoordinate(value) {
  const coordinate = typeof value === 'number' ? value : Number.parseFloat(value);
  return Number.isFinite(coordinate) ? coordinate : null;
}

function clampIndicatorPosition(indicator, left, top) {
  const viewportWidth = globalThis.window?.innerWidth ?? 0;
  const viewportHeight = globalThis.window?.innerHeight ?? 0;
  const maxLeft = Math.max(0, viewportWidth - indicator.offsetWidth);
  const maxTop = Math.max(0, viewportHeight - indicator.offsetHeight);
  return {
    left: Math.max(0, Math.min(left, maxLeft)),
    top: Math.max(0, Math.min(top, maxTop)),
  };
}

function setIndicatorPosition(indicator, left, top) {
  const position = clampIndicatorPosition(indicator, left, top);
  indicator.style.left = `${position.left}px`;
  indicator.style.top = `${position.top}px`;
  indicator.style.transform = 'none';
  return position;
}

function restoreIndicatorPosition(indicator) {
  try {
    const saved = globalThis.localStorage?.getItem?.(MODE_INDICATOR_POSITION_KEY);
    if (!saved) return;
    const position = JSON.parse(saved);
    const left = parseIndicatorCoordinate(position?.left);
    const top = parseIndicatorCoordinate(position?.top);
    if (left !== null && top !== null) setIndicatorPosition(indicator, left, top);
  } catch {
    /* local storage may be unavailable */
  }
}

function saveIndicatorPosition(indicator) {
  const left = parseIndicatorCoordinate(indicator.style.left);
  const top = parseIndicatorCoordinate(indicator.style.top);
  if (left === null || top === null) return;

  try {
    globalThis.localStorage?.setItem?.(
      MODE_INDICATOR_POSITION_KEY,
      JSON.stringify({ left, top }),
    );
  } catch {
    /* local storage may be unavailable */
  }
}

function makeModeIndicatorDraggable(indicator) {
  const drag = {
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    offsetX: 0,
    offsetY: 0,
    originLeft: 0,
    originTop: 0,
    currentLeft: 0,
    currentTop: 0,
    maxLeft: 0,
    maxTop: 0,
    resetTimer: null,
  };

  const resetMoved = () => {
    drag.moved = false;
    drag.resetTimer = null;
  };
  const onMouseDown = (event) => {
    if (event.button !== 0) return;
    if (drag.resetTimer) globalThis.clearTimeout(drag.resetTimer);
    drag.active = true;
    drag.moved = false;
    drag.startX = event.clientX;
    drag.startY = event.clientY;
    const bounds = indicator.getBoundingClientRect();
    drag.offsetX = event.clientX - bounds.left;
    drag.offsetY = event.clientY - bounds.top;
    drag.originLeft = bounds.left;
    drag.originTop = bounds.top;
    drag.currentLeft = bounds.left;
    drag.currentTop = bounds.top;
    drag.maxLeft = Math.max(0, (globalThis.window?.innerWidth ?? 0) - indicator.offsetWidth);
    drag.maxTop = Math.max(0, (globalThis.window?.innerHeight ?? 0) - indicator.offsetHeight);
    indicator.classList.add('dragging');
  };
  const onMouseMove = (event) => {
    if (!drag.active) return;
    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(deltaX, deltaY) > MODE_INDICATOR_DRAG_THRESHOLD) {
      drag.moved = true;
      const origin = setIndicatorPosition(indicator, drag.originLeft, drag.originTop);
      drag.originLeft = origin.left;
      drag.originTop = origin.top;
    }
    if (!drag.moved) return;
    event.preventDefault();
    drag.currentLeft = Math.max(0, Math.min(event.clientX - drag.offsetX, drag.maxLeft));
    drag.currentTop = Math.max(0, Math.min(event.clientY - drag.offsetY, drag.maxTop));
    indicator.style.transform = `translate3d(${drag.currentLeft - drag.originLeft}px, ${drag.currentTop - drag.originTop}px, 0)`;
  };
  const onMouseUp = () => {
    if (!drag.active) return;
    drag.active = false;
    indicator.classList.remove('dragging');
    if (!drag.moved) return;
    setIndicatorPosition(indicator, drag.currentLeft, drag.currentTop);
    saveIndicatorPosition(indicator);
    drag.resetTimer = globalThis.setTimeout(resetMoved, 50);
  };
  const onClick = (event) => {
    if (drag.moved) {
      event.preventDefault();
      event.stopPropagation();
      if (drag.resetTimer) globalThis.clearTimeout(drag.resetTimer);
      resetMoved();
      return;
    }
    gmObserverView.setEnabled(false);
  };
  const onResize = () => {
    const bounds = indicator.getBoundingClientRect();
    setIndicatorPosition(indicator, bounds.left, bounds.top);
    saveIndicatorPosition(indicator);
  };

  indicator.addEventListener('mousedown', onMouseDown);
  indicator.addEventListener('click', onClick);
  globalThis.document.addEventListener('mousemove', onMouseMove);
  globalThis.document.addEventListener('mouseup', onMouseUp);
  globalThis.window?.addEventListener?.('resize', onResize);
  restoreIndicatorPosition(indicator);

  return () => {
    if (drag.resetTimer) globalThis.clearTimeout(drag.resetTimer);
    indicator.removeEventListener('mousedown', onMouseDown);
    indicator.removeEventListener('click', onClick);
    globalThis.document.removeEventListener('mousemove', onMouseMove);
    globalThis.document.removeEventListener('mouseup', onMouseUp);
    globalThis.window?.removeEventListener?.('resize', onResize);
  };
}

function syncModeIndicator(active) {
  const document = globalThis.document;
  if (!document?.body) return;

  document.body.classList.toggle(ACTIVE_BODY_CLASS, active);
  const existing = document.getElementById(MODE_INDICATOR_ID);
  const showIndicator =
    active && getCachedSettingValue(SHOW_MODE_INDICATOR_SETTING_KEY, true) !== false;
  if (!showIndicator) {
    modeIndicatorCleanup?.();
    modeIndicatorCleanup = null;
    existing?.remove();
    return;
  }
  if (existing) return;

  const indicator = document.createElement('button');
  indicator.id = MODE_INDICATOR_ID;
  indicator.type = 'button';
  indicator.className = `${MODULE_ID} ${TOOLKIT_ID} pv-float`;
  indicator.setAttribute('aria-pressed', 'true');
  indicator.title = localizeOrFallback(
    'SF2E_SIGHTLINES.GM_OBSERVER_VIEW_INDICATOR.hint',
    'GM Observer View is active. Drag to move; click to disable.',
  );

  const icon = document.createElement('i');
  icon.className = 'fa-solid fa-eye';
  icon.setAttribute('aria-hidden', 'true');

  const label = document.createElement('span');
  label.className = 'sf2e-sightlines-gm-observer-indicator-label';
  label.textContent = localizeOrFallback(
    'SF2E_SIGHTLINES.GM_OBSERVER_VIEW_INDICATOR.label',
    'GM Observer View',
  );

  indicator.append(icon, label);
  document.body.appendChild(indicator);
  modeIndicatorCleanup = makeModeIndicatorDraggable(indicator);
}

function schedulePerceptionRefresh({ refreshLighting = false } = {}) {
  scheduleCanvasPerceptionUpdate({
    initializeVisionModes: true,
    refreshVision: true,
    ...(refreshLighting ? { refreshLighting: true } : {}),
    refreshSounds: true,
    refreshOcclusion: true,
  });
}

async function disableCompetingGmVision() {
  try {
    if (globalThis.game?.settings?.get?.(SYSTEM_ID, 'gmVision') === true) {
      await globalThis.game.settings.set(SYSTEM_ID, 'gmVision', false);
    }
  } catch {
    /* PF2e GM Vision is unavailable */
  }

  try {
    const external = globalThis.game?.modules?.get?.('gm-vision');
    if (external?.active && globalThis.game?.settings?.get?.('gm-vision', 'active') === true) {
      await globalThis.game.settings.set('gm-vision', 'active', false);
    }
  } catch {
    /* external GM Vision is absent or has no active setting */
  }
}

export const gmObserverView = {
  isActive() {
    if (!globalThis.game?.user?.isGM || !globalThis.canvas?.ready) return false;
    if (globalThis.canvas?.scene?.tokenVision === false) return false;
    return getCachedSettingValue(SETTING_KEY, false) === true;
  },

  beforeCoreTokenRefresh(token) {
    return token ? restoreTokenPresentation(token) : false;
  },

  afterCoreTokenRefresh(token, { coreVisible = false, sightlinesState = null } = {}) {
    if (!token) return 'unchanged';
    restoreTokenPresentation(token);

    const presentation = resolveGmObserverTokenPresentation({
      active: this.isActive(),
      controlled: token.controlled === true,
      preview: isPreviewToken(token),
      filteredOut: token.isFilteredOut === true,
      culled: isTokenCulled(token),
      hasObservers: hasCurrentObservers(),
      coreVisible,
      sightlinesState,
    });
    if (presentation === 'unchanged') {
      removeOwnedFilter(token, { destroy: true });
      removeOwnedOutline(token, { destroy: true });
      return presentation;
    }

    forceTokenArtVisible(token, { presentation });
    return presentation;
  },

  syncCanvas() {
    const result = syncCanvasPresentation();
    if (result.visionSourcesChanged) schedulePerceptionRefresh({ refreshLighting: true });
    return result.active;
  },

  refresh({ perception = true } = {}) {
    let refreshLighting = false;
    if (!this.isActive()) refreshLighting = this.clear({ restoreCanvas: true });
    else {
      ({ darknessChanged: refreshLighting } = syncCanvasPresentation());
      syncModeIndicator(true);
    }
    this.refreshWallHighlights();
    if (perception) schedulePerceptionRefresh({ refreshLighting });
    refreshSceneControls();
  },

  clear({ restoreCanvas = true } = {}) {
    for (const token of presentedTokens) {
      restoreTokenPresentation(token);
      removeOwnedFilter(token, { destroy: true });
      removeOwnedOutline(token, { destroy: true });
    }
    presentedTokens = new Set();
    tokenPresentationStates = new WeakMap();
    ownedTokenFilters = new WeakMap();
    ownedTokenOutlines = new WeakMap();
    syncModeIndicator(false);
    clearGmObserverWallHighlights();
    if (restoreCanvas) return restoreCanvasPresentation();
    primaryVisionModeState = null;
    detachedVisionSources = new Set();
    return false;
  },

  async setEnabled(enabled) {
    if (!globalThis.game?.user?.isGM) return false;
    if (enabled) await disableCompetingGmVision();
    await globalThis.game?.settings?.set?.(MODULE_ID, SETTING_KEY, !!enabled);
    this.refresh();
    return !!enabled;
  },

  async toggle() {
    return this.setEnabled(!this.isActive());
  },

  refreshWallHighlights({ redraw = false } = {}) {
    return syncGmObserverWallHighlights({
      active: this.isActive(),
      enabled: getCachedSettingValue(SHOW_WALL_HIGHLIGHTS_SETTING_KEY, false) === true,
      redraw,
    });
  },

  registerHooks() {
    if (globalThis.__sf2eSightlinesGmObserverViewHooksRegistered) return;
    globalThis.__sf2eSightlinesGmObserverViewHooksRegistered = true;

    globalThis.Hooks?.on?.('canvasReady', async () => {
      if (this.isActive()) await disableCompetingGmVision();
      this.refresh();
    });
    globalThis.Hooks?.on?.('sightRefresh', () => this.syncCanvas());
    globalThis.Hooks?.on?.('lightingRefresh', () => this.syncCanvas());
    globalThis.Hooks?.on?.('controlToken', () => {
      if (this.isActive()) this.refresh();
    });
    globalThis.Hooks?.on?.('updateUser', (user, changes) => {
      if (user?.id === globalThis.game?.user?.id && Object.hasOwn(changes ?? {}, 'role')) {
        this.refresh();
      }
    });
    let wallRedrawQueued = false;
    for (const event of ['createWall', 'updateWall', 'deleteWall']) {
      globalThis.Hooks?.on?.(event, () => {
        if (
          wallRedrawQueued ||
          !this.isActive() ||
          getCachedSettingValue(SHOW_WALL_HIGHLIGHTS_SETTING_KEY, false) !== true
        ) return;
        wallRedrawQueued = true;
        const schedule = globalThis.requestAnimationFrame ?? ((callback) => setTimeout(callback, 0));
        schedule(() => {
          wallRedrawQueued = false;
          this.refreshWallHighlights({ redraw: true });
        });
      });
    }
    globalThis.Hooks?.on?.('canvasTearDown', () => this.clear({ restoreCanvas: false }));
  },
};
