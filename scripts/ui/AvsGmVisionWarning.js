/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID, SYSTEM_ID, TOOLKIT_ID } from '../constants.js';
import {
    clearGmVisionBypassCache,
    isGmVisionModeActive,
    shouldBypassAvsForGmVision,
} from '../services/gm-vision-bypass.js';

const ELEMENT_ID = 'sf2e-sightlines-avs-gm-vision-warning';
const STYLE_ID = 'sf2e-sightlines-avs-gm-vision-warning-styles';

export { isGmVisionModeActive };

function suppressionEnabled() {
    return !!game.settings?.get?.(MODULE_ID, 'suppressAvsGmVisionWarning');
}

function warningState() {
    globalThis.sf2eSightlines = globalThis.sf2eSightlines || {};
    globalThis.sf2eSightlines._avsGmVisionWarning = globalThis.sf2eSightlines._avsGmVisionWarning || {
        registered: false,
        dismissed: false,
    };
    return globalThis.sf2eSightlines._avsGmVisionWarning;
}

function normalizeSettingId(setting) {
    if (!setting) return '';
    if (typeof setting === 'string') return setting;
    const fromKey = typeof setting.key === 'string' ? setting.key : '';
    const fromId = typeof setting.id === 'string' ? setting.id : '';
    const fromName = typeof setting.name === 'string' ? setting.name : '';
    const fromNsKey =
        typeof setting.namespace === 'string' && typeof setting.key === 'string'
            ? `${setting.namespace}.${setting.key}`
            : '';
    return fromNsKey || fromKey || fromId || fromName;
}

function isSetting(setting, namespace, key) {
    const id = normalizeSettingId(setting);
    if (id === `${namespace}.${key}`) return true;
    if (typeof setting === 'object' && setting) {
        if (setting.namespace === namespace && setting.key === key) return true;
        if (setting.namespace === namespace && setting.name === key) return true;
    }
    return false;
}

function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
        #${ELEMENT_ID} {
            position: fixed;
            top: 10px;
            left: 50%;
            z-index: 10050;
            display: none;
            max-width: min(720px, calc(100vw - 24px));
            padding: 8px 36px 8px 12px;
            border-left: 3px solid var(--warning);
            font-size: 13px;
            line-height: 1.4;
            transform: translateX(-50%);
        }

        #${ELEMENT_ID}.visible {
            display: block;
        }

        #${ELEMENT_ID} .title {
            font-size: 14px;
            font-weight: 600;
        }

        #${ELEMENT_ID} .title > i {
            margin-right: 6px;
            color: var(--warning);
        }

        #${ELEMENT_ID} .options {
            display: flex;
            justify-content: flex-end;
            margin-top: 6px;
        }

        #${ELEMENT_ID} label.dont-show {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            font-size: 12px;
            cursor: pointer;
            user-select: none;
        }

        #${ELEMENT_ID} .close {
            position: absolute;
            top: 4px;
            right: 4px;
        }
  `;
    document.head.appendChild(style);
}

function ensureElement() {
    const existing = document.getElementById(ELEMENT_ID);
    if (existing) return existing;

    ensureStyles();

    const el = document.createElement('div');
    el.id = ELEMENT_ID;
    el.classList.add(MODULE_ID, TOOLKIT_ID, 'pv-float');
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');

    const close = document.createElement('button');
    close.className = 'close sf-btn is-quiet is-icon is-small';
    close.type = 'button';
    close.textContent = '×';
    const closeLabel = game.i18n.localize('SF2E_SIGHTLINES.AVS_GM_VISION_WARNING.CLOSE');
    close.setAttribute('aria-label', closeLabel);
    close.setAttribute('title', closeLabel);
    close.addEventListener('click', () => {
        warningState().dismissed = true;
        updateAvsGmVisionWarning();
    });

    const title = document.createElement('div');
    title.className = 'title';
    const icon = document.createElement('i');
    icon.className = 'fa-solid fa-triangle-exclamation';
    icon.inert = true;
    title.append(icon, game.i18n.localize('SF2E_SIGHTLINES.AVS_GM_VISION_WARNING.TITLE'));

    const body = document.createElement('div');
    body.className = 'body';
    body.textContent = game.i18n.localize('SF2E_SIGHTLINES.AVS_GM_VISION_WARNING.BODY');

    const options = document.createElement('div');
    options.className = 'options';

    const dontShow = document.createElement('label');
    dontShow.className = 'dont-show';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.name = 'dont-show-again';
    checkbox.className = 'sf-check';
    checkbox.checked = suppressionEnabled();
    checkbox.addEventListener('change', () => {
        const next = checkbox.checked;
        try {
            const maybePromise = game.settings?.set?.(MODULE_ID, 'suppressAvsGmVisionWarning', next);
            if (maybePromise && typeof maybePromise.then === 'function') {
                maybePromise.then(() => updateAvsGmVisionWarning());
            } else {
                updateAvsGmVisionWarning();
            }
        } catch {
            updateAvsGmVisionWarning();
        }
    });

    const labelText = document.createElement('span');
    labelText.textContent = game.i18n.localize('SF2E_SIGHTLINES.AVS_GM_VISION_WARNING.DONT_SHOW_AGAIN');

    dontShow.appendChild(checkbox);
    dontShow.appendChild(labelText);
    options.appendChild(dontShow);

    el.appendChild(close);
    el.appendChild(title);
    el.appendChild(body);
    el.appendChild(options);

    document.body.appendChild(el);
    return el;
}

export function updateAvsGmVisionWarning() {
    if (!game.user?.isGM) return;

    clearGmVisionBypassCache();
    if (shouldBypassAvsForGmVision()) {
        void import('../services/visual-effects.js')
            .then(({ clearSightlinesTokenVisibilityEffects }) =>
                clearSightlinesTokenVisibilityEffects(),
            )
            .catch(() => { });
    }
    const state = warningState();
    const active = isGmVisionModeActive();
    if (!active) state.dismissed = false;

    const el = ensureElement();
    const suppressed = suppressionEnabled();
    const checkbox = el.querySelector('input[name="dont-show-again"]');
    if (checkbox) checkbox.checked = suppressed;

    const visible = active && !state.dismissed && !suppressed;

    if (visible) el.classList.add('visible');
    else el.classList.remove('visible');
}

export function registerAvsGmVisionWarning() {
    if (!game.user?.isGM) return;

    const state = warningState();
    if (state.registered) return;
    state.registered = true;

    updateAvsGmVisionWarning();

    Hooks.on('controlToken', () => updateAvsGmVisionWarning());
    Hooks.on('renderSceneControls', () => updateAvsGmVisionWarning());
    Hooks.on('updateScene', () => updateAvsGmVisionWarning());
    Hooks.on('canvasReady', () => updateAvsGmVisionWarning());
    Hooks.on('updateSetting', (setting) => {
        if (isSetting(setting, SYSTEM_ID, 'gmVision')) return updateAvsGmVisionWarning();
        if (isSetting(setting, MODULE_ID, 'autoVisibilityEnabled')) return updateAvsGmVisionWarning();
        if (isSetting(setting, MODULE_ID, 'suppressAvsGmVisionWarning')) return updateAvsGmVisionWarning();
    });

    try {
        const maybe = foundry?.utils?.debounce?.(() => updateAvsGmVisionWarning(), 50);
        window.addEventListener('resize', typeof maybe === 'function' ? maybe : () => updateAvsGmVisionWarning(), {
            passive: true,
        });
    } catch {
        window.addEventListener('resize', () => updateAvsGmVisionWarning(), { passive: true });
    }
}
