/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { COVER_STATES, MODULE_ID, SYSTEM_ID } from '../constants.js';
import { handleAvsWriterHeartbeat } from './avs-writer-watchdog.js';
import { inferPeekKind, isPeekKindBlocked } from './Peek/peek-block-mode.js';
import { isPointInCone } from './Peek/peek-geometry.js';
import { peekGmOverlay } from './Peek/peek-gm-overlay.js';
import { peekRegistry } from './Peek/PeekRegistry.js';
import { slowDoorStepHandler } from './Peek/slow-door.js';
import { requestFullVisibilityScopeRecalc } from './runtime-state.js';
import { refreshLocalPerception, sendPeekRevealRefresh, updateLocalWallVisuals } from './socket.js';

// Any client can reach any handler here, with whatever payload it likes. Only `user`, which the
// server supplies, says who is asking.

const SEEK_TEMPLATE_TYPES = new Set(['circle', 'cone', 'rect', 'ray']);

function ownsToken(user, token) {
  if (!user || !token) return false;
  return user.isGM || !!token.actor?.testUserPermission?.(user, 'OWNER');
}

function ownMessage(user, messageId) {
  const message = messageId ? game.messages?.get?.(messageId) : null;
  if (!message || !user) return null;
  return user.isGM || message.author?.id === user.id ? message : null;
}

export async function takeCoverHandler({ actorTokenId, messageId = null } = {}, { user } = {}) {
  try {
    if (!game.user?.isGM) return;
    const actorToken = canvas.tokens?.get?.(actorTokenId);
    if (!actorToken?.actor || !ownsToken(user, actorToken)) return;
    if (messageId && !ownMessage(user, messageId)) return;

    const { openSightlinesTakeCoverPreview } = await import(
      '../chat/services/preview/take-cover-preview.js'
    );
    await openSightlinesTakeCoverPreview(actorToken, {
      source: 'player-request',
      messageId,
      requestedByUserId: user.id,
    });
  } catch (error) {
    console.error(`[${MODULE_ID}] Failed to handle GM Take Cover preview from player:`, error);
  }
}

