/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/**
 * Sneak Speed Service
 * - Applies a label-only "Sneaking" effect when Sneak starts (n          const effectData = {
            name: label,
            type: 'effect',
            img: 'icons/creatures/mammals/cat-hunched-glowing-red.webp',
            system: {
              slug: 'sneaking',
              rules: [],
              tokenIcon: { show: true },
              unidentified: false,
              // Keep duration flexible; we'll remove explicitly on restore
              duration: { value: -1, unit: 'unlimited', expiry: null, sustained: false },
              start: { value: game.time.worldTime },
              description: { value: 'Currently sneaking. Visual indication of active sneak status.' },
              level: { value: 0 },
              traits: { rarity: 'common', value: [] },
              source: { value: MODULE_ID },
            },
            flags: { 
              core: { sourceId: null }, 
              [MODULE_ID]: { sneakingEffect: true } 
            },
          }
 * - Removes that effect when Sneak ends
 * - Provides a helper to compute max Sneak distance (floor(base*multiplier))
 *
 * Notes:
 * - We no longer change system.attributes.speed.value during Sneak
 * - A legacy flag (sneak-original-walk-speed) may exist from previous versions and is cleared on restore
 */

import { MODULE_ID } from '../../constants.js';

const ORIGINAL_SPEED_FLAG = 'sneak-original-walk-speed';
const EFFECT_ID_FLAG = 'sneak-speed-effect-id';

// Mutex to prevent concurrent effect creation for the same actor
const _activeEffectCreation = new Set();

export class SneakSpeedService {
  /**
   * Resolve an Actor from a token or actor reference.
   * @param {Token|Actor} tokenOrActor
   * @returns {Actor|null}
   */
  static resolveActor(tokenOrActor) {
    if (!tokenOrActor) return null;
    // Token object with actor
    if (tokenOrActor.actor) return tokenOrActor.actor;
    // Token document
    if (tokenOrActor.document?.actor) return tokenOrActor.document.actor;
    // Already an actor
    if (tokenOrActor.system?.attributes) return tokenOrActor;
    return null;
  }

  /**
   * Back-compat shim: legacy API expected to halve speed unless a feat grants full speed.
   * New behavior: we don't change base speed; we apply a label-only effect to indicate Sneaking.
   * We now always create the Sneaking effect for visual indication, regardless of speed multiplier.
   * Only applies if AVS is enabled.
   * @param {Token|Actor} tokenOrActor
   */
  static async applySneakWalkSpeed(tokenOrActor) {
    try {
      const avsEnabled = game.settings?.get?.(MODULE_ID, 'autoVisibilityEnabled') ?? false;
      if (!avsEnabled) return;

      const actor = SneakSpeedService.resolveActor(tokenOrActor);
      if (!actor) {
        console.warn(
          'SF2e Sightlines | applySneakWalkSpeed: Could not resolve actor from',
          tokenOrActor,
        );
        return;
      }

      // Always apply a label-only effect to indicate Sneaking, regardless of speed multiplier
      await SneakSpeedService.applySneakStartEffect(actor);

      // Expose a debug function globally for manual clearing
      if (typeof window !== 'undefined') {
        window.clearSneakingEffectDebug = async () => {
          const controlled = canvas?.tokens?.controlled?.[0];
          if (controlled?.actor) {
            await SneakSpeedService.restoreSneakWalkSpeed(controlled);
          } else {
            console.warn('No token selected. Please select a token first.');
          }
        };
      }
    } catch (e) {
      console.error('SF2e Sightlines | applySneakWalkSpeed failed:', e);
      console.error('SF2e Sightlines | Stack trace:', e.stack);
    }
  }

  /**
   * Halve walking speed for the provided token/actor.
   * Prefers adding a PF2e effect (ActiveEffectLike multiply 0.5) so the sheet/UI updates properly.
   * Falls back to directly updating system.attributes.speed.value when effects aren't available.
   * Safe to call multiple times; will not stack.
   * Only operates if AVS is enabled.
   * @param {Token|Actor} tokenOrActor
   */
  static async applySneakStartEffect(tokenOrActor) {
    const avsEnabled = game.settings?.get?.(MODULE_ID, 'autoVisibilityEnabled') ?? false;
    if (!avsEnabled) return;

    const actor = SneakSpeedService.resolveActor(tokenOrActor);
    if (!actor) {
      console.warn(
        'SF2e Sightlines | applySneakStartEffect: Could not resolve actor from',
        tokenOrActor,
      );
      return;
    }

    // Check if effect creation is already in progress for this actor
    if (_activeEffectCreation.has(actor.id)) {
      return;
    }

    // Mark effect creation as in progress
    _activeEffectCreation.add(actor.id);

    try {
      // Check if sneaking effect already exists
      const existingEffectId = actor.getFlag?.(MODULE_ID, EFFECT_ID_FLAG);
      if (existingEffectId) {
        // Verify the effect actually exists on the actor
        const existingEffect =
          actor.items?.get?.(existingEffectId) ||
          actor.items?.find?.((i) => i.id === existingEffectId);
        if (existingEffect) {
          return; // Effect already applied
        } else {
          // Flag exists but effect is missing - clean up the flag
          await actor.unsetFlag(MODULE_ID, EFFECT_ID_FLAG);
          // Continue to create new effect
        }
      }

      // Also check for any existing sneaking effects by flag (backup check)
      const existingSneakEffect = actor.items?.find?.(
        (item) => item.type === 'effect' && item.flags?.[MODULE_ID]?.sneakingEffect === true,
      );
      if (existingSneakEffect) {
        await actor.setFlag(MODULE_ID, EFFECT_ID_FLAG, existingSneakEffect.id);
        return; // Effect already exists
      }

      const current = Number(actor.system?.movement?.speeds?.land?.value ?? 0);
      if (!Number.isFinite(current) || current <= 0) {
        return;
      }

      // Try to use a PF2e effect with ActiveEffectLike to multiply base speed by the calculated multiplier
      try {
        if (typeof actor.createEmbeddedDocuments === 'function') {
          // Build a helpful label that communicates the estimated max distance for this Sneak action
          const label = 'Sneaking';
          const effectData = {
            name: label,
            type: 'effect',
            img: 'icons/creatures/mammals/cat-hunched-glowing-red.webp',
            system: {
              rules: [],
              tokenIcon: { show: true },
              unidentified: false,
              // Keep duration flexible; we’ll remove explicitly on restore
              duration: { unit: 'unlimited' },
            },
            flags: { [MODULE_ID]: { sneakingEffect: true } },
          };

          const created = await actor.createEmbeddedDocuments('Item', [effectData]);
          const effect = Array.isArray(created) ? created[0] : null;

          if (effect?.id) {
            await actor.setFlag(MODULE_ID, EFFECT_ID_FLAG, effect.id);
            return; // Done via effect
          }
        }
      } catch (effectErr) {
        console.error('SF2e Sightlines | Could not create Sneak effect (continuing):', effectErr);
      }
    } catch (error) {
      console.error('SF2e Sightlines | Failed to apply sneak walk speed:', error);
    } finally {
      // Always clean up the mutex
      _activeEffectCreation.delete(actor.id);
    }
  }

