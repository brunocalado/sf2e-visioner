/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_TITLE } from '../../../constants.js';

export const notify = {
  info(message) {
    try {
      ui.notifications.info(`${MODULE_TITLE}: ${message}`);
    } catch (_) {}
  },
  error(message) {
    try {
      ui.notifications.error(`${MODULE_TITLE}: ${message}`);
    } catch (_) {}
  },
  warn(message) {
    try {
      ui.notifications.warn(`${MODULE_TITLE}: ${message}`);
    } catch (_) {}
  },
};

export const log = {
  warn(...args) {
    try {
      console.warn('[SF2e Sightlines]', ...args);
    } catch (_) {}
  },
  error(...args) {
    try {
      console.error('[SF2e Sightlines]', ...args);
    } catch (_) {}
  },
};