export async function pointOutHandler({ pointerTokenId, targetTokenId, messageId } = {}, { user } = {}) {
  try {
    if (!game.user.isGM) return;
    const pointerToken = canvas.tokens.get(pointerTokenId);
    if (!ownsToken(user, pointerToken)) return;
    const msg = ownMessage(user, messageId);
    if (!msg) return;
    // Resolve target token: prefer provided tokenId; otherwise, fall back to message PF2e flags
    let targetToken = targetTokenId ? canvas.tokens.get(targetTokenId) : null;
    if (!targetToken) {
      const flg = msg?.flags?.[SYSTEM_ID]?.target;
      if (flg?.token) targetToken = canvas.tokens.get(flg.token);
    }

    // Ping the target token's location so the table sees what was pointed out
    try {
      if (targetToken) {
        const point = targetToken.center || {
          x: targetToken.x + (targetToken.w ?? targetToken.width * canvas.grid.size) / 2,
          y: targetToken.y + (targetToken.h ?? targetToken.height * canvas.grid.size) / 2,
        };
        canvas.ping(point, {
          color: user.color,
          name: user.name,
        });
      }
    } catch (pingErr) {
      console.warn(`[${MODULE_ID}] Failed to ping pointed-out target:`, pingErr);
    }

    // Determine whether there are any allies that benefit from Point Out
    let hasTargets = false;
    try {
      if (targetToken) {
        const { getVisibilityBetween } = await import('../utils.js');
        const allies = (canvas?.tokens?.placeables || []).filter(
          (t) =>
            t &&
            t.actor &&
            t.actor?.type !== 'loot' &&
            t.document.disposition === pointerToken.document.disposition,
        );
        const cannotSee = allies.filter((ally) => {
          const vis = getVisibilityBetween(ally, targetToken);
          return vis === 'hidden' || vis === 'undetected';
        });
        hasTargets = cannotSee.length > 0;
      }
    } catch (calcErr) {
      console.warn(`[${MODULE_ID}] Failed to evaluate allies for player Point Out:`, calcErr);
    }

    // Persist pending Point Out info so GM can decide when to open results
    // Best-effort: annotate PF2e target flags so downstream code has a standard fallback
    try {
      const currentPF2eTarget = msg?.flags?.[SYSTEM_ID]?.target || {};
      const updatedPF2eTarget = { ...currentPF2eTarget };
      if (targetToken) {
        updatedPF2eTarget.token = targetToken.id;
        if (targetToken.actor?.id) updatedPF2eTarget.actor = targetToken.actor.id;
      }
      await msg.update({ [`flags.${SYSTEM_ID}.target`]: updatedPF2eTarget });
    } catch (e) {
      console.warn(`[${MODULE_ID}] Unable to update PF2e target flags for Point Out:`, e);
    }
    await msg.update({
      [`flags.${MODULE_ID}.pointOut`]: {
        pointerTokenId,
        targetTokenId: targetToken?.id ?? null,
        hasTargets,
        fromUserId: user.id,
      },
    });
    try {
      await msg.render(true);
    } catch {}

    // Update GM panel actions if already rendered
    try {
      const panel = document.querySelector(
        `.sf2e-sightlines-automation-panel[data-message-id="${msg.id}"]`,
      );
      if (panel) {
        const actions = panel.querySelector('.automation-actions');
        if (actions) {
          if (hasTargets) {
            actions.innerHTML = `
              <button type="button" 
                      class="sightlines-btn sightlines-btn-point-out" 
                      data-action="open-point-out-results"
                      data-tooltip="${game.i18n.localize('SF2E_SIGHTLINES.UI.PREVIEW_POINT_OUT_CHANGES')}">
                <i class="fas fa-hand-point-right"></i> Open Point Out Results
              </button>
              <button type="button"
                      class="sightlines-btn sightlines-btn-point-out apply-now"
                      data-action="apply-now-point-out"
                      data-tooltip="${game.i18n.localize('SF2E_SIGHTLINES.UI.APPLY_WITHOUT_DIALOG')}">
                <i class="fas fa-check-double"></i> Apply Changes
              </button>
            `;
          } else {
            try {
              panel.remove();
            } catch {
              actions.innerHTML = '';
            }
          }
        }
      }
    } catch (domError) {
      console.warn(
        `[${MODULE_ID}] Failed to update GM panel actions for pending Point Out:`,
        domError,
      );
    }
  } catch (e) {
    console.error(`[${MODULE_ID}] Failed to handle GM Point Out preview from player action:`, e);
  }
}

