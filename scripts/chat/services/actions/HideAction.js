/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID, getVisibilityStateLabelKey } from '../../../constants.js';
import autoCoverSystem from '../../../cover/auto-cover/AutoCoverSystem.js';
import stealthCheckUseCase from '../../../cover/auto-cover/usecases/StealthCheckUseCase.js';
import { appliedHideChangesByMessage } from '../data/message-cache.js';
import { outlivesTimedHidden } from '../infra/pair-control.js';
import { ActionHandlerBase } from './BaseAction.js';
import { buildHideAutoCoverData } from './Hide/hide-cover-analysis.js';
import {
  applyHidePrerequisiteFallback,
  resolveHidePositionQualification,
} from './Hide/hide-position-qualification.js';
import { resolveHideRollOutcome } from './Hide/hide-roll-outcome.js';
import { discoverHideSubjects } from './Hide/hide-subject-discovery.js';
import { resolveHideVisibilityOutcomes } from './Hide/hide-visibility-outcome.js';
export {
  applyHidePrerequisiteFallback,
  evaluateHidePrerequisites,
} from './Hide/hide-position-qualification.js';

export function isHideVisibilityChangeActionable(
  currentVisibility,
  newVisibility,
  isOldStateAvsControlled = false,
) {
  if (!newVisibility || newVisibility === 'avs') return false;
  if (currentVisibility == null) return true;
  return newVisibility !== currentVisibility || !!isOldStateAvsControlled;
}

export class HideActionHandler extends ActionHandlerBase {
  constructor() {
    super('hide');
    // Use the singleton instance to share state with StealthCheckUseCase
    this.autoCoverSystem = autoCoverSystem;
    this.stealthCheckUseCase = stealthCheckUseCase; // Use singleton
    // Use the global singleton override manager directly
  }
  getCacheMap() {
    return appliedHideChangesByMessage;
  }
  getOutcomeTokenId(outcome) {
    return outcome?.target?.id ?? null;
  }
  isOldStateAvsControlled(outcome, actionData) {
    try {
      const avsEnabled = game.settings.get(MODULE_ID, 'autoVisibilityEnabled');
      if (!avsEnabled) return false;

      const observer = outcome.target;
      const actor = actionData?.actor;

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
    if (super.isOutcomeActionable(actionData, outcome)) return true;
    return outlivesTimedHidden(
      outcome?.target,
      actionData?.actorToken || actionData?.actor,
      outcome?.overrideState || outcome?.newVisibility,
    );
  }
  async ensurePrerequisites(actionData) {
    const { ensureActionRoll } = await import('../infra/roll-utils.js');
    ensureActionRoll(actionData);
  }
  async discoverSubjects(actionData) {
    return discoverHideSubjects(actionData);
  }
  async analyzeOutcome(actionData, subject) {
    const { getVisibilityBetween } = await import('../../../utils.js');
    const { extractPerceptionDC } = await import('../infra/shared-utils.js');
    const current = getVisibilityBetween(subject, actionData.actor);

    // Calculate auto-cover from observer's perspective looking at the hiding actor
    const adjustedDC = extractPerceptionDC(subject);
    const autoCover = await buildHideAutoCoverData({
      actionData,
      subject,
      autoCoverSystem: this.autoCoverSystem,
      stealthCheckUseCase: this.stealthCheckUseCase,
    });

    const rollOutcome = await resolveHideRollOutcome({ actionData, adjustedDC, autoCover });
    const {
      total,
      rollBase,
      originalTotal,
      baseRollTotal,
      die,
      margin,
      originalMargin,
      baseMargin,
      outcome,
      originalOutcome,
      originalOutcomeLabel,
    } = rollOutcome;

    let { newVisibility, originalNewVisibility } = await resolveHideVisibilityOutcomes({
      current,
      outcome,
      originalOutcome,
      originalTotal,
    });
    const calculatedNewVisibility = newVisibility;

    const positionQualification = await resolveHidePositionQualification({
      actionData,
      subject,
      current,
    });
    if (positionQualification) {
      newVisibility = applyHidePrerequisiteFallback(newVisibility, positionQualification);
    }

    // Check if we should show override displays (only if there's a meaningful difference)
    const shouldShowOverride =
      autoCover?.isOverride &&
      (total !== originalTotal ||
        margin !== originalMargin ||
        outcome !== originalOutcome ||
        newVisibility !== originalNewVisibility);

    const oldStateAvsControlled = this.isOldStateAvsControlled(
      {
        target: subject,
        currentVisibility: current,
        oldVisibility: current,
      },
      actionData,
    );

    return {
      target: subject,
      dc: adjustedDC,
      rollTotal: total,
      rollBase,
      dieResult: die,
      margin,
      originalMargin,
      baseMargin,
      outcome,
      originalOutcome,
      originalOutcomeLabel,
      originalNewVisibility,
      shouldShowOverride,
      currentVisibility: current,
      oldVisibility: current,
      oldVisibilityLabel: getVisibilityStateLabelKey(current, { manual: true }) || current,
      newVisibility,
      _calculatedNewVisibility: calculatedNewVisibility,
      oldStateAvsControlled,
      changed:
        isHideVisibilityChangeActionable(current, newVisibility, oldStateAvsControlled) ||
        outlivesTimedHidden(subject, actionData.actorToken || actionData.actor, newVisibility),
      autoCover,
      // Add original total for override display
      originalRollTotal: originalTotal,
      // Add base roll total for triple-bracket display
      baseRollTotal: baseRollTotal,
      positionQualification,
    };
  }
  outcomeToChange(actionData, outcome) {
    return {
      observer: outcome.target,
      target: actionData.actorToken || actionData.actor,
      newVisibility: outcome.newVisibility,
      oldVisibility: outcome.oldVisibility,
      oldStateAvsControlled: outcome.oldStateAvsControlled,
      timedOverride: outcome.timedOverride,
    };
  }
  buildCacheEntryFromChange(change) {
    return {
      observerId: change?.observer?.id ?? null,
      oldVisibility: change?.oldVisibility ?? null,
      oldStateAvsControlled: change?.oldStateAvsControlled === true,
    };
  }
  entriesToRevertChanges(entries, actionData) {
    return entries
      .map((e) => ({
        observer: this.getTokenById(e.observerId),
        target: actionData.actorToken || actionData.actor,
        newVisibility: e.oldStateAvsControlled ? 'avs' : e.oldVisibility,
      }))
      .filter((c) => c.observer && c.target && c.newVisibility);
  }
}
