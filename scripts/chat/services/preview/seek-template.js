/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

// Facade around seek template helpers to keep UI layer clean

import { MODULE_ID } from '../../../constants.js';

const SEEK_TEMPLATE_PLACEMENT_LIMIT_SETTING = 'seekTemplateMaxPlacementDistance';
const SEEK_LINE_WIDTH_FEET = 5;

function collectionToArray(collection) {
  if (!collection) return [];
  if (Array.isArray(collection)) return collection;
  if (Array.isArray(collection.contents)) return collection.contents;
  if (typeof collection.values === 'function') return Array.from(collection.values());
  try {
    return Array.from(collection);
  } catch (_) {
    return [];
  }
}

function isSeekTemplateDocument(region) {
  const flags = region?.flags?.[MODULE_ID];
  return !!(flags?.seekPreviewManual || flags?.seekTemplate);
}

function getSeekTemplateDocuments({ actorId = null, messageId = null, userId = null } = {}) {
  return collectionToArray(canvas?.scene?.regions).filter((region) => {
    if (!isSeekTemplateDocument(region)) return false;
    const flags = region.flags[MODULE_ID];
    if (actorId && flags.actorTokenId !== actorId) return false;
    if (messageId && flags.messageId !== messageId) return false;
    if (userId && flags.userId !== userId) return false;
    return true;
  });
}

export function findSeekTemplateDocument(filters = {}) {
  return getSeekTemplateDocuments(filters)[0] || null;
}

export function hasSeekTemplateDocument(filters = {}) {
  return !!findSeekTemplateDocument(filters);
}

function buildSeekRegionData(actionData, { templateType, radiusFeet, levels }) {
  const { size, distance } = getGridDistanceScale();
  const pixels = (feet) => (feet / distance) * size;
  const origin = { x: 0, y: 0, gridBased: false };
  const shapes = {
    circle: { type: 'circle', ...origin, radius: pixels(radiusFeet) },
    cone: {
      type: 'cone',
      ...origin,
      radius: pixels(radiusFeet),
      angle: 90,
      rotation: 0,
      curvature: 'round',
    },
    ray: {
      type: 'line',
      ...origin,
      length: pixels(radiusFeet),
      width: pixels(SEEK_LINE_WIDTH_FEET),
      rotation: 0,
    },
  };
  return {
    name: game.i18n.localize('SF2E_SIGHTLINES.SEEK_AUTOMATION.SETUP_TEMPLATE'),
    // Saved in the region, so it is a value and not a token
    color: game.user?.color || '#ff9800',
    shapes: [shapes[templateType] ?? shapes.circle],
    levels,
    visibility: CONST.REGION_VISIBILITY.ALWAYS,
    highlightMode: 'coverage',
    ownership: { [game.userId]: CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER },
    flags: {
      [MODULE_ID]: {
        seekPreviewManual: true,
        messageId: actionData.messageId,
        actorTokenId: actionData.actor.id,
        userId: game.userId,
      },
      'pf2e-toolbelt': { betterTemplate: { skip: true } },
    },
  };
}

export function getTemplateStateFromDocument(region) {
  const shape = collectionToArray(region?.shapes)[0];
  const { size, distance } = getGridDistanceScale();
  return {
    center: { x: shape?.x ?? 0, y: shape?.y ?? 0 },
    radiusFeet: ((shape?.radius ?? shape?.length ?? 0) / size) * distance,
    templateType: shape?.type === 'line' ? 'ray' : shape?.type || 'circle',
    geometry: {
      direction: Number(shape?.rotation ?? 0),
      angle: Number(shape?.angle ?? 90),
    },
    levels: collectionToArray(region?.levels),
  };
}

function getGridDistanceScale() {
  const grid = canvas?.scene?.grid || canvas?.grid?.grid || canvas?.grid || {};
  const size = Number(grid.size ?? 100);
  const distance = Number(grid.distance ?? 5);
  return {
    size: Number.isFinite(size) && size > 0 ? size : 100,
    distance: Number.isFinite(distance) && distance > 0 ? distance : 5,
  };
}

