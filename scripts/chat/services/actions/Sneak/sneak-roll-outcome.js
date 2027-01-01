/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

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

export async function resolveSneakRollOutcome({ actionData, dc }) {
  const baseTotal = Number(actionData?.roll?.total ?? 0);
  const { total, originalTotal, baseRollTotal } = calculateStealthRollTotals(
    baseTotal,
    null,
    actionData,
  );

  const die = getDieResult(actionData);
  const margin = total - dc;
  const originalMargin = originalTotal ? originalTotal - dc : margin;
  const baseMargin = baseRollTotal ? baseRollTotal - dc : margin;
  const outcome = determineOutcome(total, die, dc);
  const originalOutcome = originalTotal ? determineOutcome(originalTotal, die, dc) : outcome;
  const originalOutcomeLabel = originalTotal ? getOutcomeLabel(originalOutcome) : null;

  return {
    baseTotal,
    total,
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
