/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID, SYSTEM_ID } from '../../constants.js';
import { isPrimaryGM } from '../../services/gm-election.js';
import { notify } from './infra/notifications.js';

const EXPIRATION_FLAG = 'takeCoverExpiration';
const ACCEPT_ACTION = 'sf2e-sightlines-take-cover-expiration-accept';
// Only while the card is being created: from then on the message itself says that it is pending
const pendingExpirationPrompts = new Set();

function optionList(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (value instanceof Set) return Array.from(value);
  return [];
}

function traitList(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (value instanceof Set) return Array.from(value);
  if (Array.isArray(value.value)) return value.value;
  return [];
}

function hasAttackTrait(message, context) {
  const origin = message?.flags?.[SYSTEM_ID]?.origin;
  const options = optionList(context?.options).concat(optionList(origin?.rollOptions));
  if (
    options.some(
      (option) =>
        option === 'attack' ||
        option === 'trait:attack' ||
        option === 'item:trait:attack' ||
        option.endsWith(':trait:attack'),
    )
  ) {
    return true;
  }

  const traits = [
    ...traitList(context?.traits),
    ...traitList(context?.item?.traits),
    ...traitList(origin?.traits),
    ...traitList(origin?.item?.traits),
  ];
  return traits.includes('attack');
}

// These can carry the attack's own options, but the attack is over, or somebody else's
const NOT_AN_ATTACK = ['damage-roll', 'damage-taken', 'saving-throw', 'self-effect'];

function isAttackActionMessage(message) {
  const context = message?.flags?.[SYSTEM_ID]?.context;
  if (!context) return false;
  if (NOT_AN_ATTACK.includes(context.type)) return false;
  if (message?.flags?.[SYSTEM_ID]?.appliedDamage) return false;

  const options = optionList(context.options);
  const isAttackRoll =
    context.type === 'attack-roll' ||
    context.type === 'spell-attack-roll' ||
    context.type === 'strike-attack-roll' ||
    // Attack actions that roll no attack
    context.type === 'area-fire' ||
    context.type === 'auto-fire' ||
    options.some((option) => option.includes('attack-roll'));

  if (isAttackRoll && !context.domains?.some?.((domain) => domain.includes('skill-check'))) {
    return true;
  }

  return hasAttackTrait(message, context);
}

function resolveMessageToken(message) {
  if (message?.token?.object) return message.token.object;

  if (message?.speaker?.token && canvas?.tokens?.get) {
    const token = canvas.tokens.get(message.speaker.token);
    if (token) return token;
  }

  if (message?.speaker?.actor) {
    try {
      const speakerActor = game.actors?.get?.(message.speaker.actor);
      return speakerActor?.getActiveTokens?.(true, true)?.[0] || null;
    } catch (_) {
      return null;
    }
  }

  return null;
}

function getTokenId(token) {
  return token?.document?.id || token?.id || null;
}

function getSceneId() {
  return canvas?.scene?.id || game?.scenes?.current?.id || 'current-scene';
}

function getPromptKey(token) {
  return `${getSceneId()}:${getTokenId(token)}`;
}

export function isTakeCoverTrackingFlag(flagData) {
  return (
    flagData?.coverOnly === true ||
    flagData?.coverOverrideSource === 'take_cover_action' ||
    (flagData?.source === 'take_cover_action' && flagData?.expectedCover)
  );
}

export function tokenHasActiveTakeCoverState(tokenLike) {
  try {
    const token = tokenLike?.object || tokenLike;
    const flags = token?.document?.flags?.[MODULE_ID] || token?.flags?.[MODULE_ID] || {};
    if (
      Object.values(flags).some((flagData) => isTakeCoverTrackingFlag(flagData))
    ) {
      return true;
    }

    return (
      token?.actor?.itemTypes?.effect?.some?.(
        (effect) => effect.flags?.[MODULE_ID]?.takeCoverProneRangedOnly === true,
      ) === true
    );
  } catch {
    return false;
  }
}

export function notifyTakeCoverAlreadyActive(tokenLike) {
  const token = tokenLike?.object || tokenLike;
  const tokenName = token?.name || token?.document?.name || token?.actor?.name || 'Token';
  notify.warn(`${tokenName} already has Take Cover. Remove it before taking cover again.`);
}

/** Whether a card about this token waits for an answer. The marks on the token do not tell: a deleted card leaves them. */
function hasPendingPrompt(promptKey) {
  if (pendingExpirationPrompts.has(promptKey)) return true;
  try {
    const messages = game.messages?.contents || Array.from(game.messages || []);
    return messages.some?.((message) => {
      const data =
        message?.flags?.[MODULE_ID]?.[EXPIRATION_FLAG] ||
        message?.getFlag?.(MODULE_ID, EXPIRATION_FLAG);
      return data?.status === 'pending' && `${data.sceneId}:${data.tokenId}` === promptKey;
    });
  } catch {
    return false;
  }
}

