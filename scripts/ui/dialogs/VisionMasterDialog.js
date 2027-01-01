/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID, TOOLKIT_ID } from '../../constants.js';
import { loadDialogCSS, loadSharedUICSS } from '../../css-loader.js';
import { panToAndSelectToken } from '../shared-ui-utils.js';

export class VisionMasterDialog extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: 'pv-vision-master-dialog',
    tag: 'div',
    window: {
      title: game.i18n.localize('SF2E_SIGHTLINES.VISION_MASTER_DIALOG.TITLE'),
      icon: 'fas fa-eye',
      resizable: true,
    },
    position: { width: 400, height: 500 },
    classes: [
      MODULE_ID,
      TOOLKIT_ID,
      'sf-window',
      'themed',
      'theme-dark',
      'pv-dialog',
      'pv-vision-master-dialog',
    ],
  };

  constructor(currentTokenId, excludeTokenId, currentMode = 'one-way', options = {}) {
    loadDialogCSS();
    loadSharedUICSS();
    super(options);
    this.currentTokenId = currentTokenId || '';
    this.excludeTokenId = excludeTokenId;
    this.currentMode = currentMode || 'one-way';
    this._resolver = null;
  }

  setResolver(fn) {
    this._resolver = fn;
  }

  _getSceneTokens() {
    const tokens = canvas?.tokens?.placeables || [];
    const excludeToken = this.excludeTokenId ? canvas?.tokens?.get(this.excludeTokenId) : null;
    const filtered = tokens.filter((t) => {
      const tid = t?.document?.id ?? t?.id;
      if (!tid || tid === this.excludeTokenId) return false;
      const actorType = t?.actor?.type;
      if (actorType === 'hazard' || actorType === 'loot') return false;
      return true;
    });
    if (excludeToken) {
      const ex = excludeToken.center || { x: excludeToken.x, y: excludeToken.y };
      filtered.sort((a, b) => {
        const ac = a.center || { x: a.x, y: a.y };
        const bc = b.center || { x: b.x, y: b.y };
        const distA = Math.hypot(ac.x - ex.x, ac.y - ex.y);
        const distB = Math.hypot(bc.x - ex.x, bc.y - ex.y);
        return distA - distB;
      });
    }
    return filtered;
  }

  _resolveTokenImage(token) {
    try {
      return (
        token?.document?.texture?.src ||
        token?.texture?.src ||
        token?.actor?.img ||
        token?.actor?.prototypeToken?.texture?.src ||
        'icons/svg/mystery-man.svg'
      );
    } catch {
      return 'icons/svg/mystery-man.svg';
    }
  }

  async _renderHTML(_context, _options) {
    const tokens = this._getSceneTokens();
    const noneLabel = game.i18n.localize('SF2E_SIGHTLINES.VISION_MASTER_DIALOG.NONE');
    const panLabel = game.i18n.localize('SF2E_SIGHTLINES.VISION_MASTER_DIALOG.PAN');
    const cancelLabel = game.i18n.localize('Cancel');
    const noTokensLabel = game.i18n.localize('SF2E_SIGHTLINES.VISION_MASTER_DIALOG.NO_TOKENS');

    const tokensByActor = new Map();
    for (const t of tokens) {
      const actorId = t?.actor?.id || 'no-actor';
      const name = t?.name || t?.document?.name || 'Unknown';
      const key = `${actorId}-${name}`;
      if (!tokensByActor.has(key)) {
        tokensByActor.set(key, []);
      }
      tokensByActor.get(key).push(t);
    }

    const { escapeHTML } = foundry.utils;
    let tokenRows = '';
    if (!tokens.length) tokenRows = `<div class="sf-empty">${noTokensLabel}</div>`;
    for (const t of tokens) {
      const tid = t?.document?.id ?? t?.id;
      const name = t?.name || t?.document?.name || 'Unknown';
      const img = this._resolveTokenImage(t);
      const isSelected = tid === this.currentTokenId;

      const actorId = t?.actor?.id || 'no-actor';
      const key = `${actorId}-${name}`;
      const sameActorTokens = tokensByActor.get(key) || [];
      const showId = sameActorTokens.length > 1;

      tokenRows += `
        <div class="sf-row pv-token-pick pv-vm-token-row ${isSelected ? 'is-selected' : ''}" data-token-id="${tid}">
          <img src="${escapeHTML(img)}" alt="">
          <span class="pv-name">${escapeHTML(name)}${showId ? ` <span class="pv-token-pick-id">(${tid.slice(-6)})</span>` : ''}</span>
          <button type="button" class="sf-btn is-quiet is-icon pv-vm-pan-btn" data-token-id="${tid}" data-tooltip="${panLabel}" aria-label="${panLabel}">
            <i class="fas fa-crosshairs" inert></i>
          </button>
        </div>
      `;
    }

    return `
      <div class="pv-token-picks">
        <div class="sf-row pv-token-pick pv-vm-none-row ${!this.currentTokenId ? 'is-selected' : ''}" data-token-id="">
          <i class="fas fa-ban" inert></i>
          <span class="pv-name">${noneLabel}</span>
        </div>
        ${tokenRows}
      </div>
      <footer class="sf-foot">
        <button type="button" class="sf-btn pv-vm-cancel-btn">${cancelLabel}</button>
      </footer>
    `;
  }

  _replaceHTML(result, content, _options) {
    content.innerHTML = result;
    return content;
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    const root = this.element;

    root.querySelector('.pv-vm-none-row')?.addEventListener('click', () => {
      this._selectToken('');
    });

    root.querySelectorAll('.pv-vm-pan-btn').forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const tokenId = btn.dataset.tokenId;
        const token = canvas?.tokens?.get(tokenId);
        if (token) {
          panToAndSelectToken(token);
        }
      });
    });

    root.querySelectorAll('.pv-vm-token-row').forEach((row) => {
      row.addEventListener('click', () => {
        const tokenId = row.dataset.tokenId;
        this._selectToken(tokenId);
      });
    });

    root.querySelector('.pv-vm-cancel-btn')?.addEventListener('click', () => {
      this.close();
    });
  }

  _selectToken(tokenId) {
    if (this._resolver) {
      // Always return current mode - it will be changed via the dropdown in token config
      this._resolver({ tokenId, mode: this.currentMode });
    }
    this.close();
  }

  static async selectMaster(currentTokenId, excludeTokenId, currentMode = 'one-way') {
    return new Promise((resolve) => {
      const dlg = new this(currentTokenId, excludeTokenId, currentMode);
      dlg.setResolver(resolve);
      dlg.render(true);
    });
  }
}
