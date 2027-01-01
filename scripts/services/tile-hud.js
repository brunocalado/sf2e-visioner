/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { runSearchExplorationForTile } from '../chat/services/search-exploration-service.js';
import { MODULE_ID } from '../constants.js';

export function onRenderTileHUD(app, html) {
  const column = html?.querySelector?.('div.col.left');
  if (!column) return;

  const action = 'sf2e-sightlines-search-exploration-tile';
  column.querySelector(`[data-action="${action}"]`)?.remove();

  const tile = app?.object;
  if (!game.user?.isGM || !game.settings.get(MODULE_ID, 'useHudButton')) return;
  if (!tile?.document?.getFlag?.(MODULE_ID, 'hiddenTile')) return;

  const button = document.createElement('div');
  button.className = 'control-icon';
  button.style.display = 'flex';
  button.setAttribute('data-action', action);
  button.setAttribute('data-tooltip', 'Roll Search exploration for PCs searching this hidden tile');
  button.innerHTML = '<i class="fas fa-search"></i>';
  button.addEventListener('click', async (event) => {
    event.preventDefault();
    event.stopPropagation();
    try {
      await runSearchExplorationForTile(tile);
    } catch (error) {
      console.error('SF2e Sightlines: Error rolling hidden tile Search exploration:', error);
    }
  });
  column.appendChild(button);
}
