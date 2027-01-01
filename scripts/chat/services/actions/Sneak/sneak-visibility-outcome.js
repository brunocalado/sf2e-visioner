/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { getDefaultNewStateFor } from '../../data/action-state-config.js';
import EnhancedSneakOutcome from './EnhancedSneakOutcome.js';

// The dialog asks FeatsHandler the same question, so both give the same result.
async function featLiftsEndRequirement(actionData, observer) {
  try {
    const { FeatsHandler } = await import('../../FeatsHandler.js');
    return FeatsHandler.overridePrerequisites(
      actionData.actorToken || actionData.actor,
      { startQualifies: true, endQualifies: false },
      { action: 'sneak', observer },
    ).endQualifies;
  } catch {
    return false;
  }
}

async function applyEndPositionRequirement(params, enhancedOutcome) {
  const { actionData, subject, current, outcome, positionTransition } = params;
  const endCover = positionTransition?.endPosition?.coverState;
  const endVis = positionTransition?.endPosition?.avsVisibility;
  const endQualifies =
    endCover === 'standard' || endCover === 'greater' || endVis === 'concealed';
  if (endQualifies) return enhancedOutcome.newVisibility;
  if (!(await featLiftsEndRequirement(actionData, subject))) return 'avs';
  // The enhanced outcome knows nothing of the ability and took the end position as a failure.
  return enhancedOutcome.positionQualifications.startQualifies
    ? resolveStandardVisibility(current, outcome)
    : enhancedOutcome.newVisibility;
}

function resolveStandardVisibility(current, outcome) {
  return getDefaultNewStateFor('sneak', current, outcome) || current;
}

async function resolveEnhancedVisibility(params) {
  const { actionData, subject, current, outcome, total, dc, die, positionTransition } = params;
  const enhancedOutcome = await EnhancedSneakOutcome.determineEnhancedOutcome({
    startVisibilityState: positionTransition.startPosition.avsVisibility,
    endVisibilityState: positionTransition.endPosition.avsVisibility,
    currentVisibilityState: current,
    rollOutcome: outcome,
    rollTotal: total,
    perceptionDC: dc,
    dieResult: die,
    observerToken: subject,
    sneakingToken: actionData.actor,
    positionTransition,
  });

  const newVisibility = await applyEndPositionRequirement(params, enhancedOutcome);
  return { newVisibility, enhancedOutcome };
}

async function resolveDisplayedVisibility(params) {
  const positionTransition = await params.getPositionTransitionForSubject(params.subject);
  if (positionTransition?.startPosition && positionTransition?.endPosition) {
    const { newVisibility, enhancedOutcome } = await resolveEnhancedVisibility({
      ...params,
      positionTransition,
    });
    return { newVisibility, enhancedOutcome, positionTransition };
  }

  return {
    newVisibility: resolveStandardVisibility(params.current, params.outcome),
    enhancedOutcome: null,
    positionTransition,
  };
}

async function resolveOriginalVisibility({
  actionData,
  subject,
  current,
  originalOutcome,
  originalTotal,
  dc,
  die,
  enhancedOutcome,
  positionTransition,
  newVisibility,
}) {
  if (!originalTotal) return newVisibility;

  try {
    if (enhancedOutcome && positionTransition?.startPosition && positionTransition?.endPosition) {
      const originalEnhanced = await EnhancedSneakOutcome.determineEnhancedOutcome({
        startVisibilityState: positionTransition.startPosition.avsVisibility,
        endVisibilityState: positionTransition.endPosition.avsVisibility,
        currentVisibilityState: current,
        rollOutcome: originalOutcome,
        rollTotal: originalTotal,
        perceptionDC: dc,
        dieResult: die,
        observerToken: subject,
        sneakingToken: actionData.actor,
        positionTransition,
      });
      return originalEnhanced.newVisibility;
    }

    return getDefaultNewStateFor('sneak', current, originalOutcome) || current;
  } catch (error) {
    console.warn('SF2e Sightlines | Failed to calculate original enhanced outcome:', error);
    return getDefaultNewStateFor('sneak', current, originalOutcome) || current;
  }
}

export async function resolveSneakVisibilityOutcome({
  actionData,
  subject,
  current,
  outcome,
  originalOutcome,
  originalTotal,
  total,
  dc,
  die,
  getPositionTransitionForSubject,
}) {
  let displayed;
  try {
    displayed = await resolveDisplayedVisibility({
      actionData,
      subject,
      current,
      outcome,
      total,
      dc,
      die,
      getPositionTransitionForSubject,
    });
  } catch (error) {
    console.warn(
      'SF2e Sightlines | Enhanced outcome determination failed, using standard logic:',
      error,
    );
    displayed = {
      newVisibility: resolveStandardVisibility(current, outcome),
      enhancedOutcome: null,
      positionTransition: null,
    };
  }

  const { newVisibility } = displayed;
  const originalNewVisibility = await resolveOriginalVisibility({
    actionData,
    subject,
    current,
    originalOutcome,
    originalTotal,
    dc,
    die,
    enhancedOutcome: displayed.enhancedOutcome,
    positionTransition: displayed.positionTransition,
    newVisibility,
  });

  return {
    newVisibility,
    originalNewVisibility,
    enhancedOutcome: displayed.enhancedOutcome,
    positionTransition: displayed.positionTransition,
  };
}
