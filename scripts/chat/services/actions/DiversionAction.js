/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import {
  MODULE_ID,
  TIMED_OVERRIDE_TYPES,
  TURN_TIMING,
  getVisibilityStateLabelKey,
} from '../../../constants.js';
import { TimedOverrideManager } from '../../../services/TimedOverrideManager.js';
import { appliedDiversionChangesByMessage } from '../data/message-cache.js';
import { isPairAvsControlled } from '../infra/pair-control.js';
import { ActionHandlerBase } from './BaseAction.js';
import { isDiversionSameStateWorthHolding } from './Diversion/diversion-same-state.js';
import { discoverDiversionSubjects } from './Diversion/diversion-subject-discovery.js';

function getDiversionTarget(actionData) {
  return actionData?.actorToken || actionData?.actor || null;
}

/**
 * Hidden from a diversion lasts until the end of the diverter's turn. Outside combat there is no turn
 * to end, so it stays until something changes it.
 */
function buildEndOfTurnTimer(diverter, newVisibility) {
  if (newVisibility !== 'hidden' || !game.combat?.started) return null;
  // The results window passes the token as the actor.
  const actorId = (diverter?.actor ?? diverter)?.id;
  if (!actorId) return null;
  return TimedOverrideManager._buildTimedOverrideData({
    type: TIMED_OVERRIDE_TYPES.ROUNDS,
    rounds: 1,
    expiresOnTurn: { actorId, timing: TURN_TIMING.END },
  });
}

export class DiversionActionHandler extends ActionHandlerBase {
  constructor() {
    super('create-a-diversion');
  }
  getCacheMap() {
    return appliedDiversionChangesByMessage;
  }
  getOutcomeTokenId(outcome) {
    return outcome?.observer?.id ?? outcome?.target?.id ?? null;
  }
  isOldStateAvsControlled(outcome, actionData) {
    try {
      const avsEnabled = game.settings.get(MODULE_ID, 'autoVisibilityEnabled');
      if (!avsEnabled) return false;

      const observer = outcome.observer || outcome.token || outcome.target;
      const actor = getDiversionTarget(actionData);

      if (!observer || !actor) return false;

      const hasOverride = !!actor.document?.getFlag(
        MODULE_ID,
        `avs-override-from-${observer.document?.id || observer.id}`,
      );

      return !hasOverride;
    } catch {
      return false;
    }
  }
  isOutcomeActionable(actionData, outcome) {
    if (outcome && outcome.changed !== true) {
      const newState = outcome.overrideState || outcome.newVisibility;
      const chosenOnRow = this.getOutcomeTokenId(outcome) in (actionData?.overrides ?? {});
      if (!isDiversionSameStateWorthHolding({ newState, chosenOnRow })) return false;
    }
    return super.isOutcomeActionable(actionData, outcome);
  }
  async ensurePrerequisites(actionData) {
    const { ensureActionRoll } = await import('../infra/roll-utils.js');
    ensureActionRoll(actionData);
  }
  async discoverSubjects(actionData) {
    return discoverDiversionSubjects(actionData);
  }
  async analyzeOutcome(actionData, subject) {
    const { getVisibilityBetween } = await import('../../../utils.js');
    const { extractPerceptionDC, determineOutcome } = await import('../infra/shared-utils.js');
    const current = getVisibilityBetween(subject, getDiversionTarget(actionData));

    // Diversion roll vs observer Perception DC
    const dc = extractPerceptionDC(subject);
    const total = Number(actionData?.roll?.total ?? 0);
    const die = Number(
      actionData?.roll?.dice?.[0]?.results?.[0]?.result ??
        actionData?.roll?.dice?.[0]?.total ??
        actionData?.roll?.terms?.[0]?.total ??
        0,
    );
    const margin = total - dc;
    const outcome = determineOutcome(total, die, dc);

    // Default new state via centralized mapping
    const { getDefaultNewStateFor } = await import('../data/action-state-config.js');
    const newVisibility = getDefaultNewStateFor('create-a-diversion', current, outcome) || current;
    return {
      observer: subject,
      dc,
      rollTotal: total,
      dieResult: die,
      margin,
      outcome,
      currentVisibility: current,
      oldVisibility: current,
      oldVisibilityLabel: getVisibilityStateLabelKey(current, { manual: true }) || current,
      newVisibility,
      changed: newVisibility !== current,
    };
  }
  outcomeToChange(actionData, outcome) {
    const observer = outcome.observer || outcome.token || outcome.target;
    const target = getDiversionTarget(actionData);
    return {
      observer,
      target,
      newVisibility: outcome.newVisibility,
      oldVisibility: outcome.currentVisibility,
      oldStateAvsControlled: isPairAvsControlled(observer, target),
      // A timer chosen on the row wins.
      timedOverride: outcome.timedOverride ?? buildEndOfTurnTimer(target, outcome.newVisibility),
    };
  }
  buildCacheEntryFromChange(change) {
    return {
      observerId: change?.observer?.id ?? null,
      targetId: change?.target?.id ?? null,
      oldVisibility: change?.oldVisibility ?? null,
      oldStateAvsControlled: change?.oldStateAvsControlled === true,
    };
  }
  entriesToRevertChanges(entries, actionData) {
    return entries
      .map((e) => ({
        observer: this.getTokenById(e.observerId),
        target:
          (e.targetId ? this.getTokenById(e.targetId) : null) ||
          getDiversionTarget(actionData),
        newVisibility: e.oldStateAvsControlled ? 'avs' : e.oldVisibility,
      }))
      .filter((c) => c.observer && c.target && c.newVisibility);
  }
}