  /**
   * Restore the original walking speed if it was halved by applySneakWalkSpeed.
   * Safe to call even if not applied.
   * Only operates if AVS is enabled.
   * @param {Token|Actor} tokenOrActor
   */
  static async restoreSneakWalkSpeed(tokenOrActor) {
    try {
      const avsEnabled = game.settings?.get?.(MODULE_ID, 'autoVisibilityEnabled') ?? false;
      if (!avsEnabled) return;

      const actor = SneakSpeedService.resolveActor(tokenOrActor);
      if (!actor) return;

      // Also check the token's direct actor in case of synthetic/unlinked tokens
      const tokenActor = tokenOrActor?.actor;
      const actorToUse = (tokenActor && tokenActor !== actor && tokenActor.items?.size > 0)
        ? tokenActor : actor;

      // Remove created effect if it exists
      try {
        const effectId = actorToUse.getFlag?.(MODULE_ID, EFFECT_ID_FLAG);
        // Use itemTypes.effect (PF2e) or fall back to items iteration
        const effects = actorToUse.itemTypes?.effect
          ?? [...(actorToUse.items?.values?.() ?? [])].filter(i => i.type === 'effect');

        if (effectId) {
          const effectExists = actorToUse.items?.get?.(effectId)
            || effects.find((i) => i.id === effectId);
          if (effectExists && typeof actorToUse.deleteEmbeddedDocuments === 'function') {
            await actorToUse.deleteEmbeddedDocuments('Item', [effectId]);
          }
          await actorToUse.unsetFlag(MODULE_ID, EFFECT_ID_FLAG);
        } else {
          const sneakEffect = effects.find(
            (item) => item.flags?.[MODULE_ID]?.sneakingEffect === true
          ) ?? effects.find(
            (item) => item.name === 'Sneaking'
          );
          if (sneakEffect && typeof actorToUse.deleteEmbeddedDocuments === 'function') {
            await actorToUse.deleteEmbeddedDocuments('Item', [sneakEffect.id]);
          }
        }
      } catch (e) {
        console.error('SF2e Sightlines | Failed removing sneak speed effect (continuing):', e);
      }
      // Clear legacy original speed flag if present (backward compatibility)
      const original = actorToUse.getFlag?.(MODULE_ID, ORIGINAL_SPEED_FLAG);
      if (original !== undefined && original !== null) {
        await actorToUse.unsetFlag(MODULE_ID, ORIGINAL_SPEED_FLAG);
      }
    } catch (error) {
      console.warn('SF2e Sightlines | Failed to restore sneak walk speed:', error);
    }
  }

  /**
   * Compute the maximum distance (in feet) a token can move with a single Sneak action,
   * considering speed multiplier (halved or full).
   * @param {Token|Actor} tokenOrActor
   * @returns {number} feet
   */
  static async getSneakMaxDistanceFeet(tokenOrActor) {
    const actor = SneakSpeedService.resolveActor(tokenOrActor);
    if (!actor) return 0;
    // Prefer original speed flag if present (so we don't double-apply the effect when Sneak is active)
    const original = actor.getFlag?.(MODULE_ID, ORIGINAL_SPEED_FLAG);
    const baseSpeed = Number(original ?? actor.system?.movement?.speeds?.land?.value ?? 0) || 0;
    if (baseSpeed <= 0) return 0;

    let multiplier = 0.5;
    try {
      const { FeatsHandler } = await import('./FeatsHandler.js');
      multiplier = FeatsHandler.getSneakSpeedMultiplier(actor) ?? 0.5;
    } catch { }

    // Round down to the nearest 5 feet of the grid
    return Math.floor((baseSpeed * multiplier) / 5) * 5;
  }
}

export default SneakSpeedService;
