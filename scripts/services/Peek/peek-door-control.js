/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { isDoorPeekAllowed } from './peek-door-dc.js';
import { isWithinDoorPeekRange } from './peek-geometry.js';
import { registerSlowDoorInteraction } from './slow-door.js';
import { requestSlowDoorStep } from '../socket.js';

let _hoveredDoorControl = null;

export function setHoveredDoorControl(control) {
  _hoveredDoorControl = control ?? null;
}

export function clearHoveredDoorControl(control = null) {
  if (!control || _hoveredDoorControl === control) _hoveredDoorControl = null;
}

export async function handleDoorPeekKeyDown(manager, { control = _hoveredDoorControl } = {}) {
  const controlled = canvas?.tokens?.controlled ?? [];
  if (controlled.length === 1) {
    const id = controlled[0]?.document?.id;
    if (id && manager?.getActivePeek?.(id)) {
      manager.endPeek(id, 'toggle');
      return true;
    }
  }
  return handleDoorRightDown(manager, control);
}

export async function handleDoorRightDown(manager, control) {
  const controlled = canvas?.tokens?.controlled ?? [];
  if (controlled.length !== 1) return false;
  const token = controlled[0];
  const wallDoc = control?.wall?.document;
  if (!wallDoc) return false;
  if (!isDoorPeekAllowed(wallDoc)) {
    globalThis.ui?.notifications?.warn?.(game.i18n.localize('SF2E_SIGHTLINES.PEEK.NOT_ALLOWED'));
    return false;
  }
  const gridSize = canvas?.grid?.size ?? 100;
  const maxDistance = gridSize * 1.5;
  if (!isWithinDoorPeekRange(token.center, { c: wallDoc.c }, maxDistance)) {
    globalThis.ui?.notifications?.warn?.(game.i18n.localize('SF2E_SIGHTLINES.PEEK.TOO_FAR'));
    return false;
  }
  await manager.tryStartDoorPeek(token, wallDoc, canvas?.mousePosition);
  return true;
}

export function wrapDoorControlMouseOver(wrapped, event, ...args) {
  const result = wrapped.call(this, event, ...args);
  if (result !== false) setHoveredDoorControl(this);
  return result;
}

export function wrapDoorControlMouseOut(wrapped, event, ...args) {
  const result = wrapped.call(this, event, ...args);
  if (result !== false) clearHoveredDoorControl(this);
  return result;
}

export function registerDoorPeekInteraction() {
  registerSlowDoorInteraction({ getControl: () => _hoveredDoorControl, requestStep: requestSlowDoorStep });
}
