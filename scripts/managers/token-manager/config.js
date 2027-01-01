/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/**
 * Configuration for SightlinesTokenManager UI
 */

import { MODULE_ID, TOOLKIT_ID } from '../../constants.js';

export const TOKEN_MANAGER_DEFAULT_OPTIONS = {
  tag: 'form',
  classes: [MODULE_ID, TOOLKIT_ID, 'sf-window', 'themed', 'theme-dark', 'token-visibility-manager'],
  form: {
    handler: null, // to be assigned by the class
    submitOnChange: false,
    closeOnSubmit: false,
  },
  window: {
    title: 'SF2E_SIGHTLINES.TOKEN_MANAGER.TITLE',
    icon: 'fas fa-user-pen',
    resizable: true,
  },
  position: {
    width: 650,
    height: 650,
  },
  actions: {
    applyCurrent: null,
    applyBoth: null,
    reset: null,
    toggleMode: null,
    toggleEncounterFilter: null,
    toggleIgnoreAllies: null,
    toggleIgnoreWalls: null,
    toggleTab: null,
    toggleStateSelector: null,
    // PC-specific bulk actions for visibility
    bulkPCHidden: null,
    bulkPCUndetected: null,
    bulkPCConcealed: null,
    bulkPCObserved: null,
    // NPC-specific bulk actions for visibility
    bulkNPCHidden: null,
    bulkNPCUndetected: null,
    bulkNPCConcealed: null,
    bulkNPCObserved: null,
    // Hazard-specific bulk actions for visibility (hazard table only)
    bulkHazardsObserved: null,
    bulkHazardsUndetected: null,
    // Loot-specific bulk actions for visibility (loot table only)
    bulkLootObserved: null,
    bulkLootUndetected: null,
    // PC-specific bulk actions for cover
    bulkPCNoCover: null,
    bulkPCLesserCover: null,
    bulkPCStandardCover: null,
    bulkPCGreaterCover: null,
    // NPC-specific bulk actions for cover
    bulkNPCNoCover: null,
    bulkNPCLesserCover: null,
    bulkNPCStandardCover: null,
    bulkNPCGreaterCover: null,
  },
};

export const TOKEN_MANAGER_PARTS = {
  form: {
    template: `modules/${MODULE_ID}/templates/token-manager-new.hbs`,
  },
};
