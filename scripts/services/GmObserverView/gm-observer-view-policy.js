/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/**
 * Decide whether Sightlines should leave Core rendering alone, reveal normal art, or reveal
 * state-styled art. Mechanical visibility is deliberately an input: this policy never changes
 * detection truth.
 */
export function resolveGmObserverTokenPresentation({
  active = false,
  controlled = false,
  preview = false,
  filteredOut = false,
  culled = false,
  hasObservers = false,
  coreVisible = false,
  sightlinesState = null,
} = {}) {
  if (!active || controlled || preview || filteredOut || culled) return 'unchanged';
  if (!hasObservers) return 'normal';
  // Observer View intentionally detaches Core vision sources to prevent the normal
  // vision mask from flashing. Once AVS has explicitly resolved the pair as observed,
  // that result must win over Core's expected `false` from the detached source.
  if (sightlinesState === 'observed') return 'normal';
  if (sightlinesState === 'concealed') return 'concealed';
  if (sightlinesState === 'hidden') return 'hidden';
  if (sightlinesState === 'unnoticed') return 'unnoticed';
  if (!coreVisible || sightlinesState === 'undetected') return 'undetected';
  return 'unchanged';
}
