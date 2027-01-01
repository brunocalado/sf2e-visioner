/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID, TOOLKIT_ID } from '../../constants.js';
import { markTooltipBadgeElement } from './hover-tooltip-badge-hover.js';

export const TOOLTIP_SENSE_ICONS = {
  tremorsense: 'fa-solid fa-tower-broadcast',
  lifesense: 'fa-solid fa-heartbeat',
  thoughtsense: 'fa-solid fa-brain',
  scent: 'fa-solid fa-nose',
  hearing: 'fa-solid fa-ear-listen',
  'greater-darkvision': 'fa-solid fa-moon',
  greaterDarkvision: 'fa-solid fa-moon',
  darkvision: 'fa-regular fa-moon',
  'low-light-vision': 'fa-solid fa-moon-over-sun',
  lowLightVision: 'fa-solid fa-moon-over-sun',
  'see-invisibility': 'fa-solid fa-person-rays',
  'light-perception': 'fa-solid fa-eye',
  vision: 'fa-solid fa-eye',
  echolocation: 'fa-solid fa-wave-pulse',
};

function applyIconClasses(element, iconClass) {
  const classes = String(iconClass ?? '')
    .split(/\s+/)
    .filter(Boolean);
  if (classes.length) {
    element.classList.add(...classes);
  }
}

function createPositionedTooltipBadgeContainer({ left, top, tooltipLabel = '' }) {
  const el = document.createElement('div');
  el.classList.add(MODULE_ID, TOOLKIT_ID);
  el.style.position = 'fixed';
  el.style.pointerEvents = 'auto';
  el.style.cursor = 'pointer';
  el.style.zIndex = '15';
  el.style.left = '0';
  el.style.top = '0';
  el.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  el.style.willChange = 'transform';
  markTooltipBadgeElement(el);
  if (tooltipLabel) {
    el.dataset.tooltip = tooltipLabel;
    el.setAttribute('aria-label', tooltipLabel);
  }
  return el;
}

function createBadgeSurface({ width, height, classes }) {
  const badge = document.createElement('span');
  badge.classList.add('pv-float', 'pv-state-badge', ...classes);
  badge.style.setProperty('--sf2e-sightlines-tooltip-badge-width', `${width}px`);
  badge.style.setProperty('--sf2e-sightlines-tooltip-badge-height', `${height}px`);
  return badge;
}

const TOOLTIP_BADGE_LAYER_ID = 'sf2e-sightlines-tooltip-badge-layer';

export function getTooltipBadgeLayer() {
  let layer = document.getElementById(TOOLTIP_BADGE_LAYER_ID);
  if (layer?.isConnected) return layer;
  layer = document.createElement('div');
  layer.id = TOOLTIP_BADGE_LAYER_ID;
  layer.style.position = 'fixed';
  layer.style.inset = '0';
  layer.style.pointerEvents = 'none';
  layer.style.contain = 'strict';
  layer.style.zIndex = '15';
  document.body.appendChild(layer);
  return layer;
}

export function getTooltipSenseIcon(sense) {
  return TOOLTIP_SENSE_ICONS[sense] || 'fa-solid fa-eye';
}

export function createVisibilityTooltipBadge({
  left,
  top,
  stateClass,
  iconClass,
  kind = 'visibility',
  tooltipLabel = '',
  badgeWidth,
  badgeHeight,
}) {
  const el = createPositionedTooltipBadgeContainer({ left, top, tooltipLabel });
  const badge = createBadgeSurface({
    width: badgeWidth,
    height: badgeHeight,
    classes: [
      'sf2e-sightlines-tooltip-badge',
      kind === 'cover' ? `cover-${stateClass}` : `visibility-${stateClass}`,
    ],
  });

  const icon = document.createElement('i');
  applyIconClasses(icon, iconClass);
  badge.appendChild(icon);
  el.appendChild(badge);
  return el;
}

export function createSenseTooltipBadge({
  left,
  top,
  sense,
  badgeWidth,
  badgeHeight,
  iconPx,
}) {
  const el = createPositionedTooltipBadgeContainer({ left, top });
  const badge = createBadgeSurface({
    width: badgeWidth,
    height: badgeHeight,
    classes: ['sf2e-sightlines-sense-badge'],
  });

  const icon = document.createElement('i');
  applyIconClasses(icon, getTooltipSenseIcon(sense));
  icon.style.fontSize = `${iconPx}px`;
  badge.appendChild(icon);
  el.appendChild(badge);
  return el;
}

