/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID, TOOLKIT_ID } from '../../constants.js';
import { loadDialogCSS, loadSharedUICSS } from '../../css-loader.js';

export class PointOutWarningDialog extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: 'pv-point-out-warning',
    tag: 'div',
    window: {
      title: game.i18n.localize('SF2E_SIGHTLINES.DIALOG_TITLES.POINT_OUT_ACTION'),
      icon: 'fas fa-hand-point-right',
      resizable: false,
    },
    position: { width: 450, height: 'auto' },
    classes: [
      MODULE_ID,
      TOOLKIT_ID,
      'sf-window',
      'themed',
      'theme-dark',
      'pv-dialog',
      'pv-point-out-warning',
    ],
  };

  constructor(options = {}) {
    loadDialogCSS();
    loadSharedUICSS();
    super(options);
    this._resolver = null;
    this.isGM = options.isGM || false;
  }

  setResolver(fn) {
    this._resolver = fn;
  }

  async _renderHTML() {
    const closeLabel = game.i18n?.localize?.('Close') ?? 'Close';

    const headerText = this.isGM
      ? 'Player used Point Out without target!'
      : 'No target selected for Point Out action!';

    const mainText = this.isGM
      ? "A player attempted to use the <em>Point Out</em> action but didn't select a target token. No automation buttons will appear until they select a proper target."
      : 'The <em>Point Out</em> action requires you to select a target token that your allies cannot currently see.';

    const instructionTitle = this.isGM ? 'How Point Out should work:' : 'To use Point Out:';

    const instructions = this.isGM
      ? `<ol>
          <li>Player should target a token that is "undetected" from their allies</li>
          <li>Player uses the Point Out action from their character sheet</li>
          <li>You will see "Open Point Out Results" button to review and apply changes</li>
          <li>Allies will be able to see the target as "hidden" instead of "undetected"</li>
        </ol>`
      : `<ol>
          <li>Target a token that is "undetected" from your allies</li>
          <li>Use the Point Out action from your character sheet or toolbar</li>
          <li>Your allies will be able to see the target as "hidden" instead of "undetected"</li>
        </ol>`;

    const footerText = this.isGM
      ? 'You can dismiss this notification.'
      : 'Please select a target token and try again.';

    return `
      <div class="pv-dialog-body">
        <div class="sf-callout is-warning">
          <i class="fas fa-exclamation-triangle" inert></i>
          <span>${headerText}</span>
        </div>
        <p>${mainText}</p>
        <div>
          <p><strong>${instructionTitle}</strong></p>
          ${instructions}
        </div>
        <p>${footerText}</p>
      </div>
      <footer class="sf-foot">
        <button type="button" class="sf-btn pv-pow-ok-btn">${closeLabel}</button>
      </footer>
    `;
  }

  _replaceHTML(result, content) {
    content.innerHTML = result;
    return content;
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    // Attach event listeners manually since actions aren't working
    try {
      const okButton = this.element.querySelector('.pv-pow-ok-btn');
      if (okButton) {
        okButton.addEventListener('click', () => {
          if (this._resolver) {
            this._resolver(true);
          }
          this.close();
        });
      }
    } catch (e) {
      console.warn('Failed to attach Point Out warning dialog listeners:', e);
    }
  }

  async close(options = {}) {
    if (this._resolver && !options.skipResolver) {
      this._resolver(false);
    }
    return super.close(options);
  }
}

/**
 * Opens the ApplicationV2-based Point Out warning dialog.
 * @param {boolean} isGM - Whether this is being shown to a GM
 * @returns {Promise<boolean>} Resolves with true if the user pressed the Close button, false if closed from the header
 */
export function showPointOutWarningDialog(isGM = false) {
  return new Promise((resolve) => {
    try {
      const app = new PointOutWarningDialog({ isGM });
      app.setResolver(resolve);
      app.render(true);
    } catch (e) {
      console.warn('SF2e Sightlines | Failed to open Point Out warning dialog:', e);
      resolve(false);
    }
  });
}
