/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { notify } from '../../services/infra/notifications.js';
import {
  rememberPairOverride,
  restorePairOverride,
} from '../BaseAction/base-action-apply-revert.js';

function getDiverter(app) {
  return app.actionData?.actorToken || app.actionData?.actor;
}

export async function applyDiversionChange(app, button) {
  if (!app) return;

  const tokenId = button?.dataset.tokenId;
  const outcome = app.outcomes.find((candidate) => candidate.observer.id === tokenId);
  if (!outcome) return;

  const effectiveNewState = outcome.overrideState || outcome.newVisibility;

  try {
    const { applyNowDiversion } = await import('../../services/index.js');
    const rowTimerConfig = app.rowTimers?.get(tokenId);
    const overrideValue = await buildDiversionOverrideValue(effectiveNewState, rowTimerConfig);
    const overrides = { [tokenId]: overrideValue };

    rememberPairOverride(app, outcome.observer, getDiverter(app));
    await applyNowDiversion({ ...app.actionData, overrides });

    if (rowTimerConfig) {
      app.rowTimers.delete(tokenId);
      app._updateRowTimerButton?.(tokenId);
    }
  } catch {
    /* Apply is best-effort from preview dialog */
  }

  app.updateRowButtonsToApplied([{ target: { id: tokenId }, hasActionableChange: true }]);
  enableDiversionRevertAll(app);
  app.updateChangesCount();
}

export async function revertDiversionChange(app, button) {
  if (!app) return;

  const tokenId = button?.dataset.tokenId;
  const outcome = app.outcomes.find((candidate) => candidate.observer.id === tokenId);
  if (!outcome) return;

  try {
    const handedBack = await restorePairOverride(
      app,
      outcome.observer,
      getDiverter(app),
      'diversion_action',
    );
    if (!handedBack) {
      const { applyVisibilityChanges } = await import('../../services/infra/shared-utils.js');
      const revertVisibility = outcome.oldVisibility || outcome.currentVisibility;
      const changes = [{ target: app.actionData?.actor, newVisibility: revertVisibility }];

      await applyVisibilityChanges(outcome.observer, changes, {
        direction: 'observer_to_target',
      });
    }
  } catch {
    /* Revert is best-effort from preview dialog */
  }

  app.updateRowButtonsToReverted([{ target: { id: tokenId }, hasActionableChange: true }]);
  app.bulkActionState = 'initial';
  app.updateBulkActionButtons();
  app.updateChangesCount();
}

export async function applyAllDiversionChanges(app) {
  if (!app) {
    console.error('Create a Diversion Dialog not found');
    return;
  }

  if (app.bulkActionState === 'applied') {
    const anyActionable = (app.outcomes || []).some((outcome) => outcome?.hasActionableChange);
    if (!anyActionable) {
      notify.warn(
        'Apply All has already been used. Use Revert All to undo changes.',
      );
      return;
    }
  }

  const changedOutcomes = getChangedDiversionOutcomes(app);
  if (changedOutcomes.length === 0) {
    notify.warn('No visibility changes to apply.');
    return;
  }

  try {
    const { applyNowDiversion } = await import('../../services/index.js');
    const overrides = collectDiversionOverrides(changedOutcomes);
    for (const outcome of changedOutcomes) {
      rememberPairOverride(app, outcome.observer, getDiverter(app));
    }
    await applyNowDiversion(
      { ...app.actionData, ignoreAllies: app.ignoreAllies, overrides },
    );
  } catch {
    /* Apply all is best-effort from preview dialog */
  }

  app.updateRowButtonsToApplied(
    changedOutcomes.map((outcome) => ({
      target: { id: outcome.observer.id },
      hasActionableChange: true,
    })),
  );

  app.bulkActionState = 'applied';
  app.updateBulkActionButtons();
  app.updateChangesCount();

  notify.info(
    'Applied all diversion visibility changes.',
  );
}

export async function revertAllDiversionChanges(app) {
  if (!app) {
    console.error('Create a Diversion Dialog not found');
    return;
  }

  if (app.bulkActionState === 'reverted') {
    notify.warn(
      'Revert All has already been used. Use Apply All to reapply changes.',
    );
    return;
  }

  const changedOutcomes = getChangedDiversionOutcomes(app);
  if (changedOutcomes.length === 0) {
    notify.warn('No visibility changes to revert.');
    return;
  }

  try {
    const { revertNowDiversion } = await import('../../services/index.js');
    await revertNowDiversion(
      { ...app.actionData, ignoreAllies: app.ignoreAllies },
    );
    app._pairsBeforeApply?.clear();
  } catch {
    /* Revert all is best-effort from preview dialog */
  }

  app.updateRowButtonsToReverted(
    changedOutcomes.map((outcome) => ({
      target: { id: outcome.observer.id },
      hasActionableChange: true,
    })),
  );

  app.bulkActionState = 'reverted';
  app.updateBulkActionButtons();
  app.updateChangesCount();

  notify.info(
    'Reverted all diversion visibility changes.',
  );
}

async function buildDiversionOverrideValue(effectiveNewState, rowTimerConfig) {
  if (!rowTimerConfig) return effectiveNewState;

  try {
    const { TimedOverrideManager } = await import('../../../services/TimedOverrideManager.js');
    const timedOverride = TimedOverrideManager._buildTimedOverrideData(rowTimerConfig);
    return { state: effectiveNewState, timedOverride };
  } catch (error) {
    console.error('SF2e Sightlines | Diversion row apply: Failed to build timer:', error);
    return effectiveNewState;
  }
}

function enableDiversionRevertAll(app) {
  try {
    const revertAllButton = app.element.querySelector('.bulk-action-btn[data-action="revertAll"]');
    if (!revertAllButton) return;

    revertAllButton.disabled = false;
    revertAllButton.innerHTML = `<i class="fas fa-undo"></i> ${game.i18n.localize('SF2E_SIGHTLINES.UI.REVERT_ALL_BUTTON')}`;
  } catch {
    /* Button may not exist in unit harness */
  }
}

function getChangedDiversionOutcomes(app) {
  const filteredOutcomes = app.processedOutcomes || app.outcomes || [];

  return filteredOutcomes.filter(
    (outcome) =>
      outcome.hasActionableChange || (outcome.changed && outcome.newVisibility !== 'avs'),
  );
}

function collectDiversionOverrides(changedOutcomes) {
  const overrides = {};

  for (const outcome of changedOutcomes) {
    const id = outcome?.observer?.id;
    const state = outcome?.overrideState || outcome?.newVisibility;
    if (id && state) overrides[id] = state;
  }

  return overrides;
}
