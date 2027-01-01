/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID } from '../../constants.js';
import { scheduleCanvasPerceptionUpdate } from '../../helpers/perception-refresh.js';

export class DistanceBasedVisibility {
  static async applyDistanceBasedVisibility(operation, subjectToken) {
    if (!subjectToken) {
      console.warn('SF2e Sightlines | No subject token provided to applyDistanceBasedVisibility');
      return;
    }

    const {
      observers = 'all',
      direction = 'from',
      distanceBands,
      source,
      priority = 100,
      tokenIds,
      predicate,
    } = operation;

    if (!distanceBands || distanceBands.length === 0) {
      console.warn('SF2e Sightlines | distanceBasedVisibility requires distanceBands array');
      return;
    }

    await subjectToken.document.setFlag(MODULE_ID, 'distanceBasedVisibility', {
      active: true,
      source: source || `distance-visibility-${Date.now()}`,
      distanceBands,
      direction,
      observers,
      priority,
      predicate,
    });

    if (window.sf2eSightlines?.services?.autoVisibilitySystem?.recalculateForTokens) {
      await window.sf2eSightlines.services.autoVisibilitySystem.recalculateForTokens([
        subjectToken.id,
      ]);
    } else if (window.sf2eSightlines?.services?.autoVisibilitySystem?.recalculateAll) {
      await window.sf2eSightlines.services.autoVisibilitySystem.recalculateAll();
    } else if (canvas?.perception) {
      scheduleCanvasPerceptionUpdate({ refreshVision: true, refreshOcclusion: true });
    }
  }

  static getApplicableDistanceBand(distance, distanceBands) {
    const sortedBands = [...distanceBands].sort((a, b) => {
      const aMin = a.minDistance || 0;
      const bMin = b.minDistance || 0;
      return aMin - bMin;
    });

    for (const band of sortedBands) {
      const minDistance = band.minDistance || 0;
      const maxDistance = band.maxDistance || Infinity;

      if (distance >= minDistance && distance < maxDistance) {
        return band;
      }
    }

    return null;
  }

  static async removeDistanceBasedVisibility(operation, subjectToken) {
    if (!subjectToken) return;

    const sourceId = operation?.source || subjectToken.document.getFlag(MODULE_ID, 'distanceBasedVisibility')?.source;

    await subjectToken.document.unsetFlag(MODULE_ID, 'distanceBasedVisibility');

    if (sourceId) {
      const { SourceTracker } = await import('../SourceTracker.js');
      await SourceTracker.removeSource(subjectToken, sourceId);
    }
  }
}
