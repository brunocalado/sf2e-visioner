/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/**
 * FeatsHandler
 *
 * Purpose:
 * - Inspect an actor for the abilities that change what Hide and Sneak require, and how fast it can
 *   Sneak.
 */

import { calculateDistanceInFeet } from '../../helpers/geometry-utils.js';
import { hasStealthPrerequisiteBypass } from '../../items/stealth-prerequisite-items.js';
import {
  actorHasFeature,
  getActorFeatureSlugs,
  normalizeSlug,
  resolveActor,
} from '../../utils/actor-features.js';
import EnvironmentHelper from '../../utils/environment.js';

/**
 * Resolve an Actor from a token or actor reference.
 * @param {Token|Actor} tokenOrActor
 * @returns {Actor|null}
 */
class FeatsHandlerInternal {
  static resolveActor(tokenOrActor) {
    return resolveActor(tokenOrActor);
  }

}

// Abilities that let a creature Hide and Sneak in natural terrain without cover or concealment.
const NATURAL_TERRAIN_STEALTH_SLUGS = ['meld-with-nature'];

// Natural Camouflage works only in these terrains, and only against creatures this far away.
const NATURAL_CAMOUFLAGE_TERRAINS = ['desert', 'mountain', 'plains'];
const NATURAL_CAMOUFLAGE_MIN_DISTANCE = 10;

function distanceToObserver(tokenOrActor, observer) {
  const token = EnvironmentHelper.resolveToken(tokenOrActor);
  return token && observer ? calculateDistanceInFeet(token, observer) : null;
}

export class FeatsHandler {
  /**
   * Check if the actor has a feat by slug (or any of slugs)
   */
  static hasFeat(tokenOrActor, slugOrSlugs) {
    return actorHasFeature(tokenOrActor, slugOrSlugs);
  }

  /**
   * Determine if the given token/actor represents a player character (PC).
   * Accepts either a Token or Actor; resolves to Actor and checks common PF2e indicators.
   * Criteria: actor.type === 'character' OR actor.hasPlayerOwner === true
   */
  static isPC(tokenOrActor) {
    try {
      const actor = FeatsHandlerInternal.resolveActor(tokenOrActor);
      if (!actor) return false;
      const type = actor.type ?? actor.system?.details?.type?.value;
      if (String(type).toLowerCase() === 'character') return true;
      if (actor.hasPlayerOwner === true) return true;
      return false;
    } catch {
      return false;
    }
  }

  /**
   * Sneak speed multiplier helper.
   * Returns the multiplier to apply to walk speed while Sneaking.
   * Defaults to 0.5 (half speed). Certain feats allow full speed.
   * @param {Token|Actor} tokenOrActor
   * @param {object} context
   * @returns {number} e.g., 1.0 means full speed, 0.5 means half
   */
  static getSneakSpeedMultiplier(tokenOrActor) {
    const actor = FeatsHandlerInternal.resolveActor(tokenOrActor);
    if (!actor) return 0.5;
    const feats = getActorFeatureSlugs(actor);
    // Full-speed Sneak feats
    if (feats.has('swift-sneak') || feats.has('legendary-sneak'))
      return 1.0;
    // Future: partial reductions could be handled here (e.g., 0.75)
    return 0.5;
  }

