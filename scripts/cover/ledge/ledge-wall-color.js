/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { isLedgeWall } from './ledge-walls.js';

export const LEDGE_WALL_COLOR = 0x33bbee;

export function ledgeWallColorWrapper(wrapped, ...args) {
  if (isLedgeWall(this?.document)) return LEDGE_WALL_COLOR;
  return wrapped(...args);
}
