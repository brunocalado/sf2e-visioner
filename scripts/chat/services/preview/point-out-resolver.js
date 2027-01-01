/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/**
 * Utilities to resolve Point Out targets and allies, shared by preview/apply flows.
 */

import { MODULE_ID, SYSTEM_ID } from '../../../constants.js';

export async function enrichPointOutActionDataForGM(actionData) {
  try {
    const msg = game.messages.get(actionData.messageId);
    const modulePointOut = msg?.flags?.[MODULE_ID]?.pointOut;
    if (modulePointOut?.targetTokenId) {
      actionData.context = actionData.context || {};
      actionData.context.target = { token: modulePointOut.targetTokenId };
    } else if (msg?.flags?.[SYSTEM_ID]?.target?.token) {
      actionData.context = actionData.context || {};
      actionData.context.target = { token: msg.flags[SYSTEM_ID].target.token };
    }
  } catch (_) {}
}

export function getBestPointOutTargetForGM(actionData) {
  try {
    const pointerId = actionData.actor?.id;
    const pointerToken = pointerId ? canvas.tokens.get(pointerId) : null;
    if (!pointerToken) return null;
    // Heuristic: choose nearest enemy token
    const tokens = canvas?.tokens?.placeables || [];
    const enemies = tokens.filter(
      (t) =>
        t &&
        t !== pointerToken &&
        t.actor &&
        t.document.disposition !== pointerToken.document.disposition,
    );
    if (enemies.length === 0) return null;
    let best = enemies[0];
    let bestDist = Number.POSITIVE_INFINITY;
    for (const e of enemies) {
      const dx = e.center.x - pointerToken.center.x;
      const dy = e.center.y - pointerToken.center.y;
      const dist = Math.hypot(dx, dy);
      if (dist < bestDist) {
        bestDist = dist;
        best = e;
      }
    }
    return best;
  } catch (_) {
    return null;
  }
}