  /**
   * Override Sneak prerequisites based on feats.
   * Accepts base qualification booleans and optionally extra context info.
   * Returns a new object with possibly adjusted booleans and reason.
   * @param {Token|Actor} tokenOrActor
   * @param {{ startQualifies: boolean, endQualifies: boolean, bothQualify: boolean, reason?: string }} base
   * @param {{ observer?: Token, startVisibility?: string, endVisibility?: string, endCoverState?: string }} [extra]
   */
  static overridePrerequisites(tokenOrActor, base, extra = {}) {
    const actor = FeatsHandlerInternal.resolveActor(tokenOrActor);
    if (!actor) return base;
    const feats = getActorFeatureSlugs(actor);

    let { startQualifies, endQualifies } = base;
    let reason = base.reason || '';

    // In natural terrain, some abilities let you Hide and Sneak even without cover or being concealed.
    // Natural terrain includes: aquatic, arctic, desert, forest, mountain, plains, sky, swamp, underground
    // (but NOT urban environments)
    if (NATURAL_TERRAIN_STEALTH_SLUGS.some((slug) => feats.has(slug))) {
      try {
        const naturalTerrains = [
          'aquatic',
          'arctic',
          'desert',
          'forest',
          'mountain',
          'plains',
          'sky',
          'swamp',
          'underground',
        ];
        const inNaturalTerrain = naturalTerrains.some((terrain) =>
          EnvironmentHelper.isEnvironmentActive(tokenOrActor, terrain),
        );
        if (inNaturalTerrain) {
          endQualifies = true;
          if (!reason)
            reason = 'Natural terrain removes cover/concealment requirement';
        }
      } catch {
        /* best-effort only */
      }
    }

    // Legendary Sneak: You can Hide and Sneak even without cover or being concealed.
    // RAW: bypass end prerequisites entirely.
    if (feats.has('legendary-sneak')) {
      endQualifies = true;
      if (!reason) reason = 'Legendary Sneak removes cover/concealment requirement';
    }

    if (!endQualifies && feats.has('natural-camouflage')) {
      const inTerrain = NATURAL_CAMOUFLAGE_TERRAINS.some((terrain) =>
        EnvironmentHelper.isEnvironmentActive(tokenOrActor, terrain),
      );
      if (
        inTerrain &&
        distanceToObserver(tokenOrActor, extra.observer) >= NATURAL_CAMOUFLAGE_MIN_DISTANCE
      ) {
        endQualifies = true;
        if (!reason) reason = 'Natural Camouflage removes cover/concealment requirement';
      }
    }

    if (
      !endQualifies &&
      hasStealthPrerequisiteBypass(
        actor,
        extra.action,
        distanceToObserver(tokenOrActor, extra.observer),
      )
    ) {
      endQualifies = true;
      if (!reason) reason = 'Ability effect removes cover/concealment requirement';
    }

    const bothQualify = !!(startQualifies && endQualifies);
    return { ...base, startQualifies, endQualifies, bothQualify, reason };
  }

  /**
   * Public helper: is the given environment currently active for this token/actor?
   * @param {Token|Actor} tokenOrActor
   * @param {string} environmentKey
   * @returns {boolean}
   */
  static isEnvironmentActive(tokenOrActor, environmentKey) {
    return EnvironmentHelper.isEnvironmentActive(tokenOrActor, environmentKey);
  }

  /**
   * Public helper: get the selected Terrain Stalker environment, if any.
   * @param {Token|Actor} tokenOrActor
   * @returns {string|null}
   */
  static getTerrainStalkerSelection(tokenOrActor) {
    const actor = FeatsHandlerInternal.resolveActor(tokenOrActor);
    // Back-compat: return the first selection if multiple are present
    const list = FeatsHandler._getTerrainStalkerSelections(actor);
    return Array.isArray(list) && list.length ? list[0] : null;
  }

  /**
   * Read the selected environment from the actor's Terrain Stalker feat rules.
   * Tries to find an item with slug 'terrain-stalker' and a rule with a 'selection' field.
   * @param {Actor} actor
   * @returns {string|null}
   * @private
   */
  static _getTerrainStalkerSelections(actor) {
    const selections = new Set();
    try {
      const items = actor?.items ?? [];
      for (const it of items) {
        try {
          if (it?.type !== 'feat') continue;
          const slug = normalizeSlug(it.system?.slug ?? it.slug ?? it.name);
          if (slug !== 'terrain-stalker') continue;
          const rules = Array.isArray(it.system?.rules) ? it.system.rules : [];
          for (const r of rules) {
            const sel = r?.selection ?? r?.value?.selection ?? null;
            if (typeof sel === 'string' && sel) selections.add(normalizeSlug(sel));
          }
          // Some builds place selection only in the first rule
          if (!rules?.length) {
            const maybe = it.system?.selection ?? it.system?.value?.selection ?? null;
            if (typeof maybe === 'string' && maybe) selections.add(normalizeSlug(maybe));
          }
        } catch {
          /* skip malformed item */
        }
      }
    } catch {}
    return Array.from(selections);
  }

}

export default FeatsHandler;
