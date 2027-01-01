/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID } from '../../constants.js';
import { PredicateHelper } from '../PredicateHelper.js';
import {
  actorHasFeature,
  getActorItems,
  getActorLevel,
  normalizeSlug,
  resolveActor,
} from '../../utils/actor-features.js';

const VISIBILITY_OFF_GUARD_STATES = ['hidden', 'undetected'];

function asFiniteLevel(value) {
  if (typeof value === 'boolean') return null;
  const level = Number(value);
  return Number.isFinite(level) ? level : null;
}

function getFlankingOffGuardableLevel(actor) {
  const flanking = actor?.system?.attributes?.flanking ?? actor?.attributes?.flanking ?? {};
  return asFiniteLevel(flanking.flatFootable) ?? asFiniteLevel(flanking.offGuardable);
}

function flankingRuleCovers(token, sourceToken) {
  const actor = resolveActor(token);
  const attackerLevel = getActorLevel(sourceToken);
  const flatFootableLevel = getFlankingOffGuardableLevel(actor);
  return (
    Number.isFinite(flatFootableLevel) &&
    attackerLevel !== null &&
    attackerLevel <= flatFootableLevel
  );
}

// The system has no rule for this implant, so nothing but the item itself says it applies.
function hasImplantedChronoculusEye(token) {
  return getActorItems(resolveActor(token)).some(
    (item) =>
      normalizeSlug(item?.slug ?? item?.system?.slug) === 'chronoculus-eye' && !!item.isEquipped,
  );
}

function hasOffGuardImmunity(token) {
  const actor = resolveActor(token);
  if (!actor) return false;
  try {
    if (typeof actor.isImmuneTo === 'function' && actor.isImmuneTo('off-guard')) return true;
  } catch (_) {}

  const immunities = [
    ...(Array.isArray(actor?.attributes?.immunities) ? actor.attributes.immunities : []),
    ...(Array.isArray(actor?.system?.attributes?.immunities)
      ? actor.system.attributes.immunities
      : []),
  ];
  if (
    immunities.some((immunity) =>
      ['type', 'slug', 'key', 'value', 'name'].some(
        (field) => normalizeSlug(immunity?.[field]) === 'off-guard',
      ),
    )
  ) {
    return true;
  }

  return getActorItems(actor).some((item) =>
    (Array.isArray(item?.system?.rules) ? item.system.rules : []).some(
      (rule) =>
        normalizeSlug(rule?.key) === 'immunity' && normalizeSlug(rule?.type) === 'off-guard',
    ),
  );
}

function getTokenDocument(tokenOrDocument) {
  if (typeof tokenOrDocument?.document?.getFlag === 'function') return tokenOrDocument.document;
  if (typeof tokenOrDocument?.getFlag === 'function') return tokenOrDocument;
  return null;
}

function tokenTraceData(tokenOrDocument) {
  const actor = resolveActor(tokenOrDocument);
  const document = getTokenDocument(tokenOrDocument);
  return {
    tokenId: tokenOrDocument?.id ?? tokenOrDocument?.document?.id ?? null,
    documentId: document?.id ?? null,
    actorId: actor?.id ?? null,
    actorName: actor?.name ?? null,
    actorType: actor?.type ?? null,
    actorSignature: actor?.signature ?? null,
    actorLevel: getActorLevel(tokenOrDocument),
    flatFootable: actor?.system?.attributes?.flanking?.flatFootable ?? null,
    offGuardable: actor?.system?.attributes?.flanking?.offGuardable ?? null,
    hasTokenDocument: !!document,
  };
}

/**
 * An attacker that was already hidden carries the effect that makes this token off-guard. The system
 * reads it before the module sees the attack, so it has to go now and not during the next one.
 */
async function clearSuppressedAttackerEffects(subjectToken) {
  const subject = subjectToken?.object ?? subjectToken;
  const { getVisibilityBetween } = await import('../../stores/visibility-map.js');
  const updates = (globalThis.canvas?.tokens?.placeables ?? [])
    .filter((token) => token.actor && token.id !== subject.id)
    .map((target) => ({ target, state: getVisibilityBetween(subject, target) }))
    .filter(({ target, state }) =>
      OffGuardSuppression.shouldSuppressOffGuardForState(subject, state, target),
    );
  if (!updates.length) return;

  const { batchUpdateVisibilityEffects } = await import('../../visibility/batch.js');
  await batchUpdateVisibilityEffects(subject, updates, { direction: 'observer_to_target' });
}

