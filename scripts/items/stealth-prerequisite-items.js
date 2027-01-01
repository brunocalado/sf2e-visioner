/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID } from '../constants.js';
import { normalizeSlug, resolveActor } from '../utils/actor-features.js';

export const STEALTH_BYPASS_FLAG = 'stealthPrerequisiteBypass';

// Ability slug to { actions, minDistance, duration }. `minDistance` is how far, in feet, an observer
// must be for the ability to work against it.
export const STEALTH_PREREQUISITE_ITEMS = {
  'instinctive-camouflage': {
    actions: ['hide', 'sneak'],
    duration: { value: 10, unit: 'minutes' },
  },
  camouvisage: {
    actions: ['hide', 'sneak'],
    minDistance: 20,
    duration: { value: -1, unit: 'unlimited' },
  },
};

export function getItemSlug(item) {
  return normalizeSlug(item?.system?.slug ?? item?.slug ?? item?.name ?? '');
}

export function getStealthPrerequisiteItemConfig(item) {
  const slug = getItemSlug(item);
  const config = STEALTH_PREREQUISITE_ITEMS[slug];
  return config ? { slug, ...config } : null;
}

function getActorEffects(tokenOrActor) {
  const actor = resolveActor(tokenOrActor);
  return actor?.itemTypes?.effect ?? [];
}

function getBypass(effect) {
  return effect?.flags?.[MODULE_ID]?.[STEALTH_BYPASS_FLAG];
}

export function getStealthBypassEffects(tokenOrActor, action) {
  return getActorEffects(tokenOrActor).filter((effect) =>
    getBypass(effect)?.actions?.includes(action),
  );
}

/** `distance` is how far the observer is, in feet, or null when it is not known. */
export function hasStealthPrerequisiteBypass(tokenOrActor, action, distance = null) {
  return getStealthBypassEffects(tokenOrActor, action).some((effect) => {
    const { minDistance = 0 } = getBypass(effect);
    return minDistance === 0 || (distance !== null && distance >= minDistance);
  });
}

function getEffectSlug(itemSlug) {
  return `effect-sightlines-${itemSlug}`;
}

function getDescription({ minDistance }) {
  return minDistance
    ? game.i18n.format('SF2E_SIGHTLINES.STEALTH_PREREQ_ITEMS.DESCRIPTION_DISTANCE', {
        distance: minDistance,
      })
    : game.i18n.localize('SF2E_SIGHTLINES.STEALTH_PREREQ_ITEMS.DESCRIPTION');
}

export function buildStealthBypassEffectData(config, item) {
  const { actions, minDistance = 0, duration } = config;
  return {
    name: game.i18n.format('SF2E_SIGHTLINES.STEALTH_PREREQ_ITEMS.EFFECT_NAME', {
      item: item?.name ?? config.slug,
    }),
    type: 'effect',
    img: item?.img ?? 'icons/svg/mystery-man.svg',
    flags: {
      [MODULE_ID]: {
        [STEALTH_BYPASS_FLAG]: { actions: [...actions], minDistance },
        sourceItemSlug: config.slug,
      },
    },
    system: {
      slug: getEffectSlug(config.slug),
      description: { value: `<p>${getDescription(config)}</p>` },
      duration: {
        ...duration,
        expiry: duration.unit === 'unlimited' ? null : 'turn-start',
        sustained: false,
      },
      tokenIcon: { show: true },
    },
  };
}

async function removeExistingEffects(actor, config) {
  const slug = getEffectSlug(config.slug);
  const ids = getActorEffects(actor)
    .filter((effect) => normalizeSlug(effect?.system?.slug ?? effect?.slug ?? '') === slug)
    .map((effect) => effect.id);
  if (ids.length) await actor.deleteEmbeddedDocuments('Item', ids);
}

export async function applyStealthBypassEffect(actor, config, item) {
  if (!actor || !config) return false;
  await removeExistingEffects(actor, config);
  await actor.createEmbeddedDocuments('Item', [buildStealthBypassEffectData(config, item)]);
  return true;
}
