/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/**
 * Expose compatibility globals used by rule elements and integrations.
 *
 * Other startup helpers may attach their own state under window.sf2eSightlines,
 * so always merge into the existing object instead of replacing it.
 */
export function exposeSightlinesGlobals({ autoVisibilitySystem, AuraVisibility } = {}) {
  const root = (globalThis.window ?? globalThis);
  root.sf2eSightlines = root.sf2eSightlines || {};

  if (autoVisibilitySystem) {
    root.sf2eSightlines.services = root.sf2eSightlines.services || {};
    root.sf2eSightlines.services.autoVisibilitySystem = autoVisibilitySystem;
  }

  if (AuraVisibility) {
    root.sf2eSightlines.ruleElements = root.sf2eSightlines.ruleElements || {};
    root.sf2eSightlines.ruleElements.AuraVisibility = AuraVisibility;
  }

  return root.sf2eSightlines;
}

export async function exposeSightlinesGlobalsAsync({
  autoVisibilitySystem,
  AuraVisibility,
  loadAutoVisibilitySystem,
} = {}) {
  let resolvedAutoVisibilitySystem = autoVisibilitySystem;
  if (!resolvedAutoVisibilitySystem && typeof loadAutoVisibilitySystem === 'function') {
    resolvedAutoVisibilitySystem = await loadAutoVisibilitySystem();
  }

  return exposeSightlinesGlobals({
    autoVisibilitySystem: resolvedAutoVisibilitySystem,
    AuraVisibility,
  });
}