export class OffGuardSuppression {
  static async applyOffGuardSuppression(operation, subjectToken) {
    const subjectDocument = getTokenDocument(subjectToken);
    if (!subjectDocument) return;

    const { suppressedStates = [], source, priority = 100, predicate } = operation;

    if (predicate && predicate.length > 0) {
      const rollOptions = PredicateHelper.getTokenRollOptions(subjectToken);
      const predicateResult = PredicateHelper.evaluate(predicate, rollOptions);
      if (!predicateResult) {
        return;
      }
    }

    if (!Array.isArray(suppressedStates) || suppressedStates.length === 0) {
      console.warn('SF2e Sightlines | offGuardSuppression requires suppressedStates array');
      return;
    }

    const suppressionData = {
      id: source || `off-guard-suppression-${Date.now()}`,
      type: source,
      priority,
      suppressedStates,
    };

    await subjectDocument.setFlag(
      MODULE_ID,
      `offGuardSuppression.${suppressionData.id}`,
      suppressionData,
    );
    await clearSuppressedAttackerEffects(subjectToken);
  }

  static async removeOffGuardSuppression(operation, subjectToken) {
    const subjectDocument = getTokenDocument(subjectToken);
    if (!subjectDocument) return;

    const { source } = operation;
    const suppressions = subjectDocument.getFlag(MODULE_ID, 'offGuardSuppression') || {};

    if (suppressions[source]) {
      await subjectDocument.unsetFlag(MODULE_ID, `offGuardSuppression.${source}`);
    }
  }

  static shouldSuppressOffGuardForState(token, visibilityState, sourceToken = null) {
    if (!token || !visibilityState) return false;

    const decision = this.getOffGuardSuppressionDecision(token, visibilityState, sourceToken);
    return decision.result;
  }

  static getOffGuardSuppressionDecision(token, visibilityState, sourceToken = null) {
    const state = String(visibilityState ?? '').toLowerCase();
    const document = getTokenDocument(token);
    const suppressions = document?.getFlag?.(MODULE_ID, 'offGuardSuppression') || {};
    const suppressionArray = Object.values(suppressions);
    const offGuardImmune = hasOffGuardImmunity(token);
    const defenderLevel = getActorLevel(token);
    const attackerLevel = getActorLevel(sourceToken);
    const levelQualifies =
      defenderLevel !== null && attackerLevel !== null && attackerLevel <= defenderLevel;

    const explicitSuppression = suppressionArray.some((suppression) =>
      suppression.suppressedStates?.includes(state),
    );
    const unseen = VISIBILITY_OFF_GUARD_STATES.includes(state);

    let source = null;
    if (unseen && offGuardImmune) source = 'off-guard-immunity';
    else if (
      unseen &&
      actorHasFeature(token, 'dramatic-blocking') &&
      (levelQualifies || flankingRuleCovers(token, sourceToken))
    ) {
      source = 'dramatic-blocking';
    } else if (unseen && levelQualifies && hasImplantedChronoculusEye(token)) {
      source = 'chronoculus-eye';
    } else if (unseen && actorHasFeature(token, 'canny-survivor')) {
      source = 'canny-survivor';
    } else if (explicitSuppression) source = 'rule-element';

    return {
      state,
      result: source !== null,
      source,
      explicitSuppression,
      offGuardImmune,
      defenderLevel,
      attackerLevel,
      suppressionIds: suppressionArray.map((suppression) => suppression?.id ?? null),
    };
  }

  static getSuppressedStates(token) {
    const document = getTokenDocument(token);
    if (!document) return [];

    const suppressions = document.getFlag(MODULE_ID, 'offGuardSuppression') || {};
    const allSuppressedStates = new Set();

    Object.values(suppressions).forEach((suppression) => {
      if (Array.isArray(suppression.suppressedStates)) {
        suppression.suppressedStates.forEach((state) => allSuppressedStates.add(state));
      }
    });

    return Array.from(allSuppressedStates);
  }
}
