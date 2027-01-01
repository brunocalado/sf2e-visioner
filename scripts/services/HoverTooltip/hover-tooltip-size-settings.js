/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID } from '../../constants.js';
import { computeSizesFromSetting } from '../../helpers/tooltip-utils.js';
import { computeTooltipBadgeMetrics } from './hover-tooltip-badge-layout.js';

export const DEFAULT_TOOLTIP_SIZE_CONFIG = {
  fontPx: 16,
  iconPx: 14,
  borderPx: 2,
};

export function readTooltipSizeConfig({
  settings,
  fallbackFontPx = DEFAULT_TOOLTIP_SIZE_CONFIG.fontPx,
  fallbackConfig = DEFAULT_TOOLTIP_SIZE_CONFIG,
} = {}) {
  try {
    const raw = settings?.get?.(MODULE_ID, 'tooltipFontSize');
    return computeSizesFromSetting(raw ?? fallbackFontPx);
  } catch (_) {
    return { ...fallbackConfig };
  }
}

export function applyTooltipSizeCssVariables(style, sizeConfig) {
  const { fontPx, iconPx, borderPx } = sizeConfig;
  const { badgeWidth, badgeHeight } = computeTooltipBadgeMetrics({
    iconPx,
    borderPx,
  });

  style.setProperty('--sf2e-sightlines-tooltip-font-size', `${fontPx}px`);
  style.setProperty('--sf2e-sightlines-tooltip-icon-size', `${iconPx}px`);
  style.setProperty('--sf2e-sightlines-tooltip-badge-border', `${borderPx}px`);
  style.setProperty('--sf2e-sightlines-tooltip-badge-width', `${badgeWidth}px`);
  style.setProperty('--sf2e-sightlines-tooltip-badge-height', `${badgeHeight}px`);
}

export function applyDefaultTooltipSizeCssVariables(style) {
  applyTooltipSizeCssVariables(style, DEFAULT_TOOLTIP_SIZE_CONFIG);
}
