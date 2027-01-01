/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/**
 * Sneak Dialog Service - Handles dialog preparation and UI logic for sneak actions
 * Separated from SneakActionHandler to reduce class size and improve maintainability
 */

import { MODULE_ID, SNEAK_FLAGS } from '../../../constants.js';
import autoCoverSystem from '../../../cover/auto-cover/AutoCoverSystem.js';
import { getVisibilityBetween } from '../../../utils.js';
import { overrideToDisplayVisibility } from '../../../visibility/perception-profile.js';
import { measureSneakCover } from '../../dialogs/Sneak/sneak-cover-bonus.js';
import { SneakPreviewDialog } from '../../dialogs/SneakPreviewDialog.js';
import { getPairOverride } from '../infra/pair-control.js';

/** The state an override holds for the pair before the Sneak, or null when nothing overrides it. */
function getHeldOverrideState(observer, token) {
  const override = getPairOverride(observer, token);
  return override && override.coverOnly !== true ? overrideToDisplayVisibility(override) : null;
}

export class SneakDialogService {
  /**
   * Starts the sneak action by capturing initial states and hiding the token
   * @param {Object} actionData - Action data from the message
   * @param {Object} button - Button element (optional)
   */
  async startSneak(actionData, _button) {
    try {
      // Get the sneaking token from actionData - handle both token objects and IDs
      let token = null;

      // First, try to get token directly from actionData.actor if it's already a token
      if (actionData.actor?.document?.id) {
        token = actionData.actor;
      }
      // If actionData.actor has an ID, look up the token by actor ID
      else if (actionData.actor?.id && canvas?.tokens?.placeables) {
        token = canvas.tokens.placeables.find((t) => t.actor?.id === actionData.actor.id);
      }
      // Fallback: try to get from message context
      else if (actionData.message?.speaker?.token) {
        const tokenId = actionData.message.speaker.token;
        token = canvas?.tokens?.placeables?.find((t) => t.id === tokenId);
      }

      if (!token) {
        console.error(
          'SF2e Sightlines | Cannot start sneak - token not found in actionData:',
          actionData,
        );
        return;
      }

      // Permission: Only the GM or the token's owner can start sneak
      try {
        const isOwner =
          !!token?.isOwner ||
          !!token?.actor?.ownership?.[game.userId] ||
          !!token?.document?.isOwner;
        if (!game.user.isGM && !isOwner) {
          const { notify } = await import('../infra/notifications.js');
          notify.warn("You don't have permission to start Sneak for this token.");
          return;
        }
      } catch { }

      // Get message and messageId from actionData
      const messageId = actionData.messageId || actionData.message?.id;
      const message = messageId ? game.messages.get(messageId) : null;

      // Check system availability by checking if systems are enabled
      const avsEnabled = game.settings.get(MODULE_ID, 'autoVisibilityEnabled') ?? false;
      const autoCoverEnabled = autoCoverSystem?.isEnabled?.() ?? false;

      // Capture current visibility and cover states from all observer tokens
      const startStates = {};

      // Remove waiting-for-sneak-start effect (if present) and unlock token before proceeding
      // Only if AVS is enabled
      if (avsEnabled) {
        try {
          const actor = token?.actor;
          if (actor) {
            const waiting = actor.itemTypes?.effect?.find?.(
              (e) => e?.system?.slug === 'waiting-for-sneak-start',
            );
            if (waiting) {
              try {
                await actor.deleteEmbeddedDocuments('Item', [waiting.id]);
              } catch (e) {
                console.warn('SF2e Sightlines | Failed to remove waiting-for-sneak-start effect:', e);
              }
            }
          }
          try {
            const tokenObj = canvas.tokens.get(token.id);
            if (tokenObj) tokenObj.locked = false;
          } catch { }
          // Clear waiting flag so movement is allowed
          try {
            await token.document.unsetFlag(MODULE_ID, 'waitingSneak');
          } catch { }
        } catch (cleanupErr) {
          console.warn('SF2e Sightlines | Cleanup waiting effect failed:', cleanupErr);
        }
      }

      // Get all potential observer tokens (non-allied tokens). Include Foundry-hidden; UI handles visual filtering.
      const observerTokens = canvas.tokens.placeables.filter((t) => t.id !== token.id && t.actor);

      // Capture state from each observer's perspective
      for (const observer of observerTokens) {
        try {
          let visibilityState;
          const coverState = measureSneakCover(observer, token);

          // Use fresh visibility calculation that accounts for darkvision for start positions
          if (avsEnabled) {
            try {
              const { optimizedVisibilityCalculator } = await import(
                '../../../visibility/auto-visibility/index.js'
              );
              visibilityState = await optimizedVisibilityCalculator.calculateVisibility(
                observer,
                token,
              );
            } catch (error) {
              console.warn(
                `SF2e Sightlines | Failed fresh visibility calculation, using stored state:`,
                error,
              );
              visibilityState = getVisibilityBetween(observer, token) || 'observed';
            }
          } else {
            // Use manual/Foundry visibility detection
            // canObserve is a method on TokenDocument, accessed via observer.document
            try {
              visibilityState = observer.document.canObserve?.(token.document) ? 'observed' : 'hidden';
            } catch {
              // Fallback if canObserve is not available
              visibilityState = 'observed';
            }
          }

          startStates[observer.id] = {
            observerName: observer.name,
            observerId: observer.id,
            visibility: visibilityState,
            overrideState: getHeldOverrideState(observer, token),
            cover: coverState,
            timestamp: Date.now(),
            // Store which systems were used for capture
            capturedWith: {
              avs: avsEnabled,
              autoCover: autoCoverEnabled,
            },
          };
        } catch (error) {
          console.warn(
            `SF2e Sightlines | Failed to capture start state for ${observer.name}:`,
            error,
          );
          startStates[observer.id] = {
            observerName: observer.name,
            observerId: observer.id,
            visibility: 'observed',
            overrideState: getHeldOverrideState(observer, token),
            cover: 'none',
            timestamp: Date.now(),
            capturedWith: {
              avs: avsEnabled,
              autoCover: autoCoverEnabled,
            },
          };
        }
      }

      // Store states in message flags instead of position
      if (message) {
        await message.setFlag(MODULE_ID, 'sneakStartStates', startStates);
      }

      // NEW: Capture and store the sneaking token's starting position when Start Sneak is pressed
      try {
        if (message && token) {
          const cx = token?.center?.x;
          const cy = token?.center?.y;
          const pos = {
            x: typeof token.x === 'number' ? token.x : token?.document?.x,
            y: typeof token.y === 'number' ? token.y : token?.document?.y,
            center: typeof cx === 'number' && typeof cy === 'number' ? { x: cx, y: cy } : undefined,
            elevation: token?.document?.elevation || 0,
            tokenId: token?.id,
            tokenName: token?.name,
            timestamp: Date.now(),
          };
          await message.setFlag(MODULE_ID, 'sneakStartPosition', pos);
          // Mirror into actionData for immediate consumers
          actionData.storedStartPosition = pos;
        }
      } catch (posErr) {
        console.warn('SF2e Sightlines | Failed to store sneak start position:', posErr);
      }

      // Set sneak flag on the token to indicate it's currently sneaking (only if AVS enabled)
      if (avsEnabled) {
        await token.document.setFlag(MODULE_ID, SNEAK_FLAGS.SNEAK_ACTIVE, true);
      }

      // Apply speed halving while sneaking
      try {
        const { SneakSpeedService } = await import('../SneakSpeedService.js');
        await SneakSpeedService.applySneakStartEffect(token);
      } catch (speedErr) {
        console.warn('SF2e Sightlines | Failed to apply sneak walk speed:', speedErr);
      }

      // Store start states in message flags for persistence
      if (message) {
        try {
          await message.setFlag(MODULE_ID, 'startStates', startStates);
        } catch (error) {
          console.warn('SF2e Sightlines | Failed to store start states in message flags:', error);
        }
      }

      // Refresh the UI to show "Open Results" button instead of "Start Sneak"
      try {
        // Panel container class is 'sf2e-sightlines-automation-panel'
        const parent = _button?.closest?.('.sf2e-sightlines-automation-panel');
        if (parent && messageId) {
          const message = game.messages.get(messageId);
          const html = parent.closest('[data-message-id]:not(.sf2e-sightlines-automation-panel)');
          if (message && html) {
            parent.remove();

            // Re-inject the UI with updated actionData that includes the message
            const { injectAutomationUI } = await import('../ui/ui-injector.js');
            const updatedActionData = { ...actionData, message };
            injectAutomationUI(message, html, updatedActionData);
          }
        }
      } catch (refreshError) {
        console.warn('SF2e Sightlines | Failed to refresh UI after starting sneak:', refreshError);
      }
    } catch (error) {
      console.error('SF2e Sightlines | Error starting sneak:', error);
      const { notify } = await import('../infra/notifications.js');
      notify.error('Failed to start sneak - see console for details');
    }
  }

