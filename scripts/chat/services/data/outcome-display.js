/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

// How a result reads in an action preview: icon, name and chip pattern, colour last.
const OUTCOME_DISPLAY = {
  'critical-success': { icon: 'fas fa-check-double', chipClass: 'is-good is-filled' },
  success: { icon: 'fas fa-check', chipClass: 'is-good' },
  failure: { icon: 'fas fa-times', chipClass: 'is-bad' },
  'critical-failure': { icon: 'fas fa-skull', chipClass: 'is-bad is-filled' },
  'out-of-range': { icon: 'fas fa-ruler-horizontal', chipClass: 'is-dashed' },
  'unmet-conditions': { icon: 'fas fa-ban', chipClass: 'is-dashed' },
};

// No proficiency, or a result this module has no name for
const NEUTRAL_DISPLAY = { icon: 'fas fa-minus', chipClass: 'is-sunk' };

export function getOutcomeDisplay(outcomeClass) {
  return OUTCOME_DISPLAY[outcomeClass] ?? NEUTRAL_DISPLAY;
}

/** Repaint the chip of a results-table `.outcome` cell after its result changed in place. */
export function updateOutcomeCell(cell, outcomeClass, label) {
  if (!cell) return;
  cell.className = `outcome ${outcomeClass}`;

  const text = cell.querySelector('.outcome-text');
  if (text) text.textContent = label;

  const chip = cell.querySelector('.sf-state');
  if (!chip) return;
  const { icon, chipClass } = getOutcomeDisplay(outcomeClass);
  chip.className = `sf-state ${chipClass}`;
  const iconElement = chip.querySelector('i');
  if (iconElement) iconElement.className = icon;
}
