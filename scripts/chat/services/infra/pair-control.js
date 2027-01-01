/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID } from '../../../constants.js';

export function isAvsEnabled() {
  try {
    return game.settings.get(MODULE_ID, 'autoVisibilityEnabled') === true;
  } catch {
    return false;
  }
}

/** Hazards, loot and prepared Search seekers never get an override: their state is written directly. */
export function canPairHoldOverride(observer, target) {
  if (!observer || !target || observer._isActorSearchSeeker) return false;
  return ![observer, target].some((token) => ['hazard', 'loot'].includes(token.actor?.type));
}

export function getPairOverride(observer, target) {
  const observerId = observer?.document?.id || observer?.id;
  return target?.document?.getFlag?.(MODULE_ID, `avs-override-from-${observerId}`) || null;
}

/**
 * Whether a hidden result has to be written over a state that is already hidden: the one there ends by
 * itself, as a diversion's does with the turn, and a successful Hide does not.
 */
export function outlivesTimedHidden(observer, target, newVisibility) {
  return newVisibility === 'hidden' && !!getPairOverride(observer, target)?.timedOverride;
}

/**
 * Whether automatic visibility, and not an override, decides how `observer` sees `target` right now.
 * Ask before applying a result: afterwards the pair always has an override.
 */
export function isPairAvsControlled(observer, target) {
  if (!isAvsEnabled() || !canPairHoldOverride(observer, target)) return false;
  // Nothing is overridden for a Foundry-hidden observer, so there would be nothing to give back.
  if (observer.document?.hidden === true) return false;
  const override = getPairOverride(observer, target);
  return !override || override.coverOnly === true;
}
