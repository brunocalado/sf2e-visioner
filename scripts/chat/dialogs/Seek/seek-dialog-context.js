/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID } from '../../../constants.js';
import {
  applySeekVisualFilters,
  calculateFilteredSeekActionability,
  getSeekDialogFilteredOutcomes,
  isSeekRangeLimited,
  isSeekTemplateMode,
} from './seek-dialog-filtering.js';
import { prepareSeekOutcomeContexts } from './seek-outcome-context.js';
import { buildSeekSenseContext } from './seek-sense-context.js';
import { viewportEmptiedRows } from '../BaseAction/base-action-empty-rows.js';

export function initializeSeekDialogFilters(app) {
  if (app._hasInitializedFilters) return;

  if (isSeekRangeLimited()) {
    app.filterByDetection = false;
  }

  app._hasInitializedFilters = true;
}

export async function prepareSeekDialogContext(app, context) {
  initializeSeekDialogFilters(app);

  const isSearchGroup = app.isSearchExplorationGroup();
  const processedOutcomes = await listSeekRows(app);

  // Preserve existing Apply All state behavior from the dialog shell.
  processedOutcomes.forEach((processedOutcome, index) => {
    if (app.outcomes[index]) {
      app.outcomes[index].hasActionableChange = processedOutcome.hasActionableChange;
    }
  });

  context.seeker = {
    name: app.actorToken?.name || 'Unknown Actor',
    image: app.resolveTokenImage(app.actorToken),
    actionType: 'seek',
    actionLabel: 'Seek action results analysis',
  };

  Object.assign(
    context,
    await buildSeekSenseContext(app.actorToken, {
      sourceOutcomes: app._originalOutcomes,
      processedOutcomes,
    }),
  );

  context.outcomes = processedOutcomes;
  context.ignoreWalls = !!app.ignoreWalls;
  context.ignoreAllies = !!app.ignoreAllies;
  context.hideFoundryHidden = !!app.hideFoundryHidden;

  const templateMode = isSeekTemplateMode(app.actionData);
  context.isTemplateMode = templateMode;
  context.isRangeLimited = isSeekRangeLimited();
  context.detectionFilterDisabled = templateMode || isSearchGroup;
  context.avsEnabled = game.settings?.get?.(MODULE_ID, 'autoVisibilityEnabled') ?? false;

  app.outcomes = processedOutcomes;

  Object.assign(context, app.buildCommonContext(processedOutcomes));
  context.viewportEmptied = await viewportEmptiedRows(app, processedOutcomes, () =>
    listSeekRows(app),
  );
  return context;
}

async function listSeekRows(app) {
  const filtered = await getSeekDialogFilteredOutcomes(app, {
    includeDefeated: true,
    preserveOverrides: true,
  });

  return applySeekVisualFilters(await prepareSeekOutcomeContexts(app, filtered), {
    hideFoundryHidden: app.hideFoundryHidden,
    showOnlyChanges: app.showOnlyChanges,
    isSearchGroup: app.isSearchExplorationGroup(),
  });
}

export async function getSeekDisplayOutcomes(app) {
  try {
    const filtered = await getSeekDialogFilteredOutcomes(app, { preserveOverrides: true });
    if (!Array.isArray(filtered)) return [];

    const processed = filtered.map((outcome) => {
      try {
        const overrideState = outcome.overrideState ?? null;
        return {
          ...outcome,
          rowId: app.getOutcomeTokenId(outcome),
          overrideState,
          hasActionableChange: calculateFilteredSeekActionability(app, outcome, overrideState),
        };
      } catch {
        return { ...outcome };
      }
    });

    return applySeekVisualFilters(processed, {
      hideFoundryHidden: app.hideFoundryHidden,
      showOnlyChanges: app.showOnlyChanges,
      isSearchGroup: app.isSearchExplorationGroup(),
    });
  } catch {
    return Array.isArray(app.outcomes) ? app.outcomes : [];
  }
}
