/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/**
 * Combat-related hooks: reset encounter filter for open dialogs
 */

import { MODULE_ID } from '../constants.js';
import { updateCanvasPerception } from '../helpers/perception-refresh.js';
import { combatStartCoverService } from '../services/CombatStartCoverService.js';
import { encounterStealthInitiativeService } from '../services/EncounterStealthInitiativeService.js';

export function registerCombatHooks() {
  Hooks.on('combatStart', onCombatStart);
  Hooks.on('combatEnd', onCombatEnd);
  Hooks.on('updateCombat', onUpdateCombat);
  Hooks.on('updateCombatant', onUpdateCombatant);
  Hooks.on('deleteCombat', onDeleteCombat);
  Hooks.on('renderCombatTracker', onRenderCombatTracker);
  Hooks.on(`${MODULE_ID}.visibilityMapUpdated`, onVisibilityMapUpdated);
}

async function onCombatStart(combat) {
  resetEncounterFiltersInDialogs();
  await handleCombatStart(combat);
}

async function onCombatEnd(combat) {
  resetEncounterFiltersInDialogs();
  await encounterStealthInitiativeService.cleanupCombat(combat);
  await handleCombatEnd(combat);
}

async function onUpdateCombat(combat, updateData) {
  if (Object.prototype.hasOwnProperty.call(updateData, 'started') && updateData.started === false) {
    await encounterStealthInitiativeService.cleanupCombat(combat);
    await handleCombatEnd(combat);
    resetEncounterFiltersInDialogs();
  }

  const turnChanged = Object.prototype.hasOwnProperty.call(updateData, 'turn') || Object.prototype.hasOwnProperty.call(updateData, 'round');
  if (turnChanged) {
    handleTurnAdvance(combat);
    encounterStealthInitiativeService.scheduleTrackerVisibilityRefresh(combat);
  }
}

async function onUpdateCombatant(combatant, updateData) {
  const combat = combatant?.combat ?? combatant?.encounter ?? game.combat;

  if (!game.user?.isGM) {
    if (
      encounterStealthInitiativeService.isEnabled()
      && encounterStealthInitiativeService.isInitiativeRelevantUpdate(updateData)
    ) {
      encounterStealthInitiativeService.scheduleTrackerVisibilityRefresh(combat);
    }
    return;
  }

  await encounterStealthInitiativeService.handleCombatantInitiativeUpdate(combatant, updateData, combat);
}

async function onDeleteCombat(combat) {
  resetEncounterFiltersInDialogs();
  await encounterStealthInitiativeService.cleanupCombat(combat, { deleted: true });
  await handleCombatEnd(combat);
  // What the turns of this combat put on the button has nobody left to take it off
  const { default: indicator } = await import('../ui/OverrideValidationIndicator.js');
  indicator.hide(true);
}

function onRenderCombatTracker(tracker) {
  encounterStealthInitiativeService.scheduleTrackerVisibilityRefresh(tracker?.viewed ?? game.combat);
}

function onVisibilityMapUpdated() {
  encounterStealthInitiativeService.scheduleTrackerVisibilityRefresh(game.combat);
}

async function handleCombatStart(combat) {
  try {
    const avsOnlyInCombat = game.settings.get(MODULE_ID, 'avsOnlyInCombat');
    const shouldRunAvsStartRecalculation =
      avsOnlyInCombat &&
      game.user.isGM &&
      game.settings.get(MODULE_ID, 'autoVisibilityEnabled');

    if (shouldRunAvsStartRecalculation) {
      try {
        const { autoVisibilitySystem } = await import('../visibility/auto-visibility/index.js');

        let retries = 5;
        while (retries > 0) {
          const inCombat = !!(game.combat?.started && game.combat?.combatants?.size > 0);
          if (inCombat) {
            await autoVisibilitySystem.recalculateAllVisibility(true);
            break;
          }
          await new Promise(resolve => setTimeout(resolve, 100));
          retries--;
        }
      } catch (error) {
        console.error('SF2e Sightlines: Error recalculating visibility on combat start:', error);
      }
    }
  } catch (error) {
    console.error('SF2e Sightlines: Error setting up visibility recalculation on combat start:', error);
  }

  const combatTracker = combat ?? game.combat;
  await combatStartCoverService.applyCombatStartAutoCover(combatTracker);
  await encounterStealthInitiativeService.applyEncounterStartVisibility(combatTracker, {
    requireStarted: false,
  });
  await checkAvsOverrides();
}

