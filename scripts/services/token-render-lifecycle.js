/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID } from '../constants.js';
import {
  hasActivePendingTokenMovement as defaultHasActivePendingTokenMovement,
  schedulePendingTokenMovementCompletion as defaultSchedulePendingTokenMovementCompletion,
} from './movement-tracking.js';
import { isRefreshTokenProcessingSuppressed as defaultIsRefreshTokenProcessingSuppressed } from './runtime-state.js';
import { isSceneTokenVisionDisabled } from './scene-token-vision.js';
import { applyCurrentViewHardHide as defaultApplyCurrentViewHardHide } from './Detection/current-view-hard-hide.js';
import { detectionFrameCache } from './Detection/detection-visibility-context.js';
import { clearCurrentViewMovementRenderSettles as defaultClearCurrentViewMovementRenderSettles } from './Detection/current-view-hard-hide.js';
import { scheduleCanvasPerceptionUpdate as defaultScheduleCanvasPerceptionUpdate } from '../helpers/perception-refresh.js';
import { primeHiddenDetectionFilterVisualsForObserver as defaultPrimeHiddenDetectionFilterVisualsForObserver } from '../stores/visibility-map.js';
import {
  getMatchingControlledTokenForRefresh,
  refreshSystemHiddenHighlightsForMovedToken as defaultRefreshSystemHiddenHighlightsForMovedToken,
  refreshSystemHiddenHighlightsForControlledTokens as defaultRefreshSystemHiddenHighlightsForControlledTokens,
  refreshSystemHiddenHighlightsForRenderedToken as defaultRefreshSystemHiddenHighlightsForRenderedToken,
  removeSystemHiddenIndicatorsForObservedTargets as defaultRemoveSystemHiddenIndicatorsForObservedTargets,
} from './system-hidden-token-highlights.js';
import { handlePreUpdateTokenMovement as defaultHandlePreUpdateTokenMovement } from './token-movement-preupdate.js';

function hasPositionChange(changes) {
  return !!changes && ('x' in changes || 'y' in changes);
}

function hasVisibilityFlagChange(changes) {
  const flagNames = /^(?:visibilityV2|visibility|detection)(?:\.|$)|^avs-override-from-/;
  const nested = changes?.flags?.[MODULE_ID] ?? changes?.[`flags.${MODULE_ID}`];
  return (
    Object.keys(nested ?? {}).some((key) => flagNames.test(key)) ||
    Object.keys(changes ?? {}).some(
      (key) =>
        key.startsWith(`flags.${MODULE_ID}.`) &&
        flagNames.test(key.slice(`flags.${MODULE_ID}.`.length)),
    )
  );
}

function defaultIsTokenDragOrMovementActive() {
  if (defaultHasActivePendingTokenMovement()) return true;
  const tokens = globalThis.canvas?.tokens;
  if (tokens?._draggedToken) return true;
  const previews = tokens?.preview?.children;
  return !!(previews && previews.some?.((c) => c?.document?.id));
}

const RENDERED_TOKEN_HIGHLIGHT_REFRESH_MIN_INTERVAL_MS = 100;
const renderedTokenHighlightRefreshTimes = new Map();

function getDefaultControlledTokens() {
  return globalThis.canvas?.tokens?.controlled || [];
}

function tokenIdForRefresh(token) {
  return token?.document?.id ?? token?.id ?? null;
}

export function shouldRefreshRenderedTokenHighlights(
  token,
  controlledTokens = getDefaultControlledTokens(),
) {
  return !!getMatchingControlledTokenForRefresh(token, controlledTokens);
}

export function resetRenderedTokenHighlightRefreshThrottle() {
  renderedTokenHighlightRefreshTimes.clear();
}

export function shouldThrottleRenderedTokenHighlightRefresh(
  token,
  { now = Date.now, minIntervalMs = RENDERED_TOKEN_HIGHLIGHT_REFRESH_MIN_INTERVAL_MS } = {},
) {
  const tokenId = tokenIdForRefresh(token);
  if (!tokenId) return false;

  const currentTime = now();
  const lastRefreshTime = renderedTokenHighlightRefreshTimes.get(tokenId);
  if (lastRefreshTime !== undefined && currentTime - lastRefreshTime < minIntervalMs) {
    return true;
  }

  renderedTokenHighlightRefreshTimes.set(tokenId, currentTime);
  return false;
}

export function handleTokenPreUpdate(
  tokenDoc,
  changes,
  options,
  userId,
  { handlePreUpdateTokenMovement = defaultHandlePreUpdateTokenMovement, warn = console.warn } = {},
) {
  if (isSceneTokenVisionDisabled()) return undefined;
  try {
    const result = handlePreUpdateTokenMovement(tokenDoc, changes, options, userId);
    if (result === false) return false;
  } catch (error) {
    warn('SF2e Sightlines | preUpdateToken hook failed:', error);
  }

  return undefined;
}

