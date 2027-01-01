/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { updateOutcomeCell } from '../../services/data/outcome-display.js';
import { notify } from '../../services/infra/notifications.js';
import { applySneakCoverBonus } from './sneak-cover-bonus.js';

async function recalculateCoverBonusOutcome(app, outcome, row, bonus) {
  applySneakCoverBonus(outcome, bonus);
  row.querySelector('.roll-total').textContent = outcome.rollTotal;
  updateOutcomeCell(
    row.querySelector('.outcome'),
    app.getOutcomeClass(outcome.outcome),
    app.getOutcomeLabel(outcome.outcome),
  );

  try {
    if (typeof app._recalculateNewVisibilityForOutcome === 'function') {
      await app._recalculateNewVisibilityForOutcome(outcome);
    }
  } catch {
    /* Recalculation is best-effort for immediate UI feedback */
  }

  app._updateVisibilityStateIndicators(row, outcome.newVisibility);
}

export async function setSneakCoverBonus(app, target) {
  if (!app) return;

  const tokenId = target.dataset.tokenId;
  const bonus = parseInt(target.dataset.bonus, 10);
  if (!tokenId || Number.isNaN(bonus)) return;

  const outcome = app.outcomes.find((candidate) => candidate.token.id === tokenId);
  if (!outcome) return;

  app.chosenCoverBonuses.set(tokenId, bonus);

  const row = target.closest('tr');
  const coverButtons = row.querySelectorAll('.cover-bonus-btn');
  coverButtons.forEach((button) => button.classList.remove('active'));
  target.classList.add('active');

  await recalculateCoverBonusOutcome(app, outcome, row, bonus);
  notify.info(
    `Applied +${bonus} cover bonus to ${outcome.token.name} (Roll: ${outcome.rollTotal} vs DC ${outcome.dc})`,
  );
}

export async function applyAllSneakCoverBonus(app, target) {
  if (!app) return;

  const bonus = parseInt(target.dataset.bonus, 10);
  if (Number.isNaN(bonus)) return;

  let appliedCount = 0;

  for (const outcome of app.outcomes) {
    if (!outcome.token) continue;

    app.chosenCoverBonuses.set(outcome.token.id, bonus);
    const row = app.element.querySelector(`tr[data-token-id="${outcome.token.id}"]`);
    if (!row) continue;

    const coverButtons = row.querySelectorAll('.cover-bonus-btn');
    coverButtons.forEach((button) => {
      button.classList.remove('active');
      if (parseInt(button.dataset.bonus, 10) === bonus) {
        button.classList.add('active');
      }
    });

    await recalculateCoverBonusOutcome(app, outcome, row, bonus);
    appliedCount++;
  }

  const applyAllButtons = app.element.querySelectorAll('.apply-all-cover-btn');
  applyAllButtons.forEach((button) => button.classList.remove('active'));
  target.classList.add('active');
  applyAllButtons.forEach((button) => button.classList.remove('active'));

  notify.info(`Applied +${bonus} cover bonus to all ${appliedCount} observers`);
}
