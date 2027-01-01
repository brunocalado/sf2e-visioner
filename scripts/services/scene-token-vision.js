/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/**
 * Scene Token Vision off means Foundry uses global scene visibility instead of token vision
 * sources. Sightlines visibility/detection behavior must fully defer to Foundry Core in this mode.
 *
 * @param {object|null|undefined} scene
 * @returns {boolean}
 */
export function isSceneTokenVisionDisabled(scene = globalThis.canvas?.scene) {
  return scene?.tokenVision === false;
}
