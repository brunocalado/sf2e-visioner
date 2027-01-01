/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

function findOutcome(app, tokenId) {
  return app.outcomes?.find?.((outcome) => outcome.token?.id === tokenId);
}

function getPosition(outcome, positionType) {
  return positionType === 'start'
    ? outcome.positionDisplay?.startPosition
    : outcome.positionDisplay?.endPosition;
}

function updatePositionButtonState(target, positionType, qualifies) {
  const icon = target.querySelector('i');
  const tooltip = qualifies
    ? `${positionType} position qualifies for sneak`
    : `${positionType} position does not qualify for sneak`;
  target.className = `position-requirement-btn sf-btn is-icon ${qualifies ? 'position-check active' : 'position-x'}`;
  if (icon) icon.className = qualifies ? 'fas fa-check' : 'fas fa-times';
  target.setAttribute('data-tooltip', tooltip);
  target.setAttribute('aria-label', tooltip);
}

export async function toggleSneakPosition(app, target, positionType) {
  if (!app) return;

  const tokenId = target.dataset.tokenId;
  if (!tokenId) return;

  const outcome = findOutcome(app, tokenId);
  if (!outcome?.hasPositionData) return;

  const position = getPosition(outcome, positionType);
  if (!position) return;

  position.qualifies = !position.qualifies;

  delete outcome._featPositionOverride;

  updatePositionButtonState(target, positionType, position.qualifies);

  await app._recalculateNewVisibilityForOutcome(outcome);
}