function getTokenCenter(token) {
  const directCenter = token?.center || token?.object?.center;
  if (Number.isFinite(directCenter?.x) && Number.isFinite(directCenter?.y)) {
    return { x: Number(directCenter.x), y: Number(directCenter.y) };
  }

  const document = token?.document || token;
  const x = Number(document?.x);
  const y = Number(document?.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;

  const { size } = getGridDistanceScale();
  const width = Number(document?.width ?? 1);
  const height = Number(document?.height ?? 1);
  return {
    x: x + ((Number.isFinite(width) && width > 0 ? width : 1) * size) / 2,
    y: y + ((Number.isFinite(height) && height > 0 ? height : 1) * size) / 2,
  };
}

function getSeekTemplateMaxPlacementDistance() {
  const value = Number(
    game?.settings?.get?.(MODULE_ID, SEEK_TEMPLATE_PLACEMENT_LIMIT_SETTING) ?? 0,
  );
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function getDistanceFeetBetweenPoints(from, to) {
  const { size, distance } = getGridDistanceScale();
  const pixelDistance = Math.hypot(Number(to.x) - from.x, Number(to.y) - from.y);
  return (pixelDistance / size) * distance;
}

export function clampSeekTemplatePlacement(actionData, center) {
  const maxDistanceFeet = getSeekTemplateMaxPlacementDistance();
  const centerMaxDistanceFeet = getSeekTemplateMaxPlacementDistance();
  if (maxDistanceFeet <= 0 || !Number.isFinite(center?.x) || !Number.isFinite(center?.y)) {
    return {
      center,
      clamped: false,
      distanceFeet: 0,
      pointerDistanceFeet: 0,
      maxDistanceFeet,
      centerMaxDistanceFeet,
    };
  }

  const origin = getTokenCenter(actionData?.actor);
  if (!origin) {
    return {
      center,
      clamped: false,
      distanceFeet: 0,
      pointerDistanceFeet: 0,
      maxDistanceFeet,
      centerMaxDistanceFeet,
    };
  }

  const pointerDistanceFeet = getDistanceFeetBetweenPoints(origin, center);
  if (pointerDistanceFeet <= centerMaxDistanceFeet + 0.000001) {
    return {
      center: { x: Number(center.x), y: Number(center.y) },
      clamped: false,
      distanceFeet: pointerDistanceFeet,
      pointerDistanceFeet,
      maxDistanceFeet,
      centerMaxDistanceFeet,
    };
  }

  const { size, distance } = getGridDistanceScale();
  const maxDistancePixels = (centerMaxDistanceFeet / distance) * size;
  const dx = Number(center.x) - origin.x;
  const dy = Number(center.y) - origin.y;
  const pixelDistance = Math.hypot(dx, dy);
  if (pixelDistance <= 0) {
    return {
      center: { x: origin.x, y: origin.y },
      clamped: false,
      distanceFeet: 0,
      pointerDistanceFeet,
      maxDistanceFeet,
      centerMaxDistanceFeet,
    };
  }

  const scale = maxDistancePixels / pixelDistance;
  return {
    center: {
      x: origin.x + dx * scale,
      y: origin.y + dy * scale,
    },
    clamped: true,
    distanceFeet: centerMaxDistanceFeet,
    pointerDistanceFeet,
    maxDistanceFeet,
    centerMaxDistanceFeet,
  };
}

async function deleteSeekTemplateDocuments(regions) {
  const ids = regions.map((region) => region.id).filter(Boolean);
  if (!ids.length) return;
  try {
    await canvas.scene.deleteEmbeddedDocuments('Region', ids);
  } catch (_) {}
}

function createPlacementLimitRangeIndicator(actionData) {
  const maxDistanceFeet = getSeekTemplateMaxPlacementDistance();
  const origin = getTokenCenter(actionData?.actor);
  if (maxDistanceFeet <= 0 || !origin || !globalThis.PIXI?.Graphics) return null;

  const { size, distance } = getGridDistanceScale();
  const radiusPixels = (maxDistanceFeet / distance) * size;
  const graphics = new PIXI.Graphics();
  try {
    graphics.lineStyle(2, 0x2196f3, 0.8);
    graphics.beginFill(0x2196f3, 0.05);
    graphics.drawCircle(origin.x, origin.y, radiusPixels);
    graphics.endFill();
    graphics.zIndex = 9999;
    const parent = canvas?.controls || canvas?.stage;
    parent?.addChild?.(graphics);
    return graphics;
  } catch (_) {
    graphics.destroy?.({ children: true });
    return null;
  }
}

/**
 * Let the user place the Seek area, kept within the configured range of the seeker.
 * @returns {Promise<RegionDocument|null>} The created region, or null when the user cancelled
 */
async function placeSeekRegion(actionData, options) {
  const rangeIndicator = createPlacementLimitRangeIndicator(actionData);
  try {
    // The system replaces the placement handlers of a region that displays measurements, which would
    // drop the range limit, so measurements are turned on only for the region that is created.
    const placed = await canvas.regions.placeRegion(buildSeekRegionData(actionData, options), {
      create: false,
      onMove: ({ shape, position }) => {
        shape.move(clampSeekTemplatePlacement(actionData, position).center, { snap: false });
        return false;
      },
    });
    if (!placed) return null;
    const [region] = await canvas.scene.createEmbeddedDocuments('Region', [
      { ...placed.toObject(), displayMeasurements: true },
    ]);
    return region ?? null;
  } finally {
    rangeIndicator?.destroy({ children: true });
  }
}

async function persistSeekTemplateFlag(actionData, data) {
  const msg = game.messages.get(actionData.messageId);
  if (!msg) return;

  await msg.update({
    [`flags.${MODULE_ID}.seekTemplate`]: data,
  });
  try {
    await msg.render(true);
  } catch (_) {}
}

async function clearSeekTemplateFlag(messageId) {
  const msg = game.messages.get(messageId);
  if (!msg) return;

  await msg.update({
    [`flags.${MODULE_ID}.seekTemplate`]: new foundry.data.operators.ForcedDeletion(),
  });
  try {
    await msg.render(true);
  } catch (_) {}
}

async function consumeSeekTemplateAfterDialog(actionData, template) {
  try {
    await deleteSeekTemplateDocuments([template]);
  } catch (_) {}

  try {
    await clearSeekTemplateFlag(actionData.messageId);
  } catch (_) {}

  try {
    updateSeekTemplateButton(actionData, false);
  } catch (_) {}
}

export async function setupSeekTemplate(actionData, skipDialog = false) {
  const { notify } = await import('../infra/notifications.js');

  let config = null;
  if (!skipDialog && !game.settings.get(MODULE_ID, 'seekTemplateSkipDialog')) {
    const { SeekTemplateConfigDialog } = await import('../../dialogs/SeekTemplateConfigDialog.js');
    config = await SeekTemplateConfigDialog.choose();
    if (!config) {
      return;
    }
  }

  notify.info(game.i18n.localize('SF2E_SIGHTLINES.SEEK_AUTOMATION.SETUP_TEMPLATE_TOOLTIP'));

  await cleanupOrphanedSeekTemplates(actionData.actor?.id, game.userId);

  try {
    const region = await placeSeekRegion(actionData, {
      templateType: config?.templateType || 'circle',
      radiusFeet: config?.radius || 15,
      levels: Array.isArray(config?.levels) ? config.levels.filter(Boolean) : [],
    });
    if (!region) return;

    const { center, radiusFeet, templateType, geometry, levels } =
      getTemplateStateFromDocument(region);
    actionData.seekTemplateCenter = center;
    actionData.seekTemplateRadiusFeet = radiusFeet;
    actionData.seekTemplateType = templateType;
    actionData.seekTemplateGeometry = geometry;
    actionData.seekTemplateLevels = levels;

    if (game.user.isGM) await openSeekResultsForPlacedRegion(actionData, region);
    else await sendPlacedRegionToGM(actionData);
  } finally {
    restoreTokenControlsAfterSeekTemplate();
  }
}

function getPotentialSeekTargets(actionData) {
  return (canvas?.tokens?.placeables || []).filter((t) => t && t !== actionData.actor && t.actor);
}

function buildSeekTemplateFlag(actionData, hasTargets) {
  const roll = actionData.roll || game.messages.get(actionData.messageId)?.rolls?.[0] || null;
  return {
    center: actionData.seekTemplateCenter,
    radiusFeet: actionData.seekTemplateRadiusFeet,
    templateType: actionData.seekTemplateType,
    geometry: actionData.seekTemplateGeometry,
    levels: actionData.seekTemplateLevels,
    actorTokenId: actionData.actor.id,
    rollTotal: roll?.total ?? null,
    dieResult: roll?.dice?.[0]?.total ?? roll?.terms?.[0]?.total ?? null,
    fromUserId: game.userId,
    hasTargets,
  };
}

async function openSeekResultsForPlacedRegion(actionData, region) {
  const hasTargets = getPotentialSeekTargets(actionData).length > 0;
  if (hasTargets) {
    const { previewActionResults } = await import('../preview/preview-service.js');
    await previewActionResults({ ...actionData, actionType: 'seek' });
    const { SeekPreviewDialog } = await import('../../dialogs/SeekPreviewDialog.js');
    if (SeekPreviewDialog.currentSeekDialog) {
      await consumeSeekTemplateAfterDialog(actionData, region);
      return;
    }
  }
  await persistSeekTemplateFlag(actionData, buildSeekTemplateFlag(actionData, hasTargets));
  updateSeekTemplateButton(actionData, true);
}

async function sendPlacedRegionToGM(actionData) {
  updateSeekTemplateButton(actionData, true);
  const { isTokenWithinTemplate } = await import('../infra/shared-utils.js');
  const hasTargets = getPotentialSeekTargets(actionData).some((token) =>
    isTokenWithinTemplate(
      actionData.seekTemplateCenter,
      actionData.seekTemplateRadiusFeet,
      token,
      actionData.seekTemplateType,
      actionData.seekTemplateGeometry,
    ),
  );
  const flag = buildSeekTemplateFlag(actionData, hasTargets);
  try {
    // The GM's panel reads the flag; the request below only makes it react sooner.
    await persistSeekTemplateFlag(actionData, flag);
  } catch (_) {}
  const { requestGMOpenSeekWithTemplate } = await import('../../../services/socket.js');
  requestGMOpenSeekWithTemplate(
    flag.actorTokenId,
    flag.center,
    flag.radiusFeet,
    actionData.messageId,
    flag.rollTotal,
    flag.dieResult,
    flag.templateType,
    flag.levels,
    flag.geometry,
  );
}

export function restoreTokenControlsAfterSeekTemplate() {
  try {
    canvas?.tokens?.activate?.();
  } catch (_) {}
}

export async function removeSeekTemplate(actionData) {
  if (!canvas?.scene) return;
  try {
    // First, clean up any orphaned seek templates for this actor/user
    await cleanupOrphanedSeekTemplates(actionData.actor?.id, game.userId);

    // First, try to remove templates by exact message ID match (most specific)
    let toRemove = getSeekTemplateDocuments({
      messageId: actionData.messageId,
      actorId: actionData.actor?.id,
      userId: game.userId,
    });

    // If no exact matches found, try to remove by actor ID (for reroll scenarios)
    if (toRemove.length === 0) {
      toRemove = getSeekTemplateDocuments({
        actorId: actionData.actor?.id,
        userId: game.userId,
      });
    }

    // If still no matches, try to remove any seek templates by the current user (fallback)
    if (toRemove.length === 0) {
      toRemove = getSeekTemplateDocuments({ userId: game.userId });
    }

    if (toRemove.length) {
      await deleteSeekTemplateDocuments(toRemove);
    }

    // Clear the action data
    delete actionData.seekTemplateCenter;
    delete actionData.seekTemplateRadiusFeet;
    delete actionData.seekTemplateLevels;
    delete actionData.seekTemplateGeometry;

    try {
      await clearSeekTemplateFlag(actionData.messageId);
    } catch (_) {}

    const { notify } = await import('../infra/notifications.js');
    notify.info(game.i18n.localize('SF2E_SIGHTLINES.SEEK_AUTOMATION.REMOVE_TEMPLATE'));

    // Button state update is now handled in the event binder after UI re-injection

    // Force a small delay to ensure UI updates are processed
    await new Promise((resolve) => setTimeout(resolve, 50));
  } catch (error) {
    const { log } = await import('../infra/notifications.js');
    log.error('Failed to remove Seek template:', error);
  }
}

/**
 * Clean up any orphaned seek templates for a specific actor/user combination
 * This helps with reroll scenarios where old templates might still exist
 */
async function cleanupOrphanedSeekTemplates(actorId, userId) {
  if (!canvas?.scene || !actorId || !userId) return;

  try {
    const orphanedTemplates = getSeekTemplateDocuments({ actorId, userId }).filter((t) => {
      return !game.messages.has(t.flags[MODULE_ID].messageId);
    });

    if (orphanedTemplates.length > 0) {
      await deleteSeekTemplateDocuments(orphanedTemplates);
    }
  } catch (error) {
    console.warn('Failed to cleanup orphaned seek templates:', error);
  }
}

export function updateSeekTemplateButton(actionData, hasTemplate) {
  try {
    const btn = document.querySelector(
      `.sf2e-sightlines-automation-panel[data-message-id="${actionData.messageId}"] button.setup-template`,
    );
    if (!btn) {
      console.warn('No Seek template button found for message:', actionData.messageId);
      return;
    }
    btn.title = game.i18n.localize('SF2E_SIGHTLINES.SEEK_AUTOMATION.SETUP_TEMPLATE_TOOLTIP');

    btn.dataset.action = hasTemplate ? 'remove-seek-template' : 'setup-seek-template';
    const label = hasTemplate
      ? 'SF2E_SIGHTLINES.SEEK_AUTOMATION.REMOVE_TEMPLATE'
      : 'SF2E_SIGHTLINES.SEEK_AUTOMATION.SETUP_TEMPLATE';
    btn.innerHTML = `<i class="fas fa-bullseye"></i> ${game.i18n.localize(label)}`;
  } catch (error) {
    console.error('Error updating seek template button:', error);
  }
}
