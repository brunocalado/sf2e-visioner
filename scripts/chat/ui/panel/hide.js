/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

export function buildHidePanel() {
  const label = 'Open Hide Results';
  const tooltip = 'Preview and apply Hide visibility changes';
  const title = 'Hide Results';
  const icon = 'fas fa-mask';
  const actionName = 'open-hide-results';
  const buttonClass = 'sightlines-btn-hide';
  const panelClass = 'hide-panel';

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
              data-action="apply-now-hide"
              data-tooltip="${game.i18n.localize('SF2E_SIGHTLINES.UI.APPLY_WITHOUT_DIALOG')}">
        <i class="fas fa-check-double"></i> Apply Changes
      </button>`;
  }

  return { title, icon, panelClass, actionButtonsHtml };
}
