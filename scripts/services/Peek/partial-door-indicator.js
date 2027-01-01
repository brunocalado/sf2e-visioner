/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { CANVAS_LABEL_FONT, CANVAS_SURFACE_COLORS, MODULE_ID } from '../../constants.js';

export function refreshPartialDoorIndicator(control) {
  if (!control || control.destroyed) return;
  const doc = control.wall?.document;
  const angle = doc?.getFlag?.(MODULE_ID, 'slowDoor')?.angle;
  const secret = doc?.door === (globalThis.CONST?.WALL_DOOR_TYPES?.SECRET ?? 2);
  const partial = doc?.door && doc.ds === (globalThis.CONST?.WALL_DOOR_STATES?.CLOSED ?? 0) &&
    typeof angle === 'number' && Number.isFinite(angle) && angle > 0 && angle < 90 &&
    (!secret || globalThis.game?.user?.isGM);
  if (!partial) {
    control._sightlinesPartialDoor?.destroy({ children: true });
    delete control._sightlinesPartialDoor;
    return;
  }
  const pixi = globalThis.PIXI;
  if (!pixi?.Container || !pixi.Graphics || !pixi.Text || typeof control.addChild !== 'function') return;
  let badge = control._sightlinesPartialDoor;
  if (!badge || badge.destroyed) {
    badge = new pixi.Container();
    badge.eventMode = 'none';
    badge.interactiveChildren = false;
    badge.outline = badge.addChild(new pixi.Graphics());
    badge.label = badge.addChild(new pixi.Text('', {
      fontFamily: CANVAS_LABEL_FONT, fontSize: 12, fontWeight: '600', fill: CANVAS_SURFACE_COLORS.text,
      align: 'center',
    }));
    badge.label.anchor.set(0.5);
    control.addChild(badge);
    control._sightlinesPartialDoor = badge;
  }
  const scale = globalThis.canvas?.dimensions?.uiScale ?? 1;
  badge.label.text = `${Math.round(angle)}°`;
  badge.label.scale.set(scale);
  badge.label.position.set(20 * scale, 48 * scale);
  badge.outline.clear().lineStyle(1.5 * scale, CANVAS_SURFACE_COLORS.accent, 0.95)
    .drawRoundedRect(-2 * scale, -2 * scale, 44 * scale, 44 * scale, 5 * scale)
    .beginFill(CANVAS_SURFACE_COLORS.panel, 0.95).drawRoundedRect(2 * scale, 40 * scale, 36 * scale, 17 * scale, 4 * scale).endFill();
  // Added to the native control, so Foundry's visibility and zoom rules apply.
}

export async function wrapDoorControlDraw(wrapped, ...args) {
  const result = await wrapped(...args);
  refreshPartialDoorIndicator(this);
  return result;
}

export function registerPartialDoorIndicator() {
  const refresh = () => {
    for (const control of globalThis.canvas?.controls?.doors?.children ?? []) refreshPartialDoorIndicator(control);
  };
  globalThis.Hooks?.on?.('canvasReady', refresh);
  refresh();
}
