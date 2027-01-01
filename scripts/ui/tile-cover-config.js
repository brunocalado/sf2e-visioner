/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID } from '../constants.js';

const COVER_OPTIONS = [
  { value: 'auto', icon: 'fas fa-bolt-auto' },
  { value: 'none', icon: 'fas fa-shield-slash' },
  { value: 'lesser', icon: 'fa-regular fa-shield' },
  { value: 'standard', icon: 'fas fa-shield-alt' },
  { value: 'greater', icon: 'fas fa-shield' },
];

function tooltipKey(value) {
  return `SF2E_SIGHTLINES.UI.TILE_COVER_${value.toUpperCase()}_TOOLTIP`;
}

export function onRenderTileConfig(app, html) {
  try {
    const form =
      html?.querySelector?.('form') || html?.querySelector?.('.window-content') || html;
    if (!form || form.querySelector('.sf2e-sightlines-tile-cover-settings')) return;

    const current = app?.document?.getFlag?.(MODULE_ID, 'coverOverride') || 'auto';
    const hiddenTile = !!app?.document?.getFlag?.(MODULE_ID, 'hiddenTile');
    const savedStealthDC = Number(app?.document?.getFlag?.(MODULE_ID, 'stealthDC'));
    const stealthDC = Number.isFinite(savedStealthDC) && savedStealthDC > 0
      ? Math.round(savedStealthDC) : '';
    const fieldset = document.createElement('fieldset');
    fieldset.className = 'sf2e-sightlines-tile-cover-settings';
    fieldset.innerHTML = `
      <legend>SF2e Sightlines</legend>
      <div class="form-group">
        <label>${game.i18n.localize('SF2E_SIGHTLINES.UI.COVER_LABEL')}</label>
        <div class="cover-override-buttons">
          ${COVER_OPTIONS.map(
            ({ value, icon }) => `
              <button type="button"
                      class="sightlines-icon-btn ${current === value ? 'active' : ''}"
                      data-cover-override="${value}"
                      data-tooltip="${game.i18n.localize(tooltipKey(value))}">
                <i class="${icon}"></i>
              </button>`,
          ).join('')}
        </div>
        <input type="hidden" name="flags.${MODULE_ID}.coverOverride" value="${current === 'auto' ? '' : current}">
        <p class="notes">Configured cover applies when an attack line crosses this tile.</p>
      </div>
      ${game.user?.isGM ? `<div class="form-group">
        <label>Hidden Tile</label>
        <input type="checkbox" data-hidden-tile-toggle ${hiddenTile ? 'checked' : ''}>
        <input type="hidden" name="flags.${MODULE_ID}.hiddenTile" data-dtype="Boolean" value="${hiddenTile}">
        <p class="notes">Hide artwork from players until their observer discovers this tile.</p>
      </div>
      <div class="form-group">
        <label>Stealth DC</label>
        <input type="number" inputmode="numeric" min="0" step="1" name="flags.${MODULE_ID}.stealthDC" value="${stealthDC}">
        <p class="notes">Leave blank to use the Hidden Wall Stealth DC setting.</p>
      </div>
      <div class="form-group">
        <button type="button" data-search-hidden-tile><i class="fa-solid fa-search"></i> Roll Search Exploration</button>
        <p class="notes">Roll for characters using Search against this saved hidden tile.</p>
      </div>` : ''}
    `;

    const basicTab = form.querySelector(
      '.tab[data-tab="position"], .tab[data-tab="basic"], .tab[data-tab="basics"], .tab[data-tab="configuration"]',
    );
    const host = basicTab || form;
    const footer = host.querySelector(':scope > footer, :scope > .form-footer');
    if (footer) host.insertBefore(fieldset, footer);
    else host.appendChild(fieldset);

    const input = fieldset.querySelector(`input[name="flags.${MODULE_ID}.coverOverride"]`);
    const buttons = Array.from(fieldset.querySelectorAll('[data-cover-override]'));
    for (const button of buttons) {
      button.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        const value = button.dataset.coverOverride;
        for (const candidate of buttons) candidate.classList.toggle('active', candidate === button);
        if (input) input.value = value === 'auto' ? '' : value;
      });
    }
    const hiddenTileToggle = fieldset.querySelector('[data-hidden-tile-toggle]');
    hiddenTileToggle?.addEventListener('change', () => {
      const hiddenTileInput = fieldset.querySelector(`input[name="flags.${MODULE_ID}.hiddenTile"]`);
      if (hiddenTileInput) hiddenTileInput.value = String(hiddenTileToggle.checked);
    });
    fieldset.querySelector('[data-search-hidden-tile]')?.addEventListener('click', async (event) => {
      event.preventDefault();
      const { runSearchExplorationForTile } = await import('../chat/services/search-exploration-service.js');
      const tile = app?.document?.object || globalThis.canvas?.tiles?.get?.(app?.document?.id);
      await runSearchExplorationForTile(tile);
    });
  } catch (error) {
    console.warn('SF2e Sightlines | Failed to inject Tile cover configuration:', error);
  }
}
