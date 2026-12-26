/*!
 * SF2e Visioner
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/**
 * Expose compatibility globals used by rule elements and integrations.
 *
 * Other startup helpers may attach their own state under window.sf2eVisioner,
 * so always merge into the existing object instead of replacing it.
 */
export function exposeVisionerGlobals({ autoVisibilitySystem, AuraVisibility } = {}) {
  const root = (globalThis.window ?? globalThis);
  root.sf2eVisioner = root.sf2eVisioner || {};

  if (autoVisibilitySystem) {
    root.sf2eVisioner.services = root.sf2eVisioner.services || {};
    root.sf2eVisioner.services.autoVisibilitySystem = autoVisibilitySystem;
  }

  if (AuraVisibility) {
    root.sf2eVisioner.ruleElements = root.sf2eVisioner.ruleElements || {};
    root.sf2eVisioner.ruleElements.AuraVisibility = AuraVisibility;
  }

  return root.sf2eVisioner;
}

export async function exposeVisionerGlobalsAsync({
  autoVisibilitySystem,
  AuraVisibility,
  loadAutoVisibilitySystem,
} = {}) {
  let resolvedAutoVisibilitySystem = autoVisibilitySystem;
  if (!resolvedAutoVisibilitySystem && typeof loadAutoVisibilitySystem === 'function') {
    resolvedAutoVisibilitySystem = await loadAutoVisibilitySystem();
  }

  return exposeVisionerGlobals({
    autoVisibilitySystem: resolvedAutoVisibilitySystem,
    AuraVisibility,
  });
}
