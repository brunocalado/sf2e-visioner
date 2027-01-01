/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID } from '../../constants.js';
import { playSlowDoorSound, stopDoorSoundTimelines } from './slow-door-sound.js';
import { refreshPartialDoorIndicator, registerPartialDoorIndicator } from './partial-door-indicator.js';

const FLAG = 'slowDoor';
const queues = new Map();
let registered = false;
let gestureSequence = 0;

function slowDoorStepDegrees() {
  try {
    const value = Number(globalThis.game?.settings?.get?.(MODULE_ID, 'slowDoorStepDegrees'));
    if (Number.isFinite(value) && value > 0) return Math.max(1, Math.min(45, Math.round(value)));
  } catch (_) {}
  return 1;
}

function states() {
  return globalThis.CONST?.WALL_DOOR_STATES ?? { CLOSED: 0, OPEN: 1, LOCKED: 2 };
}

function enqueue(doc, work) {
  const key = doc.uuid ?? `${doc.parent?.id}:${doc.id}`;
  const pending = (queues.get(key) ?? Promise.resolve()).catch(() => {}).then(work);
  queues.set(key, pending);
  const cleanup = () => { if (queues.get(key) === pending) queues.delete(key); };
  pending.then(cleanup, cleanup);
  return pending;
}

export function slowDoorCoordinates(closed, angle, animation = {}) {
  if (angle === 0 || angle === 90) return [...closed];
  const [x1, y1, x2, y2] = closed;
  // Foundry's single-door swing always pivots at ray.A. Flip mirrors the
  // texture vertically; only Open Direction controls the swing side.
  const hinge = [x1, y1];
  const tip = [x2, y2];
  const radians = angle * Math.PI / 180 * (animation?.direction === -1 ? -1 : 1);
  const dx = tip[0] - hinge[0];
  const dy = tip[1] - hinge[1];
  const moved = [
    Math.round(hinge[0] + dx * Math.cos(radians) - dy * Math.sin(radians)),
    Math.round(hinge[1] + dx * Math.sin(radians) + dy * Math.cos(radians)),
  ];
  return [...hinge, ...moved];
}

function playerCanReachDoor(doc, user, tokenIds = []) {
  if (user?.isGM) return true;
  const scene = doc.parent;
  if (!scene?.id) return false;
  const selected = Array.isArray(tokenIds)
    ? tokenIds.map((id) => scene.tokens?.get?.(id)?.object).filter(Boolean) : [];
  const coordinates = doc.getFlag(MODULE_ID, FLAG)?.closed ?? doc.c;
  if (!Array.isArray(coordinates) || coordinates.length !== 4) return false;
  const [x1, y1, x2, y2] = coordinates;
  const points = [{ x: x1, y: y1 }, { x: x2, y: y2 }, { x: (x1 + x2) / 2, y: (y1 + y2) / 2 }];
  // Match PF2e door reach: owned creature/party, manipulate reach (minimum
  // five feet), measured by TokenPF2e.distanceTo. Check the requesting player,
  // never the GM executing their socket request, and keep the original doorway.
  return selected.some((token) => {
    const actor = token.actor;
    if (token.document?.parent?.id !== scene.id || !actor?.testUserPermission?.(user, 'OWNER') ||
      !actor.isOfType?.('creature', 'party') || typeof token.distanceTo !== 'function') return false;
    const reach = Math.max(actor.system?.attributes?.reach?.manipulate ?? 0, 5);
    return points.some((point) => token.distanceTo(point) <= reach);
  });
}

export function adjustSlowDoor(doc, direction, user, tokenIds = [], gestureId) {
  return enqueue(doc, async () => {
    if (!doc.door || doc.ds === states().LOCKED || !user?.can?.('WALL_DOORS')) return false;
    if (!user.isGM && (game.paused || !user.hasRole?.('PLAYER') || doc.door === (globalThis.CONST?.WALL_DOOR_TYPES?.SECRET ?? 2))) return false;
    if (!playerCanReachDoor(doc, user, tokenIds)) return false;
    if (direction !== 1 && direction !== -1) return false;
    const saved = doc.getFlag(MODULE_ID, FLAG);
    const closed = saved?.closed ?? [...doc.c];
    if (!Array.isArray(closed) || closed.length !== 4 || !closed.every(Number.isFinite)) return false;
    const current = saved?.angle ?? (doc.ds === states().OPEN ? 90 : 0);
    const angle = Math.max(0, Math.min(90, current + direction * slowDoorStepDegrees()));
    if (angle === current) return false;
    const options = { sightlinesSlowDoor: true, sightlinesSlowDoorDirection: direction, sound: false, animate: false };
    if (typeof gestureId === 'string' && gestureId.length > 0 && gestureId.length <= 128) {
      options.sightlinesSlowDoorGesture = `${user.id}:${gestureId}`;
    }
    await doc.update({
      c: slowDoorCoordinates(closed, angle, doc.animation),
      ds: angle === 90 ? states().OPEN : states().CLOSED,
      [`flags.${MODULE_ID}.${FLAG}`]: { closed, angle },
    }, options);
    return true;
  });
}

