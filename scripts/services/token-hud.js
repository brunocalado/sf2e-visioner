/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/**
 * Token HUD integration for SF2e Sightlines
 * Based on the approach from pf2e-flatcheck-helper
 */

import { openVisibilityManagerWithMode } from '../api.js';
import {
  isSearchExplorationHudTarget,
  runSearchExplorationForTarget,
} from '../chat/services/search-exploration-service.js';
import { MODULE_ID } from '../constants.js';

/**
 * Handle rendering of token HUD to add visibility button
 * @param {TokenHUD} app - The token HUD application
 * @param {HTMLElement} html - The HTML element of the HUD
 */
export function onRenderTokenHUD(app, html) {
  // Only add button if HUD button setting is enabled
  if (!game.settings.get(MODULE_ID, 'useHudButton')) {
    return;
  }

  renderSearchExplorationButton(app, html);

  // Respect loot-actors setting for the visibility manager only.
  try {
    const token = app?.object;
    if (token?.actor?.type === 'loot' && !game.settings.get(MODULE_ID, 'includeLootActors')) {
      return;
    }
  } catch (_) {}

  renderVisibilityButton(app, html);
}

function getHudLeftColumn(html) {
  return html?.querySelector('div.col.left') ?? null;
}

function renderSearchExplorationButton(app, html) {
  const token = app.object;
  if (!token || !game.user.isGM || !game.settings.get(MODULE_ID, 'searchHudButton')) return;
  if (!isSearchExplorationHudTarget(token)) return;

  const column = getHudLeftColumn(html);
  if (!column) {
    console.warn('SF2e Sightlines: Could not find left column in token HUD');
    return;
  }

  const existing = column.querySelector('[data-action="sf2e-sightlines-search-exploration"]');
  if (existing) existing.remove();

  const buttonElement = document.createElement('div');
  buttonElement.className = 'control-icon';
  buttonElement.style.display = 'flex';
  buttonElement.setAttribute('data-action', 'sf2e-sightlines-search-exploration');
  buttonElement.setAttribute(
    'data-tooltip',
    'Roll Search exploration for PCs searching this area',
  );
  buttonElement.innerHTML = '<i class="fas fa-search"></i>';

  buttonElement.addEventListener('click', async (event) => {
    event.preventDefault();
    event.stopPropagation();

    try {
      await runSearchExplorationForTarget(token);
    } catch (error) {
      console.error('SF2e Sightlines: Error rolling Search exploration:', error);
    }
  });

  column.appendChild(buttonElement);
}

/**
 * Render the visibility button in the token HUD
 * @param {TokenHUD} app - The token HUD application
 * @param {HTMLElement} html - The HTML element of the HUD
 */
function renderVisibilityButton(app, html) {
  const token = app.object;
  if (!token) return;

  // Only show for GMs
  if (!game.user.isGM) {
    return;
  }

  const column = getHudLeftColumn(html);
  if (!column) {
    console.warn('SF2e Sightlines: Could not find left column in token HUD');
    return;
  }

  // Remove any existing instance first
  const existing = column.querySelector('[data-action="sf2e-sightlines-visibility"]');
  if (existing) existing.remove();

  // Create the button element
  const buttonElement = document.createElement('div');
  buttonElement.className = 'control-icon';
  buttonElement.style.display = 'flex';
  buttonElement.setAttribute('data-action', 'sf2e-sightlines-visibility');
  buttonElement.setAttribute(
    'data-tooltip',
    'Visibility Manager (Left: Target Mode | Right: Observer Mode)',
  );
  buttonElement.innerHTML = '<i class="fas fa-face-hand-peeking"></i>';

  // Add click handlers for both left and right click
  buttonElement.addEventListener('click', async (event) => {
    event.preventDefault();
    event.stopPropagation();

    try {
      await openVisibilityManagerWithMode(token, 'target');
    } catch (error) {
      console.error('SF2e Sightlines: Error opening visibility manager in target mode:', error);
    }
  });

  buttonElement.addEventListener('contextmenu', async (event) => {
    event.preventDefault();
    event.stopPropagation();

    try {
      await openVisibilityManagerWithMode(token, 'observer');
    } catch (error) {
      console.error('SF2e Sightlines: Error opening visibility manager in observer mode:', error);
    }
  });

  // Add the button to the column
  column.appendChild(buttonElement);
}

