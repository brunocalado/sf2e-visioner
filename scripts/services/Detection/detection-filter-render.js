/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { shouldBypassAvsForGmVision } from '../gm-vision-bypass.js';
import { suppressCurrentViewScentTokenArt } from '../../stores/visibility-map.js';
import { withDetectionFilterPrimaryMesh } from './detection-filter-mesh-suppression.js';

export function wrapTokenRenderDetectionFilter(wrapped, ...args) {
  if (shouldBypassAvsForGmVision()) {
    return wrapped(...args);
  }
  if (suppressCurrentViewScentTokenArt(this)) return;
  return withDetectionFilterPrimaryMesh(this, () => wrapped(...args));
}