// `user` is the caller the server names; never accept one from the payload.
export function slowDoorStepHandler(payload, { user } = {}) {
  if (!globalThis.game?.user?.isGM) return false;
  const scene = game.scenes?.get?.(payload?.sceneId);
  const doc = scene?.walls?.get?.(payload?.wallId);
  if (!doc || !user) return false;
  return adjustSlowDoor(doc, payload.direction, user, payload.tokenIds, payload.gestureId);
}

export function handleSlowDoorWheel(event, control, requestStep) {
  const doc = control?.wall?.document;
  // Browsers can convert Shift-wheel to horizontal scrolling. Match Foundry's
  // MouseManager normalization before its window listener rotates tokens.
  const delta = event.deltaY || event.deltaX || event.delta;
  if (!event.shiftKey || !Number.isFinite(delta) || !delta || !doc?.door) return false;
  if (!game.user?.can?.('WALL_DOORS') || (game.paused && !game.user.isGM)) return false;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (doc.ds === states().LOCKED) return true;
  const tokenIds = (canvas.tokens?.controlled ?? []).map((token) => token.document.id);
  if (!playerCanReachDoor(doc, game.user, tokenIds)) {
    globalThis.ui?.notifications?.warn?.('PF2E.Wall.Door.OutOfReach', { localize: true });
    return true;
  }
  const payload = { sceneId: canvas.scene.id, wallId: doc.id, direction: delta < 0 ? 1 : -1 };
  if (!game.user.isGM) payload.tokenIds = tokenIds;
  Promise.resolve(requestStep(payload))
    .catch((error) => { console.warn('[SF2e Sightlines] Slow door update failed:', error); });
  return true;
}

export function findSlowDoorControl(event) {
  const board = globalThis.canvas;
  const view = board?.app?.view ?? board?.app?.canvas;
  const rect = view?.getBoundingClientRect?.();
  if (!rect || !Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) return null;
  const screen = board.app.renderer?.screen;
  const x = (event.clientX - rect.left) * (rect.width > 0 ? (screen?.width ?? rect.width) / rect.width : 1);
  const y = (event.clientY - rect.top) * (rect.height > 0 ? (screen?.height ?? rect.height) / rect.height : 1);
  for (const control of [...(board.controls?.doors?.children ?? [])].reverse()) {
    if (control.visible === false || control.renderable === false || !control.wall?.document?.door) continue;
    const bounds = control.getBounds?.();
    if (!bounds) continue;
    if (typeof bounds.contains === 'function' ? bounds.contains(x, y) :
      x >= bounds.x && x <= bounds.x + bounds.width && y >= bounds.y && y <= bounds.y + bounds.height) return control;
  }
  return null;
}

export function registerSlowDoorInteraction({ getControl, requestStep }) {
  if (registered || typeof document === 'undefined') return;
  registered = true;
  let gesture = null;
  const consume = (event) => {
    // Keep the original door selected until Shift is released, even when its
    // icon moves or the cursor passes over another door.
    const control = gesture?.control ?? findSlowDoorControl(event) ?? getControl();
    const next = gesture ?? { control, id: `${Date.now()}-${++gestureSequence}` };
    if (handleSlowDoorWheel(event, control, (payload) => requestStep({ ...payload, gestureId: next.id }))) gesture = next;
  };
  registerPartialDoorIndicator();
  // Foundry's MouseManager listens on window, after this capture, and turns tokens on Shift-wheel.
  // It can take a wheel event whose DOM target isn't the board, so the pointer decides too.
  document.addEventListener('wheel', (event) => {
    if (!event.shiftKey) {
      gesture = null;
      return;
    }
    const view = globalThis.canvas?.app?.view ?? globalThis.canvas?.app?.canvas;
    const overCanvas =
      event.target === view ||
      !!view?.contains?.(event.target) ||
      document.elementFromPoint?.(event.clientX, event.clientY) === view;
    if (!overCanvas) return;
    consume(event);
  }, { capture: true, passive: false });
  document.addEventListener('keyup', (event) => { if (event.key === 'Shift') gesture = null; });
  globalThis.window?.addEventListener('blur', () => { gesture = null; });
  globalThis.Hooks?.on?.('canvasTearDown', () => { gesture = null; stopDoorSoundTimelines(); });
  globalThis.Hooks?.on?.('updateWall', (doc, changes, options = {}) => {
    refreshPartialDoorIndicator(doc.object?.doorControl);
    playSlowDoorSound(doc, changes, options);
    if (!game.user?.isGM || options.sightlinesSlowDoor || !doc.getFlag(MODULE_ID, FLAG)) return;
    const activeGM = game.users?.activeGM;
    if (activeGM && activeGM.id !== game.user.id) return;
    if (!['ds', 'c', 'door'].some((key) => key in changes)) return;
    // Normal clicks, locking, and GM wall edits must not leave a swung wall or
    // stale hinge behind. Let an intentional coordinate edit become canonical.
    enqueue(doc, async () => {
      const saved = doc.getFlag(MODULE_ID, FLAG);
      if (!saved) return;
      const update = { [`flags.${MODULE_ID}.${FLAG}`]: new foundry.data.operators.ForcedDeletion() };
      if (!('c' in changes)) update.c = saved.closed;
      await doc.update(update, { sightlinesSlowDoor: true, sound: false, animate: false });
    }).catch((error) => { console.warn('[SF2e Sightlines] Slow door reset failed:', error); });
  });
}
