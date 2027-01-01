/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

// A result that leaves an observed creature observed has nothing to hold: an override would only stop
// the automatic calculation for the pair. A choice made on the row is the GM's and always counts.
export function isSeekSameStateWorthHolding({ newState, chosenOnRow }) {
  return chosenOnRow === true || newState !== 'observed';
}
