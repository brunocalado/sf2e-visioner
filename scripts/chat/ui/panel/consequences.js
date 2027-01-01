/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

function attackPanelText() {
  return {
    label: 'Open Attack Consequences',
    tooltip: 'Preview and apply visibility changes after attack from hidden/undetected attacker',
    title: 'Attack Consequences',
    icon: 'fas fa-crosshairs',
  };
}

function stealthBreakPanelText() {
  return {
    label: game.i18n.localize('SF2E_SIGHTLINES.UI.STEALTH_BREAK_OPEN'),
    tooltip: game.i18n.localize('SF2E_SIGHTLINES.UI.STEALTH_BREAK_TOOLTIP'),
    title: game.i18n.localize('SF2E_SIGHTLINES.UI.STEALTH_BREAK_TITLE'),
    icon: 'fas fa-eye',
  };
}

export function buildConsequencesPanel(actionData) {
  const { label, tooltip, title, icon } = actionData?.attackData?.stealthBreak
    ? stealthBreakPanelText()
    : attackPanelText();
  const actionName = 'open-consequences-results';
  const buttonClass = 'sightlines-btn-consequences';
  const panelClass = 'consequences-panel';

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
              data-action="apply-now-consequences"
              data-tooltip="${game.i18n.localize('SF2E_SIGHTLINES.UI.APPLY_WITHOUT_DIALOG')}">
        <i class="fas fa-check-double"></i> Apply Changes
      </button>`;
  }

  return { title, icon, panelClass, actionButtonsHtml };
}
