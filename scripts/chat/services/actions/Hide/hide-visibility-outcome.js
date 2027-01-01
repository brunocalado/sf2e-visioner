/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { getDefaultNewStateFor } from '../../data/action-state-config.js';

export async function resolveHideVisibilityOutcomes({
  current,
  outcome,
  originalOutcome,
  originalTotal,
}) {
  const visibilityFor = (result) => getDefaultNewStateFor('hide', current, result) || current;
  const newVisibility = visibilityFor(outcome);
  const originalNewVisibility = originalTotal ? visibilityFor(originalOutcome) : newVisibility;

  return { newVisibility, originalNewVisibility };
}
