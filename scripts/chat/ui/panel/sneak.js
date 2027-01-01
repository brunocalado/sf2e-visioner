/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID } from '../../../constants.js';
import { FeatsHandler } from '../../services/FeatsHandler.js';

function buildSneakDistanceChipHTML(tokenOrActor) {
  try {
    const actor = tokenOrActor?.actor || tokenOrActor?.document?.actor || tokenOrActor;
    const isNPC = actor?.type === 'npc';
    const baseFromFlag = actor?.getFlag?.(MODULE_ID, 'sneak-original-walk-speed');
    const baseSpeed = Number(baseFromFlag ?? actor?.system?.movement?.speeds?.land?.value ?? 0) || 0;
    if (!actor || baseSpeed <= 0) return '';

    const multiplier = Number(FeatsHandler.getSneakSpeedMultiplier(actor) ?? 0.5);
    const maxFeet = Math.floor((baseSpeed * multiplier) / 5) * 5;

    // Collect feat names for tooltip clarity
    const hasSwiftSneak = FeatsHandler.hasFeat(actor, 'swift-sneak');
    const hasLegendarySneak = FeatsHandler.hasFeat(actor, 'legendary-sneak');

    const fullSpeedFeats = [];
    if (hasSwiftSneak) fullSpeedFeats.push('Swift Sneak');
    if (hasLegendarySneak) fullSpeedFeats.push('Legendary Sneak');

    const tooltipLines = [
      `Base Speed: ${baseSpeed} ft`,
    ];
    if (Number.isFinite(multiplier)) {
      if (multiplier === 1) {
        tooltipLines.push(`Sneak multiplier: ×1.0${fullSpeedFeats.length ? ` (${isNPC ? 'passives' : 'feats'}: ${fullSpeedFeats.join(', ')})` : ''}`);
      } else {
        tooltipLines.push(`Sneak multiplier: ×${multiplier}`);
      }
    }
    tooltipLines.push(`Est. max this action: ${maxFeet} ft`);

    const tooltip = tooltipLines.join('\n');

    return `
      <span class="sneak-max-distance-chip" 
            data-tooltip="${tooltip}">
        <i class="fas fa-ruler-horizontal" aria-hidden="true"></i>
        <span>Max Sneak Distance: <strong>${maxFeet} ft</strong></span>
      </span>`;
  } catch (e) {
    console.error('SF2e Sightlines | Failed to build Sneak distance chip:', e);
    return '';
  }
}

export function buildSneakPanel(actionData = {}, message = null) {
  const panelClass = 'sneak-panel';

  let actionButtonsHtml = '';
  if (game.user.isGM) {
    // Check if sneak has been started by looking for sneakStartStates flag
    const chatMessage = message || actionData?.message || game.messages.get(actionData?.messageId);
    const hasStartedSneak = chatMessage?.flags?.[MODULE_ID]?.sneakStartStates;

    if (hasStartedSneak) {
      // Show "Open Results" if sneak has been started
      const label = 'Open Sneak Results';
      const tooltip = 'Preview and apply Sneak visibility changes';
      const icon = 'fas fa-user-ninja';
      const actionName = 'open-sneak-results';
      const buttonClass = 'sightlines-btn-sneak';

      actionButtonsHtml = `
        <button type="button" 
                class="sightlines-btn ${buttonClass}" 
                data-action="${actionName}"
                data-tooltip="${tooltip}">
          <i class="${icon}"></i> ${label}
        </button>
        <button type="button"
                class="sightlines-btn ${buttonClass} apply-now"
                data-action="apply-now-sneak"
                data-tooltip="${game.i18n.localize('SF2E_SIGHTLINES.UI.APPLY_WITHOUT_DIALOG')}">
          <i class="fas fa-check-double"></i> Apply Changes
        </button>`;
    } else {
      // Show "Start Sneak" if sneak hasn't been started yet
      const buttonClass = 'sightlines-btn-sneak';
      const distanceChip = buildSneakDistanceChipHTML(actionData?.actor);

      actionButtonsHtml = `
        <div class="sightlines-row-with-chip">
          <button type="button" 
                  class="sightlines-btn ${buttonClass}" 
                  data-action="start-sneak"
                  data-tooltip="${game.i18n.localize('SF2E_SIGHTLINES.UI.START_SNEAK_TOOLTIP')}">
            <i class="fas fa-mask"></i> Start Sneak
          </button>
          ${distanceChip}
        </div>`;
    }
  } else {
    // Players: Only allow "Start Sneak"; do not show results/apply buttons
    const chatMessage = message || actionData?.message || game.messages.get(actionData?.messageId);
    const hasStartedSneak = chatMessage?.flags?.[MODULE_ID]?.sneakStartStates;
    const buttonClass = 'sightlines-btn-sneak';
    const disabledAttr = hasStartedSneak ? 'disabled' : '';
    const buttonText = hasStartedSneak ? 'Let the GM know when your Sneak movement is complete' : 'Start Sneak';
    const distanceChip = buildSneakDistanceChipHTML(actionData?.actor);

    // If sneak has started, stack the chip below the button to avoid squeezing text
    const rowClass = hasStartedSneak ? 'sightlines-row-with-chip is-started' : 'sightlines-row-with-chip';

    actionButtonsHtml = `
      <div class="${rowClass}">
        <button type="button" 
                class="sightlines-btn ${buttonClass}"
                data-action="start-sneak"
                ${disabledAttr}>
          <i class="fas fa-mask"></i> ${buttonText}
        </button>
        ${distanceChip}
      </div>`;
  }

  const hasStartedSneak = (message || actionData?.message || game.messages.get(actionData?.messageId))?.flags?.[MODULE_ID]?.sneakStartStates;
  const title = hasStartedSneak ? 'Sneak Results' : 'Sneak Action';
  const icon = hasStartedSneak ? 'fas fa-user-ninja' : 'fas fa-mask';

  return { title, icon, panelClass, actionButtonsHtml };
}