export async function seekTemplateHandler({
  actorTokenId,
  center,
  radiusFeet,
  messageId,
  rollTotal,
  dieResult,
  templateType = 'circle',
  levels = [],
  geometry = null,
} = {}, { user } = {}) {
  try {
    if (!game.user.isGM) return; // Only GM handles
    const actorToken = canvas.tokens.get(actorTokenId);
    if (!ownsToken(user, actorToken)) return;
    const msg = ownMessage(user, messageId);
    if (!msg) return;
    if (![center?.x, center?.y, radiusFeet].every(Number.isFinite)) return;
    // The roll is absent when the player placed the template without one.
    if (![rollTotal, dieResult].every((value) => value == null || Number.isFinite(value))) return;
    if (!SEEK_TEMPLATE_TYPES.has(templateType)) return;

    // Determine whether there are any valid targets in the provided template area
    let hasTargets = false;
    try {
      const all = canvas?.tokens?.placeables || [];

      // For Seek actions, include both tokens with actors AND walls from the walls collection
      const targets = all.filter((t) => {
        if (!t || t === actorToken) return false;

        // Include tokens with actors (creatures, hazards, etc.)
        if (t.actor) return true;

        // Include loot tokens (tokens without actors but with loot flags)
        const isLoot =
          t.document?.getFlag?.(MODULE_ID, 'isLoot') ||
          t.document?.getFlag?.(MODULE_ID, 'minPerceptionRank');

        return isLoot;
      });

      // Also check for walls in the walls collection
      const walls = canvas?.walls?.placeables || [];

      const { isTokenWithinTemplate } = await import('../chat/services/infra/shared-utils.js');

      const tokensInTemplate = targets.some((t) =>
        isTokenWithinTemplate(center, radiusFeet, t, templateType, geometry),
      );

      const wallsInTemplate = walls.some((wall) =>
        isTokenWithinTemplate(center, radiusFeet, wall, templateType, geometry),
      );

      // Has targets if either tokens or walls are in the template
      hasTargets = tokensInTemplate || wallsInTemplate;
    } catch (calcErr) {
      console.warn(
        `[${MODULE_ID}] Failed to evaluate targets for player-provided Seek template:`,
        calcErr,
      );
    }

    // Persist the pending template data on the chat message flags so the GM can decide when to open results
    await msg.update({
      [`flags.${MODULE_ID}.seekTemplate`]: {
        center,
        radiusFeet,
        templateType,
        levels,
        geometry,
        actorTokenId,
        rollTotal: typeof rollTotal === 'number' ? rollTotal : null,
        dieResult: typeof dieResult === 'number' ? dieResult : null,
        fromUserId: user.id,
        hasTargets,
      },
    });
    // Re-render the chat message so the injected panel can be updated/removed appropriately
    try {
      await msg.render(true);
    } catch {}

    // If the automation panel is already injected for this message on the GM, swap its action to "Open Seek Results"
    try {
      const panel = document.querySelector(
        `.sf2e-sightlines-automation-panel[data-message-id="${msg.id}"]`,
      );
      if (panel) {
        const actions = panel.querySelector('.automation-actions');
        if (actions) {
          if (hasTargets) {
            const label = game.i18n.localize('SF2E_SIGHTLINES.SEEK_AUTOMATION.OPEN_RESULTS');
            const tooltip = game.i18n.localize(
              'SF2E_SIGHTLINES.SEEK_AUTOMATION.OPEN_RESULTS_TOOLTIP',
            );
            actions.innerHTML = `
              <button type="button" 
                      class="sightlines-btn sightlines-btn-seek" 
                      data-action="open-seek-results"
                      data-tooltip="${tooltip}">
                <i class="fas fa-search"></i> ${label}
              </button>
            `;
          } else {
            // No targets: remove the entire panel to avoid showing Setup Seek Template
            try {
              panel.remove();
            } catch {
              actions.innerHTML = '';
            }
          }
        }
      }
    } catch (domError) {
      console.warn(
        `[${MODULE_ID}] Failed to update GM panel actions for pending Seek template:`,
        domError,
      );
    }
  } catch (e) {
    console.error(`[${MODULE_ID}] Failed to handle GM Seek template from player:`, e);
  }
}

export function peekUpdateHandler(payload, { user } = {}) {
  if (!game.user?.isGM) return;
  if (!payload || payload.sceneId !== canvas?.scene?.id) return;
  if (!ownsToken(user, canvas.tokens?.get?.(payload.tokenId))) return;
  const blockMode = game.settings.get(MODULE_ID, 'playerPeekBlockMode');
  if (!user.isGM && isPeekKindBlocked(blockMode, inferPeekKind(payload))) {
    const hadActivePeek = peekRegistry.has(payload.tokenId);
    peekRegistry.clear(payload.tokenId);
    if (hadActivePeek) {
      recalcPeekToken(payload.tokenId);
      peekGmOverlay.render();
    }
    return;
  }
  const now = Date.now();
  peekRegistry.set(
    payload.tokenId,
    {
      origin: payload.origin,
      direction: payload.direction,
      fov: payload.fov,
      range: payload.range ?? 0,
      ignoredWallIds: payload.ignoredWallIds ?? [],
      points: payload.points ?? null,
      seenTokenIds: payload.seenTokenIds ?? [],
      userColor: user.color?.toString?.() ?? null,
      userName: user.name ?? null,
      userId: user.id,
    },
    now,
  );
  peekRegistry.pruneStale(5000, now);
  recalcPeekToken(payload.tokenId);
  schedulePeekRevealRefresh(user.id, {
    sceneId: payload.sceneId,
    tokenId: payload.tokenId,
    targetIds: collectPeekRefreshTokenIds(payload),
  });
  peekGmOverlay.render();
}

export function peekEndHandler(payload, { user } = {}) {
  if (!game.user?.isGM) return;
  if (!payload || payload.sceneId !== canvas?.scene?.id) return;
  if (!user?.isGM && (!user || peekRegistry.get(payload.tokenId)?.userId !== user.id)) return;
  peekRegistry.clear(payload.tokenId);
  recalcPeekToken(payload.tokenId);
  peekGmOverlay.render();
}

