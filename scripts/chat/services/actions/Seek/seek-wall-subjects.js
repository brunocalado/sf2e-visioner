/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID } from '../../../../constants.js';

export function buildHiddenWallSeekSubjects(walls, defaultWallDC) {
  return (walls || [])
    .filter((wall) => !!wall?.document?.getFlag?.(MODULE_ID, 'hiddenWall'))
    .map((wall) => {
      const dcOverride = Number(wall.document?.getFlag?.(MODULE_ID, 'stealthDC'));
      const dc = Number.isFinite(dcOverride) && dcOverride > 0 ? dcOverride : defaultWallDC;

      return { _isWall: true, _isHiddenWall: true, wall, dc };
    });
}

export function getSeekWallCurrentVisibility(actionData, subject) {
  try {
    const observerToken = actionData.actorToken || actionData.actor;
    const flagKey = subject?._isTile ? 'tiles' : 'walls';
    let map = observerToken?.document?.getFlag?.(MODULE_ID, flagKey) || {};

    if (!subject?._isTile && Object.keys(map).length === 0 && observerToken?.actor?.id) {
      const actorId = observerToken.actor.id;
      const allTokensOfSameActor = (canvas?.tokens?.placeables || []).filter(
        (token) => token.actor?.id === actorId,
      );

      for (const token of allTokensOfSameActor) {
        const tokenMap = token.document?.getFlag?.(MODULE_ID, flagKey) || {};
        if (Object.keys(tokenMap).length > 0) {
          map = tokenMap;
          break;
        }
      }
    }

    return map?.[subject.wall?.id] || 'hidden';
  } catch {
    return 'hidden';
  }
}

export async function buildSeekWallMetadata(subject) {
  if (!subject?._isWall) return {};

  try {
    const d = subject.wall?.document;
    const doorType = Number(d?.door) || 0;
    if (subject._isTile) {
      return {
        _isWall: true,
        _isTile: true,
        wall: subject.wall,
        wallId: subject.wall?.id,
        tileId: subject.wall?.id,
        wallIdentifier: d?.getFlag?.(MODULE_ID, 'tileIdentifier') || 'Hidden Tile',
        wallImg: d?.texture?.src || 'icons/svg/mystery-man.svg',
      };
    }
    const name =
      d?.getFlag?.(MODULE_ID, 'wallIdentifier') ||
      (doorType === 2 ? 'Hidden Secret Door' : doorType === 1 ? 'Hidden Door' : 'Hidden Wall');
    const { getWallImage } = await import('../../../../utils.js');

    return {
      _isWall: true,
      wall: subject.wall,
      wallId: subject.wall?.id,
      wallIdentifier: name,
      wallImg: getWallImage(doorType),
    };
  } catch {
    return {};
  }
}

export function calculateDistanceToWall(token, wall) {
  try {
    if (!token?.center || !wall?.center) return Infinity;

    const dx = token.center.x - wall.center.x;
    const dy = token.center.y - wall.center.y;
    const distance = Math.hypot(dx, dy);

    const gridSize = canvas?.grid?.size || 100;
    const unitDist = canvas?.scene?.grid?.distance || 5;
    return (distance / gridSize) * unitDist;
  } catch {
    return Infinity;
  }
}
