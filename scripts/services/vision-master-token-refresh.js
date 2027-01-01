/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID } from '../constants.js';
import { scheduleCanvasPerceptionUpdate } from '../helpers/perception-refresh.js';

const VISION_MASTER_TOKEN_ID_FLAG = 'visionMasterTokenId';
const VISION_MASTER_TOKEN_ID_PATH = `flags.${MODULE_ID}.${VISION_MASTER_TOKEN_ID_FLAG}`;

function defaultHasProperty(object, path) {
  if (Object.prototype.hasOwnProperty.call(object ?? {}, path)) return true;
  const foundryHasProperty = globalThis.foundry?.utils?.hasProperty;
  if (typeof foundryHasProperty === 'function') {
    return foundryHasProperty(object, path);
  }

  const keys = path.split('.');
  let current = object;
  for (const key of keys) {
    if (current === null || current === undefined || !(key in current)) return false;
    current = current[key];
  }
  return true;
}

function getNewMasterId(changes, tokenDoc) {
  const flags = changes?.flags?.[MODULE_ID];
  let masterId;
  if (Object.prototype.hasOwnProperty.call(changes ?? {}, VISION_MASTER_TOKEN_ID_PATH)) masterId = changes[VISION_MASTER_TOKEN_ID_PATH];
  else if (Object.prototype.hasOwnProperty.call(flags ?? {}, VISION_MASTER_TOKEN_ID_FLAG)) masterId = flags[VISION_MASTER_TOKEN_ID_FLAG];
  else return tokenDoc.getFlag(MODULE_ID, VISION_MASTER_TOKEN_ID_FLAG);
  // A cleared flag reaches the hook as a deletion operator, not as a missing key.
  return masterId instanceof foundry.data.operators.ForcedDeletion ? null : masterId;
}

function initializeTokenVisionSource(token) {
  token?.initializeVisionSource?.();
}

async function defaultUpdateSharedVisionIndicator(token) {
  const { default: SharedVisionIndicator } = await import('../ui/SharedVisionIndicator.js');
  const indicator = SharedVisionIndicator.getInstance();
  indicator.update(token);
}

export function hasVisionMasterTokenIdChange(changes, hasProperty = defaultHasProperty) {
  return hasProperty(changes, VISION_MASTER_TOKEN_ID_PATH);
}

function hasVisionSharingChange(changes, hasProperty) {
  return hasVisionMasterTokenIdChange(changes, hasProperty) ||
    hasProperty(changes, `flags.${MODULE_ID}.visionSharingMode`);
}

export function createVisionMasterTokenRefresh({
  oldMasterIds = new Map(),
  getCanvas = () => globalThis.canvas,
  getGame = () => globalThis.game,
  hasProperty = defaultHasProperty,
  updateSharedVisionIndicator = defaultUpdateSharedVisionIndicator,
  warn = console.warn,
} = {}) {
  function capturePreUpdate(tokenDoc, changes) {
    if (!hasVisionSharingChange(changes, hasProperty)) return false;

    oldMasterIds.set(tokenDoc.id, tokenDoc.getFlag(MODULE_ID, VISION_MASTER_TOKEN_ID_FLAG));
    return true;
  }

  async function refreshAfterUpdate(tokenDoc, changes) {
    if (!hasVisionSharingChange(changes, hasProperty)) {
      return { refreshed: false, reason: 'unchanged' };
    }

    const oldMasterId = oldMasterIds.get(tokenDoc.id);
    oldMasterIds.delete(tokenDoc.id);

    const token = tokenDoc.object;
    if (!token) {
      return { refreshed: false, reason: 'no-token' };
    }

    const canvas = getCanvas();
    const newMasterId = getNewMasterId(changes, tokenDoc);

    initializeTokenVisionSource(token);

    if (oldMasterId) {
      initializeTokenVisionSource(canvas?.tokens?.get?.(oldMasterId));
    }

    if (newMasterId && newMasterId !== oldMasterId) {
      initializeTokenVisionSource(canvas?.tokens?.get?.(newMasterId));
    }

    scheduleCanvasPerceptionUpdate(
      { initializeVision: true, refreshLighting: true },
      { perception: canvas?.perception },
    );

    if (token.controlled && getGame()?.user?.isGM) {
      try {
        await updateSharedVisionIndicator(token);
      } catch (error) {
        warn('SF2e Sightlines | Failed to update shared vision indicator:', error);
      }
    }

    return { refreshed: true, oldMasterId, newMasterId };
  }

  return {
    capturePreUpdate,
    refreshAfterUpdate,
  };
}
