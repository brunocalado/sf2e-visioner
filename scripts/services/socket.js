/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID } from '../constants.js';
import { updateCanvasPerception } from '../helpers/perception-refresh.js';

const CHANNEL = `module.${MODULE_ID}`;
const QUERY_TIMEOUT_MS = 30000;
const DOOR_PEEK_APPROVAL_TIMEOUT_MS = 60000;

let messageHandlers = {};
let queryHandlers = {};

/*
 * The handlers are passed in because they import this file. `senderId` and the query's `user` come
 * from the server; an id inside a payload is only what the sender claims.
 */
export function registerSocket(messages, queries) {
  messageHandlers = messages;
  queryHandlers = queries;
  game.socket.on(CHANNEL, ({ type, payload } = {}, senderId) => {
    const user = game.users.get(senderId);
    if (user && Object.hasOwn(messageHandlers, type)) messageHandlers[type](payload, { user });
  });
  for (const [name, handler] of Object.entries(queryHandlers)) {
    CONFIG.queries[`${MODULE_ID}.${name}`] = handler;
  }
}

function send(type, payload, recipients) {
  if (recipients && !recipients.length) return;
  game.socket?.emit(CHANNEL, { type, payload }, recipients ? { recipients } : {});
}

function canAskGM() {
  return !!(
    game.user?.isGM || (game.users?.activeGM && game.user?.hasPermission?.('QUERY_USER'))
  );
}

async function askGM(name, data, timeout = QUERY_TIMEOUT_MS) {
  if (game.user.isGM) return queryHandlers[name](data, { user: game.user });
  if (!canAskGM()) return undefined;
  const gm = game.users.activeGM;
  // A query whose target disconnects never settles before its timeout.
  let hook;
  const gone = new Promise((_resolve, reject) => {
    hook = Hooks.on('userConnected', (user, connected) => {
      if (user.id === gm.id && !connected) reject(new Error(`${gm.name} has disconnected`));
    });
  });
  try {
    return await Promise.race([gm.query(`${MODULE_ID}.${name}`, data, { timeout }), gone]);
  } finally {
    Hooks.off('userConnected', hook);
  }
}

function logRejection(name) {
  return (error) => console.warn(`[${MODULE_ID}] The GM did not answer ${name}:`, error);
}

export function sendAvsWriterHeartbeat(payload) {
  const others = game.users.filter((user) => user.active && user.isGM && user.id !== game.user.id);
  send('avsWriterHeartbeat', payload, others.map((user) => user.id));
}

export function requestSlowDoorStep(payload) {
  return askGM('slowDoorStep', payload);
}

/*
 * Refresh perception on the local canvas
 */
export function refreshLocalPerception() {
  updateCanvasPerception({
    refreshVision: true,
    refreshSounds: true,
    refreshOcclusion: true,
  });
  // Removed redundant updateWallVisuals call - wall visual updates are properly handled
  // by TokenEventHandler._handleWallFlagChanges when wall flags actually change
}

/*
 * Update wall visuals on the local canvas for a specific observer token
 * This ensures per-player visibility is applied on each client
 */
export async function updateLocalWallVisuals(observerId) {
  try {
    const { updateWallVisuals } = await import('./visual-effects.js');
    await updateWallVisuals(observerId);
  } catch (error) {
    console.warn(`[${MODULE_ID}] Error in wall visuals handler:`, error);
  }
}

/*
 * Forces a refresh on all clients. The server does not echo a message to its sender, so this one
 * is refreshed directly.
 */
export function broadcastPerceptionRefresh() {
  refreshLocalPerception();
  send('refreshPerception');
}

// Debouncing for refreshEveryonesPerception to prevent spam
let _perceptionRefreshTimeout = null;

export function refreshEveryonesPerception() {
  // Debounce to prevent excessive calls that cause jittering and slider resets
  if (_perceptionRefreshTimeout) {
    clearTimeout(_perceptionRefreshTimeout);
  }

  _perceptionRefreshTimeout = setTimeout(() => {
    try {
      broadcastPerceptionRefresh();
    } catch {}

    _perceptionRefreshTimeout = null;
  }, 10); // 10ms debounce to prevent spam
}

/*
 * Update wall visuals for all clients with per-player visibility
 */
export function updateWallVisualsForEveryone(observerId) {
  updateLocalWallVisuals(observerId);
  send('updateWallVisuals', observerId);
}

/**
 * Ask the GM to open Point Out results for a player-initiated action
 * @param {string} pointerTokenId
 * @param {string} targetTokenId
 * @param {string} messageId
 */
export function requestGMOpenPointOut(pointerTokenId, targetTokenId, messageId) {
  if (!canAskGM()) return;
  askGM('pointOut', { pointerTokenId, targetTokenId, messageId }).catch(logRejection('pointOut'));
}

export function requestGMOpenTakeCover(actorTokenId, messageId = null) {
  if (!actorTokenId || !canAskGM()) return false;
  askGM('takeCover', { actorTokenId, messageId }).catch(logRejection('takeCover'));
  return true;
}

/**
 * Ask the GM to let a player peek through a door
 * @returns {Promise<boolean|undefined>|null} null when no GM can be asked; the promise resolves to
 *   undefined when the GM did not answer
 */
export function requestGMDoorPeekApproval(payload) {
  if (!canAskGM()) return null;
  return askGM('doorPeekApproval', payload, DOOR_PEEK_APPROVAL_TIMEOUT_MS).catch(
    logRejection('doorPeekApproval'),
  );
}

/**
 * Ask the GM to open Seek preview with a provided template center/radius for an actor token
 * @param {string} actorTokenId
 * @param {{x:number,y:number}} center
 * @param {number} radiusFeet
 * @param {string} messageId
 */
export function requestGMOpenSeekWithTemplate(
  actorTokenId,
  center,
  radiusFeet,
  messageId,
  rollTotal,
  dieResult,
  templateType = 'circle',
  levels = [],
  geometry = null,
) {
  if (!canAskGM()) return;
  askGM('seekTemplate', {
    actorTokenId,
    center,
    radiusFeet,
    messageId,
    rollTotal,
    dieResult,
    templateType,
    levels,
    geometry,
  })
    // Re-inject the panel so the player's Remove Template button stays visible
    .then(refreshLocalPerception)
    .catch(logRejection('seekTemplate'));
}

/**
 * Send a peek to the GM who draws it. A GM's own peek runs here.
 * @param {'peekUpdate'|'peekEnd'} type
 */
export function emitPeekUpdate(type, payload) {
  if (game.user?.isGM) return messageHandlers[type]?.(payload, { user: game.user });
  const gm = game.users?.activeGM;
  if (gm) send(type, payload, [gm.id]);
}

export function sendPeekRevealRefresh(userId, payload) {
  if (userId) send('peekRevealRefresh', payload, [userId]);
}

/**
 * Ask the GM which cover a player's Stealth initiative roll gets
 * @returns {Promise<string|undefined>|null} null when no GM can be asked; the promise resolves to
 *   undefined when the GM did not answer
 */
export function requestGMStealthInitiativeCover(payload) {
  if (!canAskGM()) return null;
  return askGM('stealthInitiativeCover', payload).catch(logRejection('stealthInitiativeCover'));
}
