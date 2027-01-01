/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { getCachedSettingValue } from '../../utils/setting-value-cache.js';

let activeCache = null;
let scopeDepth = 0;

export function getDetectionSetting(key) {
  if (activeCache?.has(key)) return activeCache.get(key);

  const value = getCachedSettingValue(key);
  activeCache?.set(key, value);
  return value;
}

export function withDetectionSettingCache(callback) {
  const isOuterScope = scopeDepth === 0;
  if (isOuterScope) activeCache = new Map();
  scopeDepth += 1;

  try {
    return callback();
  } finally {
    scopeDepth -= 1;
    if (isOuterScope) activeCache = null;
  }
}
