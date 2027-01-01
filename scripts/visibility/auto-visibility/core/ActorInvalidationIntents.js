/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

function tokenIdsFor(tokens = []) {
  return (tokens || []).map((token) => token.document.id);
}

export function actorVisibilityUpdated(document, changeData, { phase, tokens } = {}) {
  return {
    reason: 'actor-visibility-updated',
    document,
    changeData,
    metadata: {
      phase,
      tokenIds: tokenIdsFor(tokens),
    },
  };
}