function reasonLabel(reason) {
  switch (reason) {
    case 'movement':
      return 'moved from their current space';
    case 'attack':
      return 'used an attack action';
    case 'unconscious':
      return 'became unconscious, dying, or dead';
    default:
      return 'met an ending condition';
  }
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildPendingContent({ tokenName, reason }) {
  const safeName = escapeHtml(tokenName);
  const safeReason = escapeHtml(reasonLabel(reason));
  return `
    <div class="sf2e-sightlines-take-cover-expiration-card">
      <h3><i class="fas fa-shield-alt"></i> Take Cover Should End</h3>
      <p><strong>${safeName}</strong> ${safeReason}. Remove Take Cover and return cover to normal automation?</p>
      <button type="button" class="sightlines-btn sightlines-btn-take-cover" data-action="${ACCEPT_ACTION}">
        <i class="fas fa-check"></i> Remove Take Cover
      </button>
    </div>
  `;
}

function buildAcceptedContent({ tokenName, reason }) {
  const safeName = escapeHtml(tokenName);
  const safeReason = escapeHtml(reasonLabel(reason));
  return `
    <div class="sf2e-sightlines-take-cover-expiration-card resolved">
      <h3><i class="fas fa-shield-alt"></i> Take Cover removed</h3>
      <p><strong>${safeName}</strong> ${safeReason}. Take Cover removed.</p>
    </div>
  `;
}

async function markExpirationPending(token, reason) {
  try {
    const { default: AvsOverrideManager } = await import('./infra/AvsOverrideManager.js');
    await AvsOverrideManager.markTakeCoverExpirationPending(token, reason);
  } catch {}
}

export async function expireTakeCoverOnAttackMessage(message) {
  if (!game.user?.isGM) return false;
  if (!isAttackActionMessage(message)) return false;

  const token = resolveMessageToken(message);
  if (!token?.actor) return false;

  return requestTakeCoverExpirationForToken(token, 'attack');
}

export async function requestTakeCoverExpirationForToken(token, reason = 'unknown') {
  if (!game.user?.isGM) return false;
  if (!token?.actor) return false;
  if (!tokenHasActiveTakeCoverState(token)) return false;

  const tokenId = getTokenId(token);
  if (!tokenId) return false;
  const promptKey = getPromptKey(token);
  if (hasPendingPrompt(promptKey)) return true;

  const chatMessage = globalThis.ChatMessage;
  if (!chatMessage?.create) return false;

  const tokenName = token.name || token.document?.name || token.actor?.name || 'Token';
  const whisperRecipients = chatMessage.getWhisperRecipients?.('GM') || [];
  const whisper = whisperRecipients.map((user) => user.id).filter(Boolean);
  if (whisper.length === 0 && game.user?.id) whisper.push(game.user.id);

  pendingExpirationPrompts.add(promptKey);
  try {
    await markExpirationPending(token, reason);
    await chatMessage.create({
      speaker: chatMessage.getSpeaker?.({ token }) || { token: tokenId },
      whisper,
      content: buildPendingContent({ tokenName, reason }),
      flags: {
        [MODULE_ID]: {
          [EXPIRATION_FLAG]: {
            tokenId,
            tokenName,
            sceneId: getSceneId(),
            reason,
            status: 'pending',
          },
        },
      },
    });
    return true;
  } finally {
    pendingExpirationPrompts.delete(promptKey);
  }
}

/** Deleting the card is no answer: the cover stays and the next attack or move asks again. */
export async function onDeleteTakeCoverExpirationCard(message) {
  const data = message?.flags?.[MODULE_ID]?.[EXPIRATION_FLAG];
  if (data?.status !== 'pending' || !isPrimaryGM()) return;

  const token = game.scenes?.get(data.sceneId)?.tokens.get(data.tokenId);
  if (!token || hasPendingPrompt(`${data.sceneId}:${data.tokenId}`)) return;
  const { default: AvsOverrideManager } = await import('./infra/AvsOverrideManager.js');
  await AvsOverrideManager.clearTakeCoverExpirationPending(token);
}

export async function expireTakeCoverForToken(token, reason = 'unknown') {
  if (!game.user?.isGM) return false;
  if (!token?.actor) return false;

  const { removeTakeCoverProneRangedEffects } = await import('../../cover/batch.js');
  await removeTakeCoverProneRangedEffects(token);

  const { default: AvsOverrideManager } = await import('./infra/AvsOverrideManager.js');
  await AvsOverrideManager.expireTakeCoverForToken(token, reason);
  return true;
}

export async function acceptTakeCoverExpirationMessage(message) {
  if (!game.user?.isGM) return false;
  const data =
    message?.flags?.[MODULE_ID]?.[EXPIRATION_FLAG] ||
    message?.getFlag?.(MODULE_ID, EXPIRATION_FLAG);
  if (!data?.tokenId) return false;

  const token = canvas.tokens?.get?.(data.tokenId);
  if (!token?.actor) return false;

  const removed = await expireTakeCoverForToken(token, data.reason || 'unknown');
  if (!removed) return false;

  try {
    await message.update?.({
      [`flags.${MODULE_ID}.${EXPIRATION_FLAG}.status`]: 'accepted',
      content: buildAcceptedContent({
        tokenName: data.tokenName || token.name || token.document?.name || 'Token',
        reason: data.reason || 'unknown',
      }),
    });
  } catch {}

  return true;
}

export function bindTakeCoverExpirationCard(message, element) {
  const data =
    message?.flags?.[MODULE_ID]?.[EXPIRATION_FLAG] ||
    message?.getFlag?.(MODULE_ID, EXPIRATION_FLAG);
  if (!data || data.status !== 'pending') return;

  const root = element?.querySelector ? element : element?.[0] || element?.get?.(0);
  const button = root?.querySelector?.(`[data-action="${ACCEPT_ACTION}"]`);
  if (!button) return;

  button.addEventListener('click', async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (button.disabled) return;
    button.disabled = true;
    try {
      await acceptTakeCoverExpirationMessage(message);
    } finally {
      button.disabled = false;
    }
  });
}
