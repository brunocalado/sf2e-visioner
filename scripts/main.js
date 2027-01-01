/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

// Import settings
import { CANVAS_LABEL_FONT, MODULE_ID, UPSTREAM_MODULE_ID } from './constants.js';
import { registerKeybindings, registerSettings } from './settings.js';

// Import the module's subclasses of Foundry's classes
import { installNativeClasses } from './services/native-classes.js';

// Import hooks
import { registerHooks } from './hooks.js';

// Import dialog scroll fix
// Import rule elements
import { initializeRuleElements, AuraVisibility } from './rule-elements/index.js';
// Import cover visualization
import { initCoverVisualization } from './cover/CoverVisualization.js';
// Import region behavior registration (executes immediately)
import './regions/register.js';
// Import Levels integration
import { LevelsIntegration } from './services/LevelsIntegration.js';
import { exposeSightlinesGlobalsAsync } from './services/sightlines-globals.js';
import { createPeekManager } from './services/Peek/peek-bootstrap.js';
import { registerSocket } from './services/socket.js';
import {
  messageHandlers,
  queryHandlers,
  startPeekStalePruner,
} from './services/socket-handlers.js';
import { showPerceptiveConflictBanner } from './integrations/module-compatibility-warnings.js';
import { peekGmOverlay } from './services/Peek/peek-gm-overlay.js';
import { registerSenseSuppressionVisionRefresh } from './regions/sense-suppression-vision-integration.js';
import { registerConcealingAreas } from './regions/concealing-areas.js';

let initializedAutoVisibilitySystem = null;

async function refreshSightlinesGlobals() {
  await exposeSightlinesGlobalsAsync({
    autoVisibilitySystem: initializedAutoVisibilitySystem,
    AuraVisibility,
    loadAutoVisibilitySystem: async () => {
      const { autoVisibilitySystem } = await import('./visibility/auto-visibility/index.js');
      initializedAutoVisibilitySystem = autoVisibilitySystem;
      return autoVisibilitySystem;
    },
  });
}

// Foundry reads the classes in CONFIG as soon as init is over, so this can't wait for the async
// listener below.
Hooks.once('init', installNativeClasses);

// Initialize the module
Hooks.once('init', async () => {
  try {
    // Register Handlebars helper for default value
    Handlebars.registerHelper('default', function (value, defaultValue) {
      return value !== undefined && value !== null ? value : defaultValue;
    });

    // Register Handlebars helper for capitalizing strings
    Handlebars.registerHelper('capitalize', function (str) {
      if (!str) return '';
      return str.charAt(0).toUpperCase() + str.slice(1);
    });

    // Register Handlebars helper for equality comparison
    Handlebars.registerHelper('eq', function (a, b) {
      return a === b;
    });

    // Preload partials for token manager
    await foundry.applications.handlebars.loadTemplates({
      [`${MODULE_ID}.observer-info`]: `modules/${MODULE_ID}/templates/observer-info.hbs`,
      [`${MODULE_ID}.visibility-tab`]: `modules/${MODULE_ID}/templates/visibility-tab.hbs`,
      [`${MODULE_ID}.cover-tab`]: `modules/${MODULE_ID}/templates/cover-tab.hbs`,
      [`${MODULE_ID}.action-buttons`]: `modules/${MODULE_ID}/templates/action-buttons.hbs`,
      [`${MODULE_ID}.visibility-table`]: `modules/${MODULE_ID}/templates/visibility-table.hbs`,
      [`${MODULE_ID}.cover-table`]: `modules/${MODULE_ID}/templates/cover-table.hbs`,
      [`${MODULE_ID}.bulk-override`]: `modules/${MODULE_ID}/templates/partials/bulk-override.hbs`,
      [`${MODULE_ID}.active-timers`]: `modules/${MODULE_ID}/templates/partials/active-timers.hbs`,
    });

    // Register settings and keybindings
    registerSettings();
    registerKeybindings();

    // Register hooks
    await registerHooks();

    // Keep PF2e's prepared canvas vision source aligned with suppression regions.
    registerSenseSuppressionVisionRefresh();
    registerConcealingAreas();

    // Set up API
    const { api } = await import('./api.js');
    game.modules.get(MODULE_ID).api = api;

    const mod = game.modules.get(MODULE_ID);
    if (mod) {
      mod.api.peekManager = createPeekManager();
      mod.api.peekManager.init();
    }

    // Initialize rule elements
    initializeRuleElements();

    // Initialize Auto-Visibility System (OPTIMIZED - Zero Delays)
    const { autoVisibilitySystem } = await import('./visibility/auto-visibility/index.js');
    await autoVisibilitySystem.initialize();

    // Expose AVS and other services globally for rule element system
    initializedAutoVisibilitySystem = autoVisibilitySystem;
    await refreshSightlinesGlobals();

    // Initialize Levels integration
    const levelsIntegration = LevelsIntegration.getInstance();
    levelsIntegration.initialize();
  } catch (error) {
    console.error('SF2e Sightlines: Initialization failed:', error.message);
    console.error('SF2e Sightlines: Full error details:', error);
    console.error('SF2e Sightlines: Stack trace:', error.stack);

    // Try to show a user notification if possible
    if (typeof ui !== 'undefined' && ui.notifications) {
      ui.notifications.error(
        game.i18n.format('SF2E_SIGHTLINES.NOTIFICATIONS.INIT_FAILED', { error: error.message }),
      );
    }
  }
});

Hooks.once('canvasReady', () => {
  refreshSightlinesGlobals();
});

Hooks.once('ready', () => {
  registerSocket(messageHandlers, queryHandlers);
  startPeekStalePruner();
  // PIXI draws text once, with whatever font is loaded, and does not redraw it when one arrives
  document.fonts?.load?.(`600 12px ${CANVAS_LABEL_FONT}`);
  Hooks.on('canvasTearDown', () => peekGmOverlay.clearAll());
});

// Clean up effects and start cover visualization on ready
Hooks.once('ready', async () => {
  try {
    refreshSightlinesGlobals();
    showPerceptiveConflictBanner();

    if (game.user.isActiveGM && game.modules.get(UPSTREAM_MODULE_ID)?.active) {
      ui.notifications.warn(game.i18n.localize('SF2E_SIGHTLINES.NOTIFICATIONS.UPSTREAM_ACTIVE'), {
        permanent: true,
      });
    }

    // Clean up any lingering cover effects from previous sessions
    // Run this on a single authoritative client (GM only) to avoid race conditions
    if (game.user.isGM) {
      try {
        // Register auto-cover detection (GM only to avoid duplicates)
        const { cleanupAllCoverEffects } = await import('./cover/ephemeral.js');
        await cleanupAllCoverEffects();

        // Clean up old party token states (older than 24 hours)
        const { cleanupOldPartyTokenStates } = await import('./services/party-token-state.js');
        await cleanupOldPartyTokenStates();
      } catch (error) {
        console.error('SF2e Sightlines: Failed to clean up cover effects:', error);
      }
    }

    // Initialize cover visualization system for all users
    try {
      initCoverVisualization();
    } catch (error) {
      console.error('SF2e Sightlines: Failed to initialize cover visualization:', error);
    }
  } catch (error) {
    console.error('SF2e Sightlines: Ready setup failed:', error);
  }
});
