/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

async function defaultCaptureRollTimePosition(message) {
  const { captureRollTimePosition } = await import('./position-capture-service.js');
  return captureRollTimePosition(message);
}

export async function handlePreCreateChatMessage(
  message,
  {
    captureRollTimePosition = defaultCaptureRollTimePosition,
    warn = console.warn,
  } = {},
) {
  let positionCaptured = true;

  try {
    await captureRollTimePosition(message);
  } catch (error) {
    positionCaptured = false;
    warn('SF2e Sightlines | Failed to capture roll-time position:', error);
  }

  return { positionCaptured };
}
