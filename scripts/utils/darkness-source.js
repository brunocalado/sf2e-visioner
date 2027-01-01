/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

export function getLightConfig(lightOrDocument) {
  return lightOrDocument?.document?.config ?? lightOrDocument?.config ?? lightOrDocument ?? {};
}

export function isDarknessSource(lightOrDocument) {
  const config = getLightConfig(lightOrDocument);
  return !!(
    lightOrDocument?.isDarknessSource ||
    config?.negative ||
    config?.darkness?.negative
  );
}
