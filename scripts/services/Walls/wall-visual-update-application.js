/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

export async function applyWallSightUpdates({
  updates,
  scene,
  perception,
  refreshTokens,
  tokens = [],
} = {}) {
  if (!updates?.length) return false;

  await scene?.updateEmbeddedDocuments?.('Wall', updates, { diff: false });
  perception?.update?.({
    refreshVision: true,
    refreshOcclusion: true,
  });
  refreshTokens?.(tokens);
  return true;
}