let combatEndCleanupInProgress = false;

export async function handleCombatEnd(combat = null) {
  try {
    const deferredSeekManager = (await import('../chat/services/infra/DeferredSeekManager.js')).default;
    await deferredSeekManager.clearAll();
  } catch { }

  if (combatEndCleanupInProgress) {
    return;
  }

  combatEndCleanupInProgress = true;

  try {
    if (game.user?.isGM) {
      await combatStartCoverService.cleanupCombatCover(combat ?? game.combat);
    }
    const avsOnlyInCombat = game.settings.get(MODULE_ID, 'avsOnlyInCombat');
    if (!avsOnlyInCombat) {
      combatEndCleanupInProgress = false;
      return;
    }
    if (!game.user.isGM) {
      combatEndCleanupInProgress = false;
      return;
    }

    const combatTracker = combat || game.combat;
    if (!combatTracker) {
      combatEndCleanupInProgress = false;
      return;
    }

    const combatantTokens = new Set();
    for (const combatant of combatTracker.combatants) {
      if (combatant.tokenId) {
        combatantTokens.add(combatant.tokenId);
      }
    }

    let clearedCount = 0;
    const tokenUpdates = [];

    for (const tokenId of combatantTokens) {
      const token = canvas.tokens.get(tokenId);
      if (!token?.actor) continue;

      try {
        const currentFlags = token.document.flags?.[MODULE_ID];
        if (!currentFlags) continue;
        let tokenChanged = false;

        try {
          const effects = token.actor.itemTypes.effect;
          const visibilityEffects = effects.filter(
            (e) =>
              e.flags?.[MODULE_ID]?.isEphemeralOffGuard ||
              e.flags?.[MODULE_ID]?.aggregateOffGuard,
          );

          if (visibilityEffects.length > 0) {
            const ids = visibilityEffects.map((e) => e.id).filter((id) => !!id);
            if (ids.length > 0) {
              await token.actor.deleteEmbeddedDocuments('Item', ids, { render: false });
              tokenChanged = true;
            }
          }
        } catch {
          /* ignore individual effect clearing errors */
        }

        const update = { _id: token.document.id };
        if (currentFlags.visibilityV2) {
          update[`flags.${MODULE_ID}.visibilityV2`] = new foundry.data.operators.ForcedDeletion();
          tokenChanged = true;
        }

        if (currentFlags.detection) {
          update[`flags.${MODULE_ID}.detection`] = new foundry.data.operators.ForcedDeletion();
          tokenChanged = true;
        }

        if (Object.keys(update).length > 1) tokenUpdates.push(update);
        if (tokenChanged) clearedCount++;
      } catch (error) {
        console.error(`SF2e Sightlines: Error clearing flags for token ${token.document.name}:`, error);
      }
    }

    if (tokenUpdates.length > 0) {
      await canvas.scene?.updateEmbeddedDocuments?.('Token', tokenUpdates, {
        diff: false,
        render: false,
      });
    }

    if (clearedCount > 0) {
      await updateCanvasPerception({
        initializeVision: true,
        refreshLighting: true,
        refreshVision: true,
      });
    }

    if (clearedCount > 0) {
      ui.notifications.info(`SF2e Sightlines: Cleared flags on ${clearedCount} combatant tokens after combat.`);
    }
  } catch (error) {
    console.error('SF2e Sightlines: Error resetting flags after combat:', error);
  } finally {
    combatEndCleanupInProgress = false;
  }
}

function resetEncounterFiltersInDialogs() {
  const resetDialog = (ctorName) => {
    const dialogs = Object.values(ui.windows).filter((w) => w.constructor.name === ctorName);
    dialogs.forEach((dialog) => {
      if (!dialog.encounterOnly) return;
      dialog.encounterOnly = false;
      const checkbox = dialog.element?.querySelector('input[data-action="toggleEncounterFilter"]');
      if (checkbox) checkbox.checked = false;
      dialog.render({ force: true });
    });
  };
  resetDialog('HidePreviewDialog');
  resetDialog('SeekPreviewDialog');
  resetDialog('PointOutPreviewDialog');
}

