/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/**
 * SF2e Sightlines - Rule Elements Index
 * This file handles the registration of custom rule elements
 */

import { api } from '../api.js';
import { getLogger } from '../utils/logger.js';
import { createSF2eSightlinesEffectRuleElement } from './SF2eSightlinesEffect.js';
export { RuleElementCoverService } from './RuleElementCoverService.js';
export { AuraVisibility } from './operations/AuraVisibility.js';

// Map to store recent changes to prevent loops
const recentChanges = new Map();

/**
 * Initialize and register custom rule elements
 */
export function initializeRuleElements() {
  try {
    registerRuleElements();
  } catch (_) { }
  Hooks.once('setup', registerRuleElements);
}

/**
 * Register rule elements with PF2e system
 */
let _reRegistered = false;
function registerRuleElements() {
  const log = getLogger('RuleElements/Registration');
  if (_reRegistered) {
    log.debug('registerRuleElements: already registered, skipping');
    return;
  }
  const BaseRuleElement = game.pf2e?.RuleElement ?? game.pf2e?.RuleElementPF2e;
  if (!BaseRuleElement) {
    console.error('SF2e Sightlines | PF2e system not ready, rule elements not registered');
    log.debug(() => ({ msg: 'PF2e RuleElement missing', hasPF2e: !!game.pf2e, keys: Object.keys(game.pf2e || {}) }));
    return;
  }

  try {
    // Create the new SF2eSightlinesEffect rule element
    log.debug('Creating SF2eSightlinesEffect');
    const EffectRuleElement = createSF2eSightlinesEffectRuleElement(
      BaseRuleElement,
      foundry.data.fields,
    );

    if (EffectRuleElement) {
      game.pf2e.RuleElements.custom.SF2eSightlinesEffect = EffectRuleElement;
      log.debug('Registered SF2eSightlinesEffect');

      if (CONFIG.PF2E?.ruleElementTypes) {
        CONFIG.PF2E.ruleElementTypes.SF2eSightlinesEffect = 'SF2eSightlinesEffect';
      }

      if (game.i18n) {
        const effectKey = 'PF2E.RuleElement.SF2eSightlinesEffect';
        if (!game.i18n.has(effectKey)) {
          game.i18n.translations.PF2E = game.i18n.translations.PF2E || {};
          game.i18n.translations.PF2E.RuleElement = game.i18n.translations.PF2E.RuleElement || {};
          game.i18n.translations.PF2E.RuleElement.SF2eSightlinesEffect = 'SF2e Sightlines Effect';
        }
      }
    }

    _reRegistered = true;
    log.debug('registerRuleElements: completed');
  } catch (error) {
    console.error('SF2e Sightlines | Error registering rule elements:', error);
  }
}

