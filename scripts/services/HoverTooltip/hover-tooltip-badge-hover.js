/*!
 * SF2e Visioner
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

export const TOOLTIP_BADGE_SELECTOR = '[data-sf2e-visioner-tooltip-badge]';

export function markTooltipBadgeElement(element) {
  element.dataset.sf2eVisionerTooltipBadge = 'true';
  return element;
}

export function isTooltipBadgeElement(element) {
  return !!element?.closest?.(TOOLTIP_BADGE_SELECTOR);
}

export function findHoveredTooltipBadge(doc = globalThis.document) {
  const hovered = doc?.querySelectorAll?.(':hover');
  if (!hovered?.length) return null;
  return hovered[hovered.length - 1].closest?.(TOOLTIP_BADGE_SELECTOR) ?? null;
}

export function watchTooltipBadgeHoverExit({
  token,
  onExit,
  doc = globalThis.document,
  delay = 50,
}) {
  let timer = null;
  const handler = (event) => {
    if (isTooltipBadgeElement(event.target)) return;
    doc.removeEventListener('pointerover', handler, true);
    timer = setTimeout(() => {
      timer = null;
      if (!token?.hover) onExit();
    }, delay);
  };
  doc.addEventListener('pointerover', handler, true);
  return () => {
    doc.removeEventListener('pointerover', handler, true);
    if (timer) clearTimeout(timer);
  };
}
