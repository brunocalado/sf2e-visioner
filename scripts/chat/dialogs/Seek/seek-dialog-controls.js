/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID } from '../../../constants.js';

async function renderSeekDialog(app) {
  return app?.render?.({ force: true });
}

async function updateSetting(key, value) {
  try {
    await game.settings.set(MODULE_ID, key, value);
  } catch {
    /* Per-user setting persistence is non-critical */
  }
}

async function refreshFilteredOutcomes(app) {
  try {
    const list = await app.getFilteredOutcomes();
    app.outcomes = list;
    return renderSeekDialog(app);
  } catch {
    return renderSeekDialog(app);
  }
}

export function bindSeekInlineControls(app, content) {
  if (!content || content._sf2eSightlinesSeekInlineControlsBound) return;
  content._sf2eSightlinesSeekInlineControlsBound = true;

  content.addEventListener('change', async (event) => {
    const input = event.target?.closest?.('input[data-action]');
    if (!input || !content.contains(input)) return;

    if (input.dataset.action === 'toggleIgnoreAllies') {
      app.ignoreAllies = !!input.checked;
      app.bulkActionState = 'initial';
      await refreshFilteredOutcomes(app);
    } else if (input.dataset.action === 'toggleIgnoreWalls') {
      app.ignoreWalls = !!input.checked;
      app.bulkActionState = 'initial';
      await refreshFilteredOutcomes(app);
    } else if (input.dataset.action === 'toggleHideFoundryHidden') {
      app.hideFoundryHidden = !!input.checked;
      await updateSetting('hideFoundryHiddenTokens', app.hideFoundryHidden);
      await renderSeekDialog(app);
    }
  });
}

export async function toggleSeekEncounterFilter(app, target) {
  if (!app) return;
  app.encounterOnly = !!target.checked;
  app.bulkActionState = 'initial';
  return renderSeekDialog(app);
}

export async function toggleSeekFilterByDetection(app, target) {
  if (!app) return;
  app.filterByDetection = !!target.checked;
  app.bulkActionState = 'initial';
  return renderSeekDialog(app);
}

export async function toggleSeekIgnoreAllies(app, target) {
  if (!app) return;
  app.ignoreAllies = !!target.checked;
  app.bulkActionState = 'initial';
  await updateSetting('ignoreAllies', app.ignoreAllies);
  return renderSeekDialog(app);
}

export async function toggleSeekHideFoundryHidden(app, target) {
  if (!app) return;
  app.hideFoundryHidden = !!target.checked;
  app.bulkActionState = 'initial';
  await updateSetting('hideFoundryHiddenTokens', app.hideFoundryHidden);
  return renderSeekDialog(app);
}

export async function toggleSeekIgnoreWalls(app, target) {
  if (!app) return;
  app.ignoreWalls = !!target.checked;
  app.bulkActionState = 'initial';
  return renderSeekDialog(app);
}

export async function toggleSeekShowOnlyChanges(app, target) {
  if (!app) return;
  app.showOnlyChanges = !!target.checked;
  app.bulkActionState = 'initial';
  return renderSeekDialog(app);
}
