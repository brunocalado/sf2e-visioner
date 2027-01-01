/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID } from '../constants.js';

export const LOG_PREFIX = `[${MODULE_ID}] Cover`;

const locks = new WeakMap();
export async function runWithCoverEffectLock(actor, taskFn) {
  if (!actor) return taskFn();
  const prev = locks.get(actor) || Promise.resolve();
  const next = prev.then(async () => {
    try {
      return await taskFn();
    } catch (_) {
      return null;
    }
  });
  locks.set(
    actor,
    next.catch(() => { }),
  );
  return next;
}

export function coverDebug(...args) {
}
