/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { COVER_STATES, MODULE_ID, TOOLKIT_ID } from '../constants.js';
import { loadDialogCSS } from '../css-loader.js';
import {
  getCoverBonusByState,
  getCoverLabel,
  getCoverStealthBonusByState,
} from '../helpers/cover-helpers.js';

export class CoverQuickOverrideDialog extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: 'pv-cover-quick-override',
    tag: 'div',
    window: {
      title: game.i18n.localize('SF2E_SIGHTLINES.DIALOG_TITLES.COVER_OVERRIDE'),
      icon: 'fas fa-shield-alt',
      resizable: false,
    },
    position: { width: 380, height: 'auto' },
    classes: [
      MODULE_ID,
      TOOLKIT_ID,
      'sf-window',
      'themed',
      'theme-dark',
      'pv-dialog',
      'pv-cover-quick-override',
    ],
    actions: {
      roll: CoverQuickOverrideDialog._onRoll,
      cancel: CoverQuickOverrideDialog._onCancel,
    },
  };

  constructor(initialState = 'none', manualCover, options = {}) {
    options.id = `pv-cover-quick-override-${foundry?.utils?.randomID?.() ?? `${Date.now()}-${Math.random()}`}`;
    if (options.title) {
      options.window = { ...(options.window || {}), title: options.title };
    }
    loadDialogCSS();
    super(options);
    this.selected = initialState;
    this._resolver = null;
    this.isStealthContext = options.isStealthContext || false;
    this.manualCover = manualCover;
    this.confirmLabel = options.confirmLabel || null;
  }

  setResolver(fn) {
    this._resolver = fn;
  }

  _getStates() {
    return ['none', 'lesser', 'standard', 'greater'];
  }

  async _renderHTML(_context, _options) {
    const states = this._getStates();
    const makeButton = (s) => {
      const cfg = COVER_STATES?.[s] || {};
      const icon = cfg.icon || 'fas fa-shield-alt';
      const label = getCoverLabel(s);
      const bonus = this.isStealthContext
        ? getCoverStealthBonusByState(s) || 0
        : getCoverBonusByState(s) || 0;
      const tooltip = `${label}${bonus > 0 ? ` (+${bonus})` : ''}`;
      const active = s === this.selected;
      return `<button type="button" class="sf-btn is-quiet is-icon pv-state-option ${cfg.cssClass || ''} pv-qo-btn${active ? ' active' : ''}" data-state="${s}" data-tooltip="${tooltip}" aria-label="${tooltip}">
          <i class="${icon}" inert></i>
      </button>`;
    };
    const rollLabel =
      this.confirmLabel ??
      game.i18n?.localize?.('SF2E_SIGHTLINES.UI.ROLL') ??
      game.i18n?.localize?.('PF2E.Roll') ??
      'Roll';
    const cancelLabel = game.i18n?.localize?.('Cancel') ?? 'Cancel';
    const picker =
      this.manualCover === 'none'
        ? `<div class="pv-state-picker">${states.map(makeButton).join('')}</div>`
        : `<div class="sf-callout pv-cover-manual">
            <i class="fas fa-circle-info" inert></i>
            <span>Manual cover detected, override unavailable</span>
          </div>`;
    return `
      <div class="pv-dialog-body">${picker}</div>
      <footer class="sf-foot">
        <button type="button" class="sf-btn" data-action="cancel">${cancelLabel}</button>
        <button type="button" class="sf-btn is-primary" data-action="roll">${rollLabel}</button>
      </footer>
    `;
  }

  _replaceHTML(result, content, _options) {
    content.innerHTML = result;
    return content;
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    // Attach selection handlers
    try {
      const root = this.element;
      root.querySelectorAll('.pv-qo-btn').forEach((btn) => {
        btn.addEventListener('click', (ev) => {
          const el = ev.currentTarget;
          const s = el?.dataset?.state;
          if (!s) return;
          this.selected = s;
          root.querySelectorAll('.pv-qo-btn').forEach((b) => b.classList.remove('active'));
          el.classList.add('active');
        });
      });
    } catch (_) {
      /* ignore */
    }
  }

  static _onRoll(event, button) {
    const app = this;
    if (!app) return;
    try {
      app._resolver?.(app.selected);
    } catch (_) {}
    app.close();
  }

  static _onCancel(event, button) {
    const app = this;
    if (!app) return;
    try {
      app._resolver?.(null);
    } catch (_) {}
    app.close();
  }

  close(options) {
    try {
      this._resolver?.(null);
    } catch (_) {}
    return super.close(options);
  }
}

/**
 * Opens the ApplicationV2-based dialog and resolves with selection or null.
 */
export function openCoverQuickOverrideDialog(initialState = 'none', isStealthContext = false) {
  return new Promise((resolve) => {
    try {
      const app = new CoverQuickOverrideDialog(initialState, { isStealthContext });
      app.setResolver(resolve);
      app.render(true);
    } catch (e) {
      resolve(null);
    }
  });
}
