/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID, SYSTEM_ID } from '../constants.js';
import { isPrimaryGM } from '../services/gm-election.js';

const SMOKE = 'smoke';
const MIST = 'mist';

// Areas whose whole effect is concealment, in and out. The tag lets a rule element ignore one kind.
const CONCEALING_AREAS = {
  'smoke-grenade-commercial': SMOKE,
  'smoke-grenade-tactical': SMOKE,
  'smoke-grenade-advanced': SMOKE,
  'smoke-grenade-superior': SMOKE,
  'smoke-grenade-elite': SMOKE,
  'smoke-grenade-ultimate': SMOKE,
  'smoke-grenade-paragon': SMOKE,
  'vent-gas': SMOKE,
  'veil-of-ink': 'ink',
  mist: MIST,
  'moisture-harvester': MIST,
};

export function registerConcealingAreas() {
  Hooks.on('createRegion', async (region) => {
    if (!isPrimaryGM()) return;
    const origin = region.flags?.[SYSTEM_ID]?.origin;
    // An area placed from a link in a description names its item only by UUID.
    const slug =
      origin?.slug ?? (origin?.uuid ? fromUuidSync(origin.uuid, { strict: false })?.slug : null);
    const tag = CONCEALING_AREAS[slug];
    const type = `${MODULE_ID}.Sf2eSightlinesConcealment`;
    if (!tag || region.behaviors.some((b) => b.type === type)) return;
    await region.createEmbeddedDocuments('RegionBehavior', [
      { type, name: region.name, system: { enabled: true, sourceTags: tag } },
    ]);
  });
}
