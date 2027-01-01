/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

export function buildTakeCoverPanel() {
  const label = 'Open Take Cover Results';
  const tooltip = 'Preview and apply Take Cover changes';
  const title = 'Take Cover';
  const icon = 'fas fa-shield-alt';
  const actionName = 'open-take-cover-results';
  const buttonClass = 'sightlines-btn-take-cover';
  const panelClass = 'take-cover-panel';

  let actionButtonsHtml = '';
  if (game.user.isGM) {
    actionButtonsHtml = `
      <button type="button" 
              class="sightlines-btn ${buttonClass}" 
              data-action="${actionName}"
              data-tooltip="${tooltip}">
        <i class="${icon}"></i> ${label}
      </button>
      <button type="button"
              class="sightlines-btn ${buttonClass} apply-now"
              data-action="apply-now-take-cover"
              data-tooltip="${game.i18n.localize('SF2E_SIGHTLINES.UI.APPLY_COVER_CHANGES_WITHOUT_DIALOG')}">
        <i class="fas fa-check-double"></i> Apply Changes
      </button>`;
  }

  return { title, icon, panelClass, actionButtonsHtml };
}
