/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID, TOOLKIT_ID } from '../constants.js';
import { loadDialogCSS } from '../css-loader.js';

export class StealthInitiativeCoverWaitingDialog extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    tag: 'div',
    window: {
      title: game.i18n.localize('SF2E_SIGHTLINES.DIALOG_TITLES.STEALTH_INITIATIVE_COVER_WAITING'),
      icon: 'fas fa-spinner fa-spin',
      resizable: false,
    },
    position: { width: 320, height: 'auto' },
    classes: [
      MODULE_ID,
      TOOLKIT_ID,
      'sf-window',
      'themed',
      'theme-dark',
      'pv-dialog',
      'pv-stealth-initiative-cover-waiting',
    ],
  };

  constructor(options = {}) {
    loadDialogCSS();
    super(options);
  }

  async _renderHTML(_context, _options) {
    const message = game.i18n.localize('SF2E_SIGHTLINES.UI.STEALTH_INITIATIVE_COVER_WAITING');
    return `
      <div class="pv-dialog-body">
        <div class="sf-callout">
          <i class="fas fa-spinner fa-spin" inert></i>
          <span>${message}</span>
        </div>
      </div>
    `;
  }

  _replaceHTML(result, content, _options) {
    content.innerHTML = result;
    return content;
  }
}