export async function handleTokenUpdated(
  tokenDoc,
  changes,
  {
    schedulePendingTokenMovementCompletion = defaultSchedulePendingTokenMovementCompletion,
    refreshSystemHiddenHighlightsForMovedToken = defaultRefreshSystemHiddenHighlightsForMovedToken,
    hasActivePendingTokenMovement = defaultHasActivePendingTokenMovement,
    applyCurrentViewHardHide = defaultApplyCurrentViewHardHide,
    scheduleCanvasPerceptionUpdate = defaultScheduleCanvasPerceptionUpdate,
    getSceneTokens = () => globalThis.canvas?.tokens?.placeables ?? [],
    refreshSystemHiddenHighlightsForControlledTokens = defaultRefreshSystemHiddenHighlightsForControlledTokens,
    removeSystemHiddenIndicatorsForObservedTargets = defaultRemoveSystemHiddenIndicatorsForObservedTargets,
    warn = console.warn,
  } = {},
) {
  if (isSceneTokenVisionDisabled()) {
    return { handled: false, reason: 'token-vision-disabled' };
  }
  try {
    if (!hasPositionChange(changes)) {
      if (globalThis.game?.user?.isGM === false && hasVisibilityFlagChange(changes)) {
        detectionFrameCache.clear();
        // GM batch-complete hooks are local. Remote clients must also stop obsolete
        // presence animations before repainting newly observed targets.
        await removeSystemHiddenIndicatorsForObservedTargets();
        // The updated document owns an outgoing map: all its targets may need repainting.
        for (const target of getSceneTokens()) {
          target.refresh?.();
          applyCurrentViewHardHide(target);
        }
        scheduleCanvasPerceptionUpdate({ refreshVision: true });
        // Some markers depend on the stored detection, which has only arrived with this update.
        // They are drawn last: waiting for them before the repaint leaves a target that just became
        // undetected on screen for a few frames.
        await refreshSystemHiddenHighlightsForControlledTokens();
        return { handled: true };
      }
      return { handled: false, reason: 'not-position' };
    }

    try {
      schedulePendingTokenMovementCompletion(tokenDoc);
    } catch {
      /* best effort */
    }

    if (!hasActivePendingTokenMovement()) {
      await refreshSystemHiddenHighlightsForMovedToken(tokenDoc, changes);
    }
    return { handled: true };
  } catch (error) {
    warn('SF2e Sightlines | updateToken hook failed:', error);
    return { handled: false, reason: 'error' };
  }
}

export function handleTokenRefreshed(
  token,
  {
    isRefreshTokenProcessingSuppressed = defaultIsRefreshTokenProcessingSuppressed,
    isTokenDragOrMovementActive = defaultIsTokenDragOrMovementActive,
    shouldRefreshRenderedTokenHighlights:
      shouldRefreshRenderedTokenHighlightsForToken = shouldRefreshRenderedTokenHighlights,
    shouldThrottleRenderedTokenHighlightRefresh:
      shouldThrottleRenderedTokenHighlightRefreshForToken = shouldThrottleRenderedTokenHighlightRefresh,
    refreshSystemHiddenHighlightsForRenderedToken = defaultRefreshSystemHiddenHighlightsForRenderedToken,
    warn = console.warn,
  } = {},
) {
  if (isSceneTokenVisionDisabled()) {
    return { handled: false, reason: 'token-vision-disabled' };
  }
  if (isRefreshTokenProcessingSuppressed()) {
    return { handled: false, reason: 'suppressed' };
  }

  // Freeze system-hidden indicators while hold-dragging or mid-move: recomputing them
  // every render frame makes "conditions" pop in/out at stale grid cells during a drag.
  // They settle after the move via the AVS batch-complete / control refresh.
  if (isTokenDragOrMovementActive()) {
    return { handled: false, reason: 'token-move-active' };
  }

  if (!shouldRefreshRenderedTokenHighlightsForToken(token)) {
    return { handled: false, reason: 'not-controlled' };
  }

  if (shouldThrottleRenderedTokenHighlightRefreshForToken(token)) {
    return { handled: false, reason: 'throttled' };
  }

  return Promise.resolve(refreshSystemHiddenHighlightsForRenderedToken(token))
    .then(() => ({ handled: true }))
    .catch((error) => {
      warn('SF2e Sightlines | refreshToken hook for lifesense indicators failed:', error);
      return { handled: false, reason: 'error' };
    });
}

export async function handleAvsBatchCompleteRefresh({
  refreshSystemHiddenHighlightsForControlledTokens = defaultRefreshSystemHiddenHighlightsForControlledTokens,
  removeSystemHiddenIndicatorsForObservedTargets = defaultRemoveSystemHiddenIndicatorsForObservedTargets,
  scheduleCanvasPerceptionUpdate = defaultScheduleCanvasPerceptionUpdate,
  primeHiddenDetectionFilterVisualsForObserver = defaultPrimeHiddenDetectionFilterVisualsForObserver,
  getControlledTokens = getDefaultControlledTokens,
  clearCurrentViewMovementRenderSettles = defaultClearCurrentViewMovementRenderSettles,
} = {}) {
  if (isSceneTokenVisionDisabled()) {
    return { handled: false, reason: 'token-vision-disabled' };
  }
  try {
    await refreshSystemHiddenHighlightsForControlledTokens();
    await removeSystemHiddenIndicatorsForObservedTargets();
    clearCurrentViewMovementRenderSettles();
    scheduleCanvasPerceptionUpdate({ refreshVision: true });
    for (const observer of getControlledTokens()) {
      primeHiddenDetectionFilterVisualsForObserver(observer);
    }
    return { handled: true };
  } catch {
    return { handled: false, reason: 'error' };
  }
}