export function createCoverTooltipBadge({
  left,
  top,
  iconClass,
  coverState,
  badgeWidth,
  badgeHeight,
  isManualCover = false,
}) {
  const el = createPositionedTooltipBadgeContainer({ left, top });
  const badge = createBadgeSurface({
    width: badgeWidth,
    height: badgeHeight,
    classes: ['sf2e-sightlines-tooltip-badge', `cover-${coverState}`],
  });

  const icon = document.createElement('i');
  applyIconClasses(icon, iconClass);
  badge.appendChild(icon);

  if (isManualCover) {
    const cog = document.createElement('i');
    cog.classList.add('fa-solid', 'fa-cog', 'pv-badge-manual');
    badge.appendChild(cog);
  }

  el.appendChild(badge);
  return el;
}

export function createSenseSuppressionOverlay({
  parentBadgeEl,
  suppressedSenses,
  iconPx,
  getSenseLabel,
  formatTooltip,
}) {
  const labels = [...suppressedSenses].map((sense) => getSenseLabel(sense));
  const tooltipText = formatTooltip(labels);
  const overlaySize = Math.max(10, Math.round(iconPx * 0.7));
  const el = document.createElement('div');
  el.classList.add('pv-badge-suppressed');
  el.style.setProperty('--pv-suppressed-size', `${overlaySize}px`);
  el.dataset.tooltip = tooltipText;
  el.dataset.tooltipDirection = 'UP';

  const icon = document.createElement('i');
  icon.classList.add('fa-solid', 'fa-ban');
  el.appendChild(icon);

  const badgeSpan = parentBadgeEl.querySelector('span');
  (badgeSpan ?? parentBadgeEl).appendChild(el);
  return el;
}

export function createVisibilityFactorBadge({
  iconClass,
  state,
  iconSize = 16,
  bgSize = 40,
  zIndex = '1000',
  left = null,
  top = null,
}) {
  const badgeEl = document.createElement('div');
  badgeEl.classList.add(MODULE_ID, TOOLKIT_ID);
  badgeEl.style.position = 'fixed';
  badgeEl.style.pointerEvents = 'auto';
  badgeEl.style.cursor = 'pointer';
  badgeEl.style.zIndex = zIndex;
  badgeEl.style.left = '0';
  badgeEl.style.top = '0';
  badgeEl.style.willChange = 'transform';
  markTooltipBadgeElement(badgeEl);
  if (Number.isFinite(left) && Number.isFinite(top)) {
    badgeEl.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  }

  const badge = createBadgeSurface({
    width: bgSize,
    height: bgSize,
    classes: ['sf2e-sightlines-factor-badge', `visibility-${state}`],
  });

  const icon = document.createElement('i');
  applyIconClasses(icon, iconClass);
  icon.style.fontSize = `${iconSize}px`;
  badge.appendChild(icon);
  badgeEl.appendChild(badge);
  return badgeEl;
}

function appendFactorTooltipLine(container, line) {
  const lineEl = document.createElement('div');

  if (line && typeof line === 'object') {
    if (line.bullet) lineEl.append('• ');
    if (line.emphasized) {
      const strong = document.createElement('strong');
      strong.textContent = line.text ?? '';
      lineEl.appendChild(strong);
    } else {
      lineEl.append(line.text ?? '');
    }
  } else {
    const strongBulletMatch = String(line).match(/^&bull;\s*<strong>(.*)<\/strong>$/u);
    if (!strongBulletMatch) {
      lineEl.textContent = String(line).replaceAll('&bull;', '•');
      container.appendChild(lineEl);
      return;
    }

    lineEl.append('• ');
    const strong = document.createElement('strong');
    strong.textContent = strongBulletMatch[1];
    lineEl.appendChild(strong);
  }

  container.appendChild(lineEl);
}

export function createVisibilityFactorTooltip({ lines, fallbackText = '' }) {
  const tooltipEl = document.createElement('div');
  tooltipEl.classList.add(MODULE_ID, TOOLKIT_ID);
  tooltipEl.style.position = 'fixed';
  tooltipEl.style.pointerEvents = 'none';
  tooltipEl.style.zIndex = '2000';
  tooltipEl.style.display = 'none';
  tooltipEl.style.left = '0';
  tooltipEl.style.top = '0';
  tooltipEl.style.willChange = 'transform';

  const content = document.createElement('div');
  content.classList.add('pv-float', 'pv-factor-tooltip');

  const visibleLines = lines?.length ? lines : [fallbackText];
  visibleLines.forEach((line) => appendFactorTooltipLine(content, line));
  tooltipEl.appendChild(content);
  return tooltipEl;
}
