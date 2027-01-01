/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { isPrimaryGM } from '../services/gm-election.js';

// PF2e invokes native rule onCreate only on the originating client. Player
// clients cannot write Sightlines' scene flags, so the active GM applies them.
export async function applyPlayerCreatedSightlinesRules(
  item,
  userId,
  {
    isGM = isPrimaryGM,
    isOriginGM = (id) => globalThis.game?.users?.get?.(id)?.isGM === true,
  } = {},
) {
  if (!isGM() || !item?.parent || !userId || isOriginGM(userId)) return false;
  const rules = (item.rules || []).filter((rule) => rule.key === 'SF2eSightlinesEffect');
  for (const rule of rules) await rule.applyOperations({ triggerRecalculation: true });
  return rules.length > 0;
}
