/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { getCoverStealthBonusByState, readRolledCoverBonus } from '../../../../helpers/cover-helpers.js';
import { calculateStealthRollTotals, determineOutcome } from '../../infra/shared-utils.js';
import { getOutcomeLabel } from '../../ui/dialog-utils.js';

function getDieResult(actionData) {
  return Number(
    actionData?.roll?.dice?.[0]?.results?.[0]?.result ??
      actionData?.roll?.dice?.[0]?.total ??
      actionData?.roll?.terms?.[0]?.total ??
      0,
  );
}

export async function resolveHideRollOutcome({ actionData, adjustedDC, autoCover }) {
  const baseTotal = Number(actionData?.roll?.total ?? 0);
  // The scene's cover takes the place of the system effect's, and lesser cover (+1) does not help Stealth
  const rolledCover = readRolledCoverBonus(actionData);
  const replaced = rolledCover < 2 || getCoverStealthBonusByState(autoCover?.state) > 0;
  const { total, originalTotal, baseRollTotal } = calculateStealthRollTotals(
    replaced ? baseTotal - rolledCover : baseTotal,
    autoCover,
    actionData,
  );

  const die = getDieResult(actionData);
  const margin = total - adjustedDC;
  const originalMargin = originalTotal ? originalTotal - adjustedDC : margin;
  const baseMargin = baseRollTotal ? baseRollTotal - adjustedDC : margin;
  const outcome = determineOutcome(total, die, adjustedDC);
  const originalOutcome = originalTotal
    ? determineOutcome(originalTotal, die, adjustedDC)
    : outcome;
  const originalOutcomeLabel = originalTotal ? getOutcomeLabel(originalOutcome) : null;

  return {
    total,
    rollBase: baseTotal,
    originalTotal,
    baseRollTotal,
    die,
    margin,
    originalMargin,
    baseMargin,
    outcome,
    originalOutcome,
    originalOutcomeLabel,
  };
}
