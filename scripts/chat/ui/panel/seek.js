/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID } from '../../../constants.js';
import { hasSeekTemplateDocument } from '../../services/preview/seek-template.js';
import { hasActiveEncounter } from '../../services/infra/shared-utils.js';

export function buildSeekPanel(actionData, message) {
  const label = game.i18n.localize('SF2E_SIGHTLINES.SEEK_AUTOMATION.OPEN_RESULTS');
  const tooltip = game.i18n.localize('SF2E_SIGHTLINES.SEEK_AUTOMATION.OPEN_RESULTS_TOOLTIP');
  const title = 'Seek Results';
  const icon = 'fas fa-search';
  const actionName = 'open-seek-results';
  const buttonClass = 'sightlines-btn-seek';
  const panelClass = 'seek-panel';

  const msgForPanel = message || game.messages.get(actionData.messageId);
  const isSearchExploration =
    !!actionData.searchExploration || !!msgForPanel?.flags?.[MODULE_ID]?.searchExploration;
  const isSeekWithTemplateOption =
    !isSearchExploration &&
    hasActiveEncounter() &&
    game.settings.get(MODULE_ID, 'seekUseTemplate');
  const pendingSeek = msgForPanel?.flags?.[MODULE_ID]?.seekTemplate;
  const hasPendingTemplateFromPlayer = !!pendingSeek && game.user.isGM;
  const pendingHasTargets = !!pendingSeek?.hasTargets;
  const isFromPlayer = game.user.isGM && !!msgForPanel?.author && msgForPanel.author.isGM === false;

  const hasExistingTemplate =
    isSeekWithTemplateOption &&
    hasSeekTemplateDocument({
      messageId: actionData.messageId,
      actorId: actionData.actor?.id,
      userId: game.userId,
    });

  let actionButtonsHtml = '';
  if (isSearchExploration) {
    if (game.user.isGM) {
      actionButtonsHtml = `
        <button type="button" 
                class="sightlines-btn ${buttonClass}" 
                data-action="${actionName}"
                data-tooltip="${tooltip}">
          <i class="${icon}"></i> ${label}
        </button>`;
    }
  } else if (hasPendingTemplateFromPlayer) {
    if (pendingHasTargets) {
      actionButtonsHtml = `
        <button type="button" 
                class="sightlines-btn ${buttonClass}" 
                data-action="open-seek-results"
                data-tooltip="${tooltip}">
          <i class="${icon}"></i> ${label}
        </button>
        <button type="button"
                class="sightlines-btn ${buttonClass} apply-now"
                data-action="apply-now-seek"
                data-tooltip="${game.i18n.localize('SF2E_SIGHTLINES.UI.APPLY_WITHOUT_DIALOG')}">
          <i class="fas fa-check-double"></i> Apply Changes
        </button>`;
    } else {
      actionButtonsHtml = '';
    }
  } else if (isSeekWithTemplateOption) {
    actionButtonsHtml = `
      <button type="button"
              class="sightlines-btn ${buttonClass} setup-template"
              data-action="${hasExistingTemplate ? 'remove-seek-template' : 'setup-seek-template'}"
              data-tooltip="${game.i18n.localize('SF2E_SIGHTLINES.SEEK_AUTOMATION.SETUP_TEMPLATE_TOOLTIP')}">
        <i class="fas fa-bullseye"></i> ${
          hasExistingTemplate
            ? game.i18n.localize('SF2E_SIGHTLINES.SEEK_AUTOMATION.REMOVE_TEMPLATE')
            : game.i18n.localize('SF2E_SIGHTLINES.SEEK_AUTOMATION.SETUP_TEMPLATE')
        }
      </button>`;
    if (hasExistingTemplate && game.user.isGM) {
      actionButtonsHtml += `
        <button type="button"
                class="sightlines-btn ${buttonClass} apply-now"
                data-action="apply-now-seek"
                data-tooltip="${game.i18n.localize('SF2E_SIGHTLINES.UI.APPLY_WITHOUT_DIALOG')}">
          <i class="fas fa-check-double"></i> Apply Changes
        </button>`;
    }
    if (game.user.isGM && ((hasPendingTemplateFromPlayer && pendingHasTargets) || isFromPlayer)) {
      actionButtonsHtml =
        `
        <button type="button" 
                class="sightlines-btn ${buttonClass}" 
                data-action="open-seek-results"
                data-tooltip="${tooltip}">
          <i class="${icon}"></i> ${label}
        </button>` + actionButtonsHtml;
    }
  } else if (game.user.isGM) {
    actionButtonsHtml = `
      <button type="button" 
              class="sightlines-btn ${buttonClass}" 
              data-action="${actionName}"
              data-tooltip="${tooltip}">
        <i class="${icon}"></i> ${label}
      </button>
      <button type="button"
              class="sightlines-btn ${buttonClass} apply-now"
              data-action="apply-now-seek"
              data-tooltip="${game.i18n.localize('SF2E_SIGHTLINES.UI.APPLY_WITHOUT_DIALOG')}">
        <i class="fas fa-check-double"></i> Apply Changes
      </button>`;
  }

  return { title, icon, panelClass, actionButtonsHtml };
}
