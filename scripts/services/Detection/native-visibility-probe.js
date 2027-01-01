/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

const probes = [];

// AVS must ask what Core can detect before applying Sightlines' stored state.
// Keep the bypass synchronous and limited to this observer/target pair.
export function withNativeVisibilityProbe(observer, target, callback) {
  probes.push({ observer, target });
  try { return callback(); } finally { probes.pop(); }
}

export function isNativeVisibilityProbe(observer, target) {
  return probes.some((probe) => probe.observer === observer && probe.target === target);
}
