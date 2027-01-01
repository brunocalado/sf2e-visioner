/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/**
 * Utilities to ping a token's center for GM clarity.
 */

export function pingTokenCenter(token, label = '') {
  try {
    if (!token) return;
    const point = token.center || {
      x: token.x + (token.w ?? token.width * canvas.grid.size) / 2,
      y: token.y + (token.h ?? token.height * canvas.grid.size) / 2,
    };
    canvas.ping(point, {
      color: game.user?.color,
      name: label || game.user?.name || 'Ping',
    });
  } catch (_) {}
}
