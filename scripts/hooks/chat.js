/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/**
 * Chat-related hooks
 */

import { ChatAutomationService } from '../chat/automation-service.js';
import { registerUtilityButtonsVisibilityLabels } from '../integrations/utility-buttons-visibility-labels.js';

export function registerChatHooks() {
  Hooks.once('ready', registerUtilityButtonsVisibilityLabels);
  Hooks.on('renderChatMessageHTML', (message, element) => {
    try {
      ChatAutomationService.onRenderChatMessage(message, element);
      import('../chat/services/take-cover-expiration-service.js')
        .then(({ bindTakeCoverExpirationCard }) => bindTakeCoverExpirationCard(message, element))
        .catch(() => {});
    } catch (e) {
      console.error('[sf2e-sightlines] renderChatMessageHTML handler failed', e);
    }
  });
  Hooks.on('deleteChatMessage', (message) => {
    import('../chat/services/take-cover-expiration-service.js')
      .then(({ onDeleteTakeCoverExpirationCard }) => onDeleteTakeCoverExpirationCard(message))
      .catch((e) => console.error('[sf2e-sightlines] deleteChatMessage handler failed', e));
  });
}