async function handleTurnAdvance(combat) {
  try {
    const prevToken = combat?.previous?.tokenId;
    if (prevToken) {
      const deferredSeekManager = (await import('../chat/services/infra/DeferredSeekManager.js')).default;
      await deferredSeekManager.clearDeferredForToken(prevToken);
    }
  } catch { }

  try {
    const current = combat?.combatant?.actor;
    if (!current) return;

    const actor = current;
    const flag = actor?.getFlag?.(MODULE_ID, 'echolocation');
    if (flag?.active) {
      const shouldExpire = !flag.expiresOnTurnOf || flag.expiresOnTurnOf === (actor.uuid || actor.id);
      if (shouldExpire) {
        await actor.unsetFlag(MODULE_ID, 'echolocation');
        try {
          (await import('../visibility/auto-visibility/PerceptionManager.js')).optimizedPerceptionManager.refreshPerception();
        } catch { }
      }
    }
  } catch { /* ignore */ }

  await checkAvsOverrides();
}

export async function checkAvsOverrides() {
  if (!game.user?.isGM) return;
  if (!game.combat?.combatants?.size) return;

  try {
    const autoVisibilityEnabled = game.settings.get(MODULE_ID, 'autoVisibilityEnabled');
    if (!autoVisibilityEnabled) return;

    const avsOverrideValidationOnTurnChange = game.settings.get(MODULE_ID, 'avsOverrideValidationOnTurnChange');
    if (!avsOverrideValidationOnTurnChange) return;
  } catch {
    return;
  }


  try {
    const { optimizedVisibilityCalculator } = await import('../visibility/auto-visibility/VisibilityCalculator.js');
    const { getCoverForReview, overrideNeedsReview } = await import(
      '../visibility/auto-visibility/core/OverrideValidationManager.js'
    );
    const { api } = await import('../api.js');
    const overrideMap = new Map();
    const tokensWithOverrides = [];

    for (const combatant of game.combat.combatants) {
      const token = canvas.tokens?.get?.(combatant.tokenId);
      if (!token) continue;

      if (api.hasAVSOverrides(token)) {
        tokensWithOverrides.push(token);
        const overrides = api.getAVSOverrides(token);

        for (const override of overrides) {
          const key = `${override.observerId}-${override.targetId}`;
          if (overrideMap.has(key)) continue;

          const observer = canvas.tokens?.get(override.observerId);
          const target = canvas.tokens?.get(override.targetId);
          if (observer && target) {
            try {
              const currentVis = await optimizedVisibilityCalculator.calculateVisibilityWithoutOverrides(observer, target);
              override.currentVisibility = currentVis;

              const { CoverDetector } = await import('../cover/auto-cover/CoverDetector.js');
              const coverDetector = new CoverDetector();
              const observerPos = {
                x: observer.document.x + (observer.document.width * canvas.grid.size) / 2,
                y: observer.document.y + (observer.document.height * canvas.grid.size) / 2,
                elevation: observer.document.elevation || 0
              };
              override.currentCover = getCoverForReview(override, {
                observer,
                target,
                observerPosition: observerPos,
                coverDetector,
              });
            } catch (err) {
              console.warn(`Failed to calculate visibility for ${override.observerName} → ${override.targetName}:`, err);
            }
          }

          overrideMap.set(key, override);
        }
      }
    }

    const { default: indicator } = await import('../ui/OverrideValidationIndicator.js');
    const overridesToReview = [];
    const settled = [];

    for (const override of overrideMap.values()) {
      const target = canvas.tokens?.get?.(override.targetId);
      const flagKey = `avs-override-from-${override.observerId}`;
      const stillPersisted = !!target?.document?.getFlag?.(MODULE_ID, flagKey);
      if (!stillPersisted) {
        indicator.removeOverridePair(override.observerId, override.targetId);
        continue;
      }
      const needsReview = overrideNeedsReview(override, {
        currentVisibility: override.currentVisibility,
        currentCover: override.currentCover,
        observer: canvas.tokens?.get?.(override.observerId),
        target,
      });
      if (needsReview) overridesToReview.push(override);
      else settled.push(override);
    }

    if (overridesToReview.length > 0) {
      indicator.dropPairs(settled);
      indicator.show(overridesToReview, '', null, { isTurnChange: true });
    } else {
      indicator.hide(true);
    }
  } catch (e) {
    console.error('SF2e Sightlines | Error checking AVS overrides on turn change:', e);
  }
}
