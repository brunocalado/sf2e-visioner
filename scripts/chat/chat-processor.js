/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/**
 * Enhanced chat message processor for Seek action automation
 * Uses modern FoundryVTT patterns and intelligent detection
 * @param {ChatMessage} message - The chat message document
 * @param {HTMLElement} html - The rendered HTML element
 */
export function onRenderChatMessage(message, html) {
  import('./services/entry-service.js').then(({ handleRenderChatMessage }) =>
    handleRenderChatMessage(message, html),
  );
}

export { removeSeekTemplate, setupSeekTemplate } from './services/index.js';
