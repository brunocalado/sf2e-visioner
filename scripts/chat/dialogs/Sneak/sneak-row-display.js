/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { updateOutcomeCell } from '../../services/data/outcome-display.js';

function cssEscape(value) {
  const raw = String(value ?? '');
  return globalThis.CSS?.escape
    ? globalThis.CSS.escape(raw)
    : raw.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function tokenRowSelector(tokenId) {
  return `tr[data-token-id="${cssEscape(tokenId)}"]`;
}

function findTokenRow(app, tokenId) {
  return app.element?.querySelector?.(tokenRowSelector(tokenId));
}

function removeNoActionSpan(actionsCell) {
  actionsCell?.querySelector('.no-action')?.remove();
}

function createRowActionButton({ action, className, iconClass, tokenId, tooltip }) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `row-action-btn ${className} sf-btn is-quiet is-icon`;
  button.setAttribute('data-action', action);
  button.setAttribute('data-token-id', tokenId);
  button.setAttribute('data-tooltip', tooltip);
  button.setAttribute('aria-label', tooltip);
  button.innerHTML = `<i class="${iconClass}" inert></i>`;
  return button;
}

function ensureNoActionSpan(actionsCell) {
  if (!actionsCell || actionsCell.querySelector('.no-action')) return;

  const noActionSpan = document.createElement('span');
  noActionSpan.className = 'no-action';
  noActionSpan.textContent = game.i18n.localize('SF2E_SIGHTLINES.UI.NO_CHANGE_LABEL');
  actionsCell.appendChild(noActionSpan);
}

function setButtonVisibility(button, visible) {
  if (!button) return;

  button.disabled = !visible;
  button.style.display = visible ? 'inline-flex' : 'none';
}

export function updateSneakVisibilityStateIndicators(row, visibilityState) {
  const selectedState = String(visibilityState ?? '');
  row?.querySelectorAll?.('.state-icon')?.forEach((state) => {
    state.classList.toggle('selected', state.dataset.state === selectedState);
  });
}

export async function updateSneakOutcomeDisplayForToken(app, tokenId, outcome) {
  const row = findTokenRow(app, tokenId);
  if (!row) return;

  updateOutcomeCell(
    row.querySelector('.outcome'),
    app.getOutcomeClass(outcome.outcome),
    app.getOutcomeLabel(outcome.outcome),
  );

  updateSneakVisibilityStateIndicators(row, outcome.newVisibility);

  const effectiveNewState = outcome.overrideState || outcome.newVisibility;
  const hasChangeFromOldVisibility = effectiveNewState !== outcome.oldVisibility;
  outcome.hasActionableChange = hasChangeFromOldVisibility;
  outcome.hasRevertableChange =
    outcome._applied === true || hasChangeFromOldVisibility ||
    (outcome.oldVisibility !== outcome.currentVisibility &&
      outcome.oldVisibility !== outcome.newVisibility);

  app.updateActionButtonsForToken(tokenId, outcome.hasActionableChange);

  const actionsCell = row.querySelector('.actions');
  let applyButton = row.querySelector('.apply-change');
  let revertButton = row.querySelector('.revert-change');

  if (!applyButton && outcome.hasActionableChange && actionsCell) {
    removeNoActionSpan(actionsCell);
    applyButton = createRowActionButton({
      action: 'applyChange',
      className: 'apply-change',
      iconClass: 'fas fa-check',
      tokenId,
      tooltip: 'Apply this visibility change',
    });
    actionsCell.appendChild(applyButton);
  }

  if (!revertButton && outcome.hasRevertableChange && actionsCell) {
    removeNoActionSpan(actionsCell);
    revertButton = createRowActionButton({
      action: 'revertChange',
      className: 'revert-change',
      iconClass: 'fas fa-undo',
      tokenId,
      tooltip: 'Revert to original visibility',
    });
    actionsCell.appendChild(revertButton);
  }

  setButtonVisibility(applyButton, outcome.hasActionableChange);
  setButtonVisibility(revertButton, outcome.hasRevertableChange);

  if (!outcome.hasActionableChange) ensureNoActionSpan(actionsCell);
}