  /**
   * Opens the sneak results dialog for preview and application
   * @param {Object} actionData - Action data from the message
   * @param {Object} button - Button element (optional)
   */
  static async openSneakResults(actionData) {
    try {
      // Mark this flow as preview-only to avoid side effects (like setting sneak-active)
      // Sneak session will be created for caching/processing, but without setting flags
      actionData = { ...actionData, previewOnly: true };
      // Get the token and message
      const messageId = actionData.messageId || actionData.message?.id;
      const message = game.messages.get(messageId);

      // Extract token ID from stored sneak start position (most reliable)
      const storedStartPosition = message?.flags?.[MODULE_ID]?.sneakStartPosition;
      let tokenId = storedStartPosition?.tokenId;

      // Fallback to actionData if no stored position
      if (!tokenId && actionData.actor) {
        if (typeof actionData.actor === 'string') {
          // If it's a string, it might be a token ID
          tokenId = actionData.actor;
        } else if (actionData.actor.id) {
          // actionData.actor is a token object with ID
          tokenId = actionData.actor.id;
        }
      }

      // Final fallback to direct tokenId property
      tokenId = tokenId || actionData.tokenId;

      // Find the token by ID
      const token = canvas.tokens.placeables.find((t) => t.id === tokenId);
      if (!token) {
        console.error(
          'SF2e Sightlines | Cannot open sneak results - token not found for ID:',
          tokenId,
        );
        console.error(
          'SF2e Sightlines | Available token IDs:',
          canvas.tokens.placeables.map((t) => t.id),
        );
        return;
      }

      // Get the stored start states from message flags
      const startStates = message?.flags?.[MODULE_ID]?.sneakStartStates;

      if (!startStates || Object.keys(startStates).length === 0) {
        console.error(
          'SF2e Sightlines | Cannot open sneak results - no start states found in message flags',
        );
        const { notify } = await import('../infra/notifications.js');
        notify.error('No sneak start states found - please use "Start Sneak" first');
        return;
      }

      // Generate fresh outcomes using the sneak action handler to calculate end positions
      const { SneakActionHandler } = await import('../actions/SneakAction.js');
      const sneakHandler = new SneakActionHandler();

      // Update actionData to use the correctly resolved token to prevent token resolution inconsistencies
      const correctedActionData = {
        ...actionData,
        actor: token, // Use the specific token we resolved, not the generic actor reference
        actorToken: token, // Also set actorToken for compatibility
        sneakingToken: token, // And sneakingToken for extra safety
      };

      // Discover current subjects (observers)
      const subjects = await sneakHandler.discoverSubjects(correctedActionData);

      // Calculate outcomes with current (end) positions and inject start states
      const outcomes = await Promise.all(
        subjects.map(async (subject) => {
          const outcome = await sneakHandler.analyzeOutcome(correctedActionData, subject);

          // Inject correct start state from stored start states
          const observerId = subject.document.id;
          const startState = startStates[observerId];

          if (startState && outcome.positionTransition) {
            // Override the start position with the correct visibility from start states
            outcome.positionTransition.startPosition.avsVisibility = startState.visibility;
            outcome.positionTransition.startPosition.coverState = startState.cover;
          }

          return outcome;
        }),
      );

      // Filter to only changed outcomes
      const changes = outcomes.filter((outcome) => outcome && outcome.changed);

      // Create the sneak preview dialog with proper outcomes
      const dialog = new SneakPreviewDialog(token, outcomes, changes, {
        startStates,
        message,
        actionData,
      });
      await dialog.render(true);
    } catch (error) {
      console.error('SF2e Sightlines | Error opening sneak results dialog:', error);
      const { notify } = await import('../infra/notifications.js');
      notify.error('Failed to open sneak results dialog - see console for details');
    }
  }

  /**
   * Manually initialize visibility for already sneaking tokens
   * This is useful when a token is already sneaking but the visibility map wasn't properly initialized
   */
  static async initializeSneakVisibility(tokenId) {
    try {
      const token = canvas.tokens.get(tokenId);
      if (!token) {
        console.warn('SF2e Sightlines | Token not found:', tokenId);
        return;
      }

      const isSneaking = token.document.getFlag(MODULE_ID, 'sneak-active');
      if (!isSneaking) {
        return;
      }
    } catch (error) {
      console.error('SF2e Sightlines | Error initializing sneak visibility:', error);
    }
  }

  /**
   * Initialize visibility for all currently sneaking tokens
   * This should be called when the module loads to fix already sneaking tokens
   */
  static async initializeAllSneakingTokens() {
    try {
      const sneakingTokens = canvas.tokens.placeables.filter((token) =>
        token.document.getFlag(MODULE_ID, 'sneak-active'),
      );

      for (const token of sneakingTokens) {
        await this.initializeSneakVisibility(token.id);
      }
    } catch (error) {
      console.error('SF2e Sightlines | Error initializing sneaking tokens:', error);
    }
  }
}