export function collectPeekRefreshTokenIds(
  payload,
  { tokens = globalThis.canvas?.tokens?.placeables } = {},
) {
  const ids = [];
  const seen = new Set();
  const add = (id) => {
    if (!id || seen.has(id)) return;
    seen.add(id);
    ids.push(id);
  };
  add(payload?.tokenId);
  const origin = payload?.origin;
  const direction = payload?.direction;
  const fov = payload?.fov;
  const range = Number(payload?.range ?? 0);
  for (const token of tokens ?? []) {
    const id = token?.document?.id ?? token?.id;
    if (!id || id === payload?.tokenId) continue;
    const center = getTokenCenter(token);
    if (!center || !origin) continue;
    if (typeof fov === 'number' && !isPointInCone(origin, direction, fov, center)) continue;
    if (range > 0 && distance(origin, center) > range + tokenRadius(token)) continue;
    add(id);
  }
  return ids;
}

function getTokenCenter(token) {
  if (token?.center && Number.isFinite(token.center.x) && Number.isFinite(token.center.y)) {
    return { x: token.center.x, y: token.center.y };
  }
  const doc = token?.document ?? token;
  const grid = globalThis.canvas?.grid?.size ?? globalThis.canvas?.dimensions?.size ?? 100;
  const x = Number(doc?.x);
  const y = Number(doc?.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return {
    x: x + ((Number(doc?.width) || 1) * grid) / 2,
    y: y + ((Number(doc?.height) || 1) * grid) / 2,
  };
}

function tokenRadius(token) {
  const doc = token?.document ?? token;
  const grid = globalThis.canvas?.grid?.size ?? globalThis.canvas?.dimensions?.size ?? 100;
  return (Math.max(Number(doc?.width) || 1, Number(doc?.height) || 1) * grid) / 2;
}

function distance(a, b) {
  return Math.hypot(Number(b.x) - Number(a.x), Number(b.y) - Number(a.y));
}

const _pendingPeekRevealRefresh = new Map();

export function schedulePeekRevealRefresh(userId, payload) {
  if (!userId || userId === globalThis.game?.user?.id) return false;
  const tokenId = payload?.tokenId;
  _pendingPeekRevealRefresh.get(tokenId)?.cancel();

  let sent = false;
  let fallbackTimer = null;
  let hookFn = null;
  const clearPending = () => {
    if (tokenId && _pendingPeekRevealRefresh.get(tokenId) === pending) {
      _pendingPeekRevealRefresh.delete(tokenId);
    }
  };
  const send = () => {
    if (sent) return;
    sent = true;
    if (fallbackTimer) {
      try {
        clearTimeout(fallbackTimer);
      } catch (_) {}
      fallbackTimer = null;
    }
    if (hookFn) {
      try {
        globalThis.Hooks?.off?.('sf2eSightlinesAvsBatchComplete', hookFn);
      } catch (_) {}
    }
    clearPending();
    sendPeekRevealRefresh(userId, payload);
  };
  const cancel = () => {
    if (sent) return;
    sent = true;
    if (fallbackTimer) {
      try {
        clearTimeout(fallbackTimer);
      } catch (_) {}
      fallbackTimer = null;
    }
    if (hookFn) {
      try {
        globalThis.Hooks?.off?.('sf2eSightlinesAvsBatchComplete', hookFn);
      } catch (_) {}
    }
  };
  try {
    if (typeof globalThis.Hooks?.once === 'function') {
      hookFn = (batch = {}) => {
        const changed = batch.changedTokens;
        if (Array.isArray(changed) && payload?.tokenId && !changed.includes(payload.tokenId))
          return;
        send();
      };
      globalThis.Hooks.once('sf2eSightlinesAvsBatchComplete', hookFn);
    }
  } catch (_) {}
  if (typeof setTimeout === 'function') fallbackTimer = setTimeout(send, 75);
  else send();
  const pending = { cancel };
  if (tokenId) _pendingPeekRevealRefresh.set(tokenId, pending);
  return true;
}

export function refreshPeekRevealTargets(
  targetIds,
  { tokensLayer = globalThis.canvas?.tokens } = {},
) {
  const ids = Array.from(new Set((targetIds ?? []).filter(Boolean)));
  let refreshed = 0;
  for (const id of ids) {
    const token = tokensLayer?.get?.(id);
    if (!token || token.destroyed) continue;
    if (token.turnMarker && !token.turnMarker.mesh) continue;
    token.renderFlags?.set?.({
      refreshState: true,
      refreshMesh: true,
      refreshVisibility: true,
    });
    token.refresh?.();
    refreshed += 1;
  }
  return refreshed;
}

export async function peekRevealRefreshHandler(
  payload,
  {
    user,
    refreshTargets = refreshPeekRevealTargets,
    refreshPerception = refreshLocalPerception,
    setTimer = globalThis.setTimeout,
  } = {},
) {
  if (!user?.isGM) return false;
  if (!payload || payload.sceneId !== globalThis.canvas?.scene?.id) return false;
  const targetIds = Array.isArray(payload.targetIds)
    ? Array.from(new Set(payload.targetIds.filter(Boolean)))
    : [];
  const refresh = async () => {
    try {
      await refreshTargets(targetIds);
    } catch (error) {
      console.warn(`[${MODULE_ID}] peek reveal visual refresh failed`, error);
    }
    try {
      refreshPerception?.();
    } catch (_) {}
  };
  await refresh();
  for (const delay of [75, 200]) {
    if (typeof setTimer === 'function')
      setTimer(() => {
        void refresh();
      }, delay);
  }
  return true;
}

export async function doorPeekApprovalHandler(
  payload,
  { user, confirm = confirmDoorPeekApproval } = {},
) {
  if (!globalThis.game?.user?.isGM) return false;
  if (!payload || payload.sceneId !== globalThis.canvas?.scene?.id) return false;
  const token = globalThis.canvas?.tokens?.get?.(payload.tokenId);
  if (!ownsToken(user, token)) return false;
  if (isPeekKindBlocked(globalThis.game.settings.get(MODULE_ID, 'playerPeekBlockMode'), 'door')) {
    return false;
  }
  return !!(await confirm({ user, token, wallId: payload.wallId }));
}

export async function confirmDoorPeekApproval({ user, token, wallId }) {
  const { SightlinesConfirmDialog } = await import('../ui/dialogs/ConfirmDialog.js');
  const wall = globalThis.canvas?.walls?.get?.(wallId);
  return SightlinesConfirmDialog.confirm({
    title:
      globalThis.game?.i18n?.localize?.('SF2E_SIGHTLINES.PEEK.APPROVAL_TITLE') ?? 'Approve Door Peek',
    content: buildDoorPeekApprovalContent({
      userName: user.name,
      tokenName: token.name ?? token.document?.name ?? token.actor?.name ?? token.id,
      doorName: wall?.document?.name || wall?.name || wallId,
      wallId,
    }),
    yes: globalThis.game?.i18n?.localize?.('SF2E_SIGHTLINES.PEEK.APPROVE') ?? 'Approve',
    no: globalThis.game?.i18n?.localize?.('SF2E_SIGHTLINES.PEEK.DENY') ?? 'Deny',
    variant: 'info',
    icon: 'fas fa-eye',
    onRender: (root) => bindDoorPeekApprovalPanLink(root),
  });
}

export function buildDoorPeekApprovalContent({ userName, tokenName, doorName, wallId } = {}) {
  const panLabel =
    globalThis.game?.i18n?.localize?.('SF2E_SIGHTLINES.PEEK.PAN_TO_DOOR') ?? 'Pan to door';
  const doorText = doorName || wallId;
  const wallIdText = String(wallId ?? '');
  return `
    <p>${escapeHtml(userName)} wants ${escapeHtml(tokenName)} to peek through ${escapeHtml(doorText)}.</p>
    <p class="pv-door-approval-meta">
      Door ID:
      <button type="button"
              class="sf-btn is-small pv-door-approval-pan-link"
              data-action="pan-door"
              data-wall-id="${escapeHtmlAttribute(wallIdText)}"
              data-tooltip="${escapeHtmlAttribute(panLabel)}"
              aria-label="${escapeHtmlAttribute(panLabel)}">
        <i class="fas fa-location-crosshairs" inert></i>
        <span>${escapeHtml(wallIdText)}</span>
      </button>
    </p>
  `;
}

export function bindDoorPeekApprovalPanLink(root) {
  const container = root?.querySelector?.('.pv-door-approval-meta') ?? root;
  container?.querySelectorAll?.('[data-action="pan-door"][data-wall-id]')?.forEach((button) => {
    button.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      panCanvasToDoor(button.dataset.wallId);
    });
  });
}

