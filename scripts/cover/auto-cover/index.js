/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/**
 * Auto-cover system index
 * Central file that exports all auto-cover system components
 */

import { AutoCoverHooks } from './AutoCoverHooks.js';
import autoCoverSystem from './AutoCoverSystem.js';
import { CoverDetector } from './CoverDetector.js';
import { CoverStateManager } from './CoverStateManager.js';
import { TemplateManager } from './TemplateManager.js';

// Make sure the global namespace exists
if (!window.sf2eSightlines) {
  window.sf2eSightlines = {};
}

// Make sure the systems namespace exists
if (!window.sf2eSightlines.systems) {
  window.sf2eSightlines.systems = {};
}

// Store the auto-cover system in the global namespace
window.sf2eSightlines.systems.autoCover = autoCoverSystem;

// Initialize the system when imported
const initialize = () => {
  // Register hooks when this module is loaded

  // Now that the system is in the global namespace, register hooks
  AutoCoverHooks.registerHooks();

  // Return the system for API access
  return autoCoverSystem;
};

// Export API
export const autocover = initialize();

// Export classes for reference
export { AutoCoverHooks, CoverDetector, CoverStateManager, TemplateManager };
