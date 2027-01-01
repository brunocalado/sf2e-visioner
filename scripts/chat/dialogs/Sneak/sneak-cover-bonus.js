/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID } from '../../../constants.js';
import autoCoverSystem from '../../../cover/auto-cover/AutoCoverSystem.js';
import { getCoverStealthBonusByState, readRolledCoverBonus } from '../../../helpers/cover-helpers.js';
import { getCoverBetween } from '../../../utils.js';
import { determineOutcome } from '../../services/infra/shared-utils.js';
import { isTakeCoverTrackingFlag } from '../../services/take-cover-expiration-service.js';

/**
 * Cover the observer gives the sneaking creature where it stands now. Cover set by hand wins over the
 * measure, except from Take Cover: its increase does not help a creature that moves (Player Core p. 207).
 */
export function measureSneakCover(observer, sneakingToken) {
  const setByHand = getCoverBetween(observer, sneakingToken) || 'none';
  if (!autoCoverSystem.isEnabled()) return setByHand;

  const pairFlag = sneakingToken.document.getFlag(
    MODULE_ID,
    `avs-override-from-${observer.document.id}`,
  );
  if (setByHand !== 'none' && !isTakeCoverTrackingFlag(pairFlag)) return setByHand;
  // A stored cover also comes back from the measure, as a source: here that is Take Cover's
  const ignoreRuleElementCoverSource = ({ type }) => type === 'manual-cover';
  return (
    autoCoverSystem.detectCoverBetweenTokens(observer, sneakingToken, {
      ignoreRuleElementCoverSource,
    }) || 'none'
  );
}

export function applySneakCoverBonus(outcome, bonus) {
  outcome.appliedCoverBonus = bonus;
  outcome.rollTotal = outcome.totalWithoutCover + bonus;
  outcome.margin = outcome.rollTotal - outcome.dc;
  outcome.outcome = determineOutcome(outcome.rollTotal, outcome.dieResult, outcome.dc);
}

function suggestCoverBonus(app, outcome, rolledCover) {
  const start = outcome.positionTransition?.startPosition?.coverState;
  const end = measureSneakCover(outcome.token, app.sneakingToken);
  // Cover helps a Sneak only when kept from start to end, so the lesser of the two counts. What lies
  // between is the GM's to judge, with the same buttons.
  const kept = Math.min(getCoverStealthBonusByState(start), getCoverStealthBonusByState(end));

  // Somebody put the system's effect on the sheet by hand. It names no observer, so it speaks only where
  // the scene has no cover. Lesser cover (+1) does not help Stealth.
  if (!kept && rolledCover >= 2) return rolledCover;
  return kept;
}

export function applySneakCoverSuggestions(app, outcomes) {
  const rolledCover = readRolledCoverBonus(app.sneakData);

  for (const outcome of outcomes) {
    // Only the first draw sees the total of the roll; later ones see a total that already has the bonus
    outcome.totalWithoutCover ??= outcome.rollTotal - rolledCover;
    // A free Sneak has no check
    if (outcome._tsFreeSneak) continue;

    const chosen = app.chosenCoverBonuses.get(outcome.token.id);
    applySneakCoverBonus(outcome, chosen ?? suggestCoverBonus(app, outcome, rolledCover));
  }
}
