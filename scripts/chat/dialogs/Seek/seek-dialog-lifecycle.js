/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { hideSeekSensesTooltip } from './seek-senses-tooltip.js';

export function cleanupSeekPreviewTemplate(app) {
  try {
    if (!app?.templateId || app.templateCenter || !canvas.scene) return;

    if (canvas.scene.regions.get(app.templateId)) {
      canvas.scene.deleteEmbeddedDocuments('Region', [app.templateId]);
    }
  } catch (error) {
    console.warn('Failed to remove Seek preview template:', error);
  }
}

export function cleanupSeekSelectionHook(app) {
  if (!app?._selectionHookId) return;

  try {
    Hooks.off('controlToken', app._selectionHookId);
  } catch { }

  app._selectionHookId = null;
}

export function cleanupSeekDialogLifecycle(app) {
  hideSeekSensesTooltip(app);
  cleanupSeekPreviewTemplate(app);
  cleanupSeekSelectionHook(app);
}
