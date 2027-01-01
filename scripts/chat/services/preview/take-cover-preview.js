/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID } from '../../../constants.js';
import {
  notifyTakeCoverAlreadyActive,
  tokenHasActiveTakeCoverState,
} from '../take-cover-expiration-service.js';

export function isSightlinesAutomationEnabled() {
  return !!game?.settings?.get?.(MODULE_ID, 'autoVisibilityEnabled');
}

export function normalizeCanvasToken(token) {
  if (!token) return null;

  const tokenId = token?.document?.id || token?.id || null;
  const canvasToken = tokenId ? canvas?.tokens?.get?.(tokenId) : null;
  if (canvasToken?.actor) return canvasToken;
  if (token?.document?.object?.actor) return token.document.object;
  if (token?.object?.actor) return token.object;
  return token?.actor ? token : null;
}

export async function openSightlinesTakeCoverPreview(actorToken, options = {}) {
  actorToken = normalizeCanvasToken(actorToken) || actorToken;

  if (!game.user?.isGM) {
    const { requestGMOpenTakeCover } = await import('../../../services/socket.js');
    return requestGMOpenTakeCover(actorToken?.id, options.messageId ?? null);
  }

  if (tokenHasActiveTakeCoverState(actorToken)) {
    notifyTakeCoverAlreadyActive(actorToken);
    return false;
  }

  const { TakeCoverActionHandler } = await import('../actions/TakeCoverAction.js');
  const { TakeCoverPreviewDialog } = await import('../../dialogs/TakeCoverPreviewDialog.js');
  const handler = new TakeCoverActionHandler();
  const actionData = {
    actionType: 'take-cover',
    actor: actorToken,
    actorToken,
    source: options.source || 'pf2e-hud',
    messageId: options.messageId ?? null,
    requestedByUserId: options.requestedByUserId ?? null,
    ignoreAllies: game?.settings?.get?.(MODULE_ID, 'ignoreAllies') ?? false,
  };
  const subjects = await handler.discoverSubjects({ ...actionData, ignoreAllies: false });
  const outcomes = await Promise.all(subjects.map((subject) => handler.analyzeOutcome(actionData, subject)));
  const changes = outcomes.filter((outcome) => outcome?.changed);
  if (handler.shouldApplyWithoutDialog(outcomes, actionData)) {
    await handler.applyOutcomesDirectly(actionData, outcomes);
    return;
  }
  new TakeCoverPreviewDialog(actorToken, outcomes, changes, actionData).render(true);
}

/**
 * Take Cover for a HUD that calls the API itself (a button, a key, a search result), so it can also
 * charge the action. 'unavailable' tells the caller to use the system's own Take Cover instead.
 * @returns {Promise<'handled'|'active'|'unavailable'>}
 */
export async function takeCoverWithSightlines(token) {
  const actorToken = normalizeCanvasToken(token);
  if (!actorToken || !isSightlinesAutomationEnabled()) return 'unavailable';
  if (!game.user?.isGM && !game.users?.activeGM) return 'unavailable';
  if (tokenHasActiveTakeCoverState(actorToken)) {
    notifyTakeCoverAlreadyActive(actorToken);
    return 'active';
  }
  const opened = await openSightlinesTakeCoverPreview(actorToken, { source: 'api' });
  return opened === false ? 'unavailable' : 'handled';
}