export function panCanvasToDoor(wallId) {
  const wall = resolveCanvasWall(wallId);
  const c = wall?.document?.c ?? wall?.c;
  if (!Array.isArray(c) || c.length < 4) return false;
  const x = (Number(c[0]) + Number(c[2])) / 2;
  const y = (Number(c[1]) + Number(c[3])) / 2;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  try {
    globalThis.canvas?.animatePan?.({ x, y, duration: 500 });
    return true;
  } catch (_) {
    return false;
  }
}

function resolveCanvasWall(wallId) {
  if (!wallId) return null;
  return (
    globalThis.canvas?.walls?.get?.(wallId) ||
    globalThis.canvas?.walls?.placeables?.find?.(
      (wall) => wall?.id === wallId || wall?.document?.id === wallId,
    ) ||
    globalThis.canvas?.scene?.walls?.get?.(wallId) ||
    globalThis.canvas?.scene?.getEmbeddedDocument?.('Wall', wallId) ||
    null
  );
}

function escapeHtml(value) {
  const div = globalThis.document?.createElement?.('div');
  if (div) {
    div.textContent = String(value ?? '');
    return div.innerHTML;
  }
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function escapeHtmlAttribute(value) {
  return escapeHtml(value).replaceAll('`', '&#96;');
}

function recalcPeekToken(tokenId) {
  try {
    const autoVisibility = game.modules.get(MODULE_ID)?.api?.autoVisibility;
    if (typeof autoVisibility?.updateTokens !== 'function') return;
    requestFullVisibilityScopeRecalc();
    autoVisibility.updateTokens([tokenId]);
  } catch (e) {
    console.warn(`[${MODULE_ID}] peek recalc failed`, e);
  }
}

let _peekPruneTimer = null;

export function startPeekStalePruner() {
  if (_peekPruneTimer || typeof setInterval === 'undefined') return;
  _peekPruneTimer = setInterval(() => {
    if (!game.user?.isGM) return;
    const before = peekRegistry.ids();
    peekRegistry.pruneStale(5000, Date.now());
    for (const id of before) {
      if (!peekRegistry.has(id)) recalcPeekToken(id);
    }
    peekGmOverlay.render();
  }, 1000);
}

export async function stealthInitiativeCoverHandler(
  { hiderTokenId, combatId, suggestedState } = {},
  { user } = {},
) {
  if (!game.user?.isGM) return undefined;
  if (!Object.hasOwn(COVER_STATES, suggestedState)) return undefined;
  // The GM may be viewing another scene than the one the combat is on.
  const token =
    canvas?.tokens?.get?.(hiderTokenId) ??
    game.combats?.get?.(combatId)?.combatants?.find?.((entry) => entry.tokenId === hiderTokenId)
      ?.token;
  if (!ownsToken(user, token)) return undefined;
  const { default: stealthInitiativeCoverCoordinator } = await import(
    '../cover/auto-cover/StealthInitiativeCoverCoordinator.js'
  );
  return stealthInitiativeCoverCoordinator.openCoverDialog(token.name ?? '', suggestedState, {
    tokenId: hiderTokenId,
    combatId,
  });
}

export const messageHandlers = {
  refreshPerception: () => refreshLocalPerception(),
  updateWallVisuals: (observerId) => updateLocalWallVisuals(observerId),
  peekUpdate: peekUpdateHandler,
  peekEnd: peekEndHandler,
  peekRevealRefresh: peekRevealRefreshHandler,
  avsWriterHeartbeat: (payload, { user }) => {
    if (game.user?.isGM && user.isGM) handleAvsWriterHeartbeat(payload);
  },
};

export const queryHandlers = {
  seekTemplate: seekTemplateHandler,
  pointOut: pointOutHandler,
  takeCover: takeCoverHandler,
  slowDoorStep: slowDoorStepHandler,
  doorPeekApproval: doorPeekApprovalHandler,
  stealthInitiativeCover: stealthInitiativeCoverHandler,
};
