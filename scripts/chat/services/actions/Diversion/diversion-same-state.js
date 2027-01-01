/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

// An observer who was not fooled keeps what automatic visibility says: an override would freeze the
// pair. One who already had the creature hidden is held there until the diversion ends.
export function isDiversionSameStateWorthHolding({ newState, chosenOnRow }) {
  return chosenOnRow === true || newState === 'hidden';
}
