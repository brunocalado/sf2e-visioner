/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/**
 * AutoCoverHooks.js
 * Registers and manages hooks for the auto-cover system
 */

import { MODULE_ID, SYSTEM_ID } from '../../constants.js';
import { combatStartCoverService } from '../../services/CombatStartCoverService.js';
import { encounterStealthInitiativeService } from '../../services/EncounterStealthInitiativeService.js';
import { withRollContextVisibilityOverride } from '../../services/roll-context-visibility-override.js';
import autoCoverSystem from './AutoCoverSystem.js';
import coverUIManager from './CoverUIManager.js';
import templateManager from './TemplateManager.js';
import attackRollUseCase from './usecases/AttackRollUseCase.js';
import savingThrowUseCase from './usecases/SavingThrowUseCase.js';
import stealthCheckUseCase from './usecases/StealthCheckUseCase.js';

export class AutoCoverHooks {
  /**
   * Static flag to track if wrappers have been registered
   * Prevents duplicate registration errors
   * @static
   * @type {boolean}
   * @private
   */

  constructor() {
    this.autoCoverSystem = autoCoverSystem;

    // Initialize use cases - all singletons
    this.attackRollUseCase = attackRollUseCase;
    this.savingThrowUseCase = savingThrowUseCase;
    this.stealthCheckUseCase = stealthCheckUseCase;

    // Initialize UI manager
    this.coverUIManager = coverUIManager;
    this.templateManager = templateManager;
  }

  /**
   * Get the CoverUIManager instance
   * @returns {CoverUIManager}
   */
  getCoverUIManager() {
    return this.coverUIManager;
  }

  /**
   * Get the StealthCheckUseCase instance
   * @returns {StealthCheckUseCase}
   */
  getStealthCheckUseCase() {
    return this.stealthCheckUseCase;
  }

  /**
   * Track whether hooks have been registered
   * @private
   * @static
   */
  static _hooksRegistered = false;

  /**
   * Register all hooks for auto-cover functionality
   * @static
   */
  static registerHooks() {
    // Prevent duplicate registration
    if (AutoCoverHooks._hooksRegistered) {
      return;
    }

    AutoCoverHooks._hooksRegistered = true;

    initializeHooks(autoCoverSystem);

    // Helper function to set up hooks with an instance
    function initializeHooks(system) {
      if (!system) {
        console.error('SF2e Sightlines | Failed to register hooks: Auto-cover system not found');
        return;
      }

      const instance = new AutoCoverHooks(system);

      // Core message hooks
      Hooks.on('preCreateChatMessage', instance.onPreCreateChatMessage.bind(instance));

      Hooks.on('renderChatMessageHTML', (message, html) => {
        instance.hideSecretInitiativeCard(message, html);
        return instance.onRenderChatMessage.bind(instance)(message, html);
      });

      // Dialog hooks
      Hooks.on('renderCheckModifiersDialog', instance.onRenderCheckModifiersDialog.bind(instance));

      // Token hooks
      Hooks.on('updateToken', instance.onUpdateToken.bind(instance));

      // Area hooks
      Hooks.on('createRegion', instance.onCreateRegion.bind(instance));
      Hooks.on('updateRegion', instance.onUpdateRegion.bind(instance));
      Hooks.on('deleteRegion', instance.onDeleteRegion.bind(instance));

      // System hooks
      Hooks.on('pf2e.systemReady', instance.onSystemReady.bind(instance));

      return instance;
    }
  } /**
   * Handle preCreateChatMessage hook
   * @param {Object} doc - Chat message document
   * @param {Object} data - Chat message data
   * @returns {Promise}
   */
  async onPreCreateChatMessage(doc, data) {
    try {
      // Skip if auto-cover is disabled
      if (!this.autoCoverSystem.isEnabled()) return;

      // Get context info from message
      const ctx = data?.flags?.[SYSTEM_ID]?.context || {};

      // Skip if no tokens canvas
      const tokens = canvas?.tokens;
      if (!tokens?.get) return;

      // Find the appropriate use case for this context
      const useCase = this._getUseCaseForContext(ctx);
      if (!useCase) return;

      // Handle the message with the appropriate use case
      await useCase.handlePreCreateChatMessage(data, doc);
    } catch (error) {
      console.error('SF2e Sightlines | Error in onPreCreateChatMessage:', error);
    }
  }

  /**
   * Handle renderChatMessageHTML hook
   * @param {Object} message - Chat message
   * @returns {Promise}
   */
  async onRenderChatMessage(message, html) {
    try {
      // Skip if auto-cover is disabled
      if (!this.autoCoverSystem.isEnabled()) {
        return;
      }

      const data = message?.toObject?.() || {};

      // Find the appropriate use case for this context
      const ctx = data?.flags?.[SYSTEM_ID]?.context || {};

      const useCase = this._getUseCaseForContext(ctx);

      if (!useCase) {
        return;
      }

      // Call the use case's render method
      await useCase.handleRenderChatMessage(message, html);
    } catch (error) {
      console.error('SF2e Sightlines | Error in onRenderChatMessage:', error);
    }
  }

  /**
   * Foundry leaves "The GM privately rolled some dice" in the players' chat for a roll sent to the
   * GM. For a creature the players have not noticed, that line already says it is there.
   * @param {ChatMessage} message - Chat message
   * @param {HTMLElement} html - The message's element
   */
  hideSecretInitiativeCard(message, html) {
    if (message.isContentVisible !== false) return;
    const context = message.flags?.[SYSTEM_ID]?.context;
    // Not the `hidden` attribute: the system's own display rule for chat cards wins over it.
    if (this.#isHiddenEnemyInitiative(context, message.speakerActor)) html.style.display = 'none';
  }

  /**
   * Handle renderCheckModifiersDialog hook
   * @param {Object} dialog - Check modifiers dialog
   * @param {JQuery} html - Dialog HTML. The system's dialog is a v1 application, whose hook
   *   passes jQuery; everything past this point takes the element.
   * @returns {Promise}
   */
  async onRenderCheckModifiersDialog(dialog, html) {
    try {
      // Skip if auto-cover is disabled
      if (!this.autoCoverSystem.isEnabled()) {
        return;
      }

      const ctx = dialog?.context ?? {};

      // Find the appropriate use case for this context
      const useCase = this._getUseCaseForContext(ctx);

      if (!useCase) {
        return;
      }

      // Handle the dialog with the appropriate use case
      await useCase.handleCheckDialog(dialog, html[0]);
    } catch (error) {
      console.error('SF2e Sightlines | Error in onRenderCheckModifiersDialog:', error);
    }
  }

  /**
   * Handle updateToken hook
   * @param {Object} tokenDoc - Token document
   * @param {Object} changes - Changes made to the token
   * @returns {Promise}
   */
  async onUpdateToken(tokenDoc, changes) {
    try {
      // Existing cover must expire even when automatic detection has been disabled.
      // The GM receives player movement updates and owns the affected documents.
      if (!game.user?.isGM) return;

      // Check if this is a position/size/rotation update
      if (!this._isPositionUpdate(changes)) return;

      const tokenId = tokenDoc?.id;
      if (!tokenId) return;
      combatStartCoverService.invalidateTokenCover(tokenId);

      const token = canvas?.tokens?.get?.(tokenId);
      if (token?.actor) {
        try {
          const { requestTakeCoverExpirationForToken } = await import(
            '../../chat/services/take-cover-expiration-service.js'
          );
          await requestTakeCoverExpirationForToken(token, 'movement');
        } catch {}
      }

      // Clean up cover for token
      await this._cleanupCoverForMovedToken(tokenId);
    } catch (error) {
      console.error('SF2e Sightlines | Error in onUpdateToken:', error);
    }
  }

  /**
   * Check if changes include position/size/rotation updates
   * @param {Object} changes - Changes object
   * @returns {boolean}
   * @private
   */
  _isPositionUpdate(changes) {
    return (
      'x' in changes ||
      'y' in changes ||
      'elevation' in changes ||
      'width' in changes ||
      'height' in changes ||
      'rotation' in changes
    );
  }

  /**
   * Clean up cover for a moved token
   * @param {string} tokenId - Token ID
   * @returns {Promise}
   * @private
   */
  async _cleanupCoverForMovedToken(tokenId) {
    // Get all active pairs involving this token
    const pairs = this.autoCoverSystem.getActivePairsInvolving(tokenId);

    const tokens = canvas?.tokens;
    if (!tokens?.get) return;

    // Clear cover for all active pairs
    for (const pair of pairs) {
      const attacker = tokens.get(pair.attackerId);
      const target = tokens.get(pair.targetId);
      if (!attacker || !target) continue;

      // Movement should clear any pre-applied cover
      await this.autoCoverSystem.cleanupCover(attacker, target);
    }
    await this.autoCoverSystem.revalidateLesserCover();
  }

  /**
   * Handle createRegion hook
   * @param {RegionDocument} region - Created region
   * @param {Object} options - Creation options
   * @param {string} userId - User ID who created the region
   */
  onCreateRegion(region, options, userId) {
    this.templateManager.onCreateRegion(region, options, userId);
  }

  /**
   * Handle updateRegion hook
   * @param {RegionDocument} region - Updated region
   * @param {Object} changes - Changes made
   */
  onUpdateRegion(region, changes) {
    this.templateManager.onUpdateRegion(region, changes);
  }

  /**
   * Handle deleteRegion hook
   * @param {RegionDocument} region - Deleted region
   */
  onDeleteRegion(region) {
    this.templateManager.onDeleteRegion(region);
  }

  /**
   * Handle systemReady hook
   */
  onSystemReady() {
    // The system offers no hook that runs before a check and can add a modifier to it.
    const hooks = this;
    const roll = game.pf2e.Check.roll;
    game.pf2e.Check.roll = function (...args) {
      return hooks._wrapCheckRoll((...a) => roll.apply(this, a), ...args);
    };
  }

  /**
   * Wrapper for Check.roll
   * @param {Function} wrapped - Original function
   * @param {Object} check - Check object
   * @param {Object} context - Context object
   * @param {Event} event - Event object
   * @param {Function} callback - Callback function
   * @returns {Promise}
   * @private
   */
  async _wrapCheckRoll(wrapped, check, context = {}, event = null, callback) {
    // This card would tell the players about a creature the setting is about to hide from them.
    if (this.#isHiddenEnemyInitiative(context)) context.messageMode = 'gm';

    return withRollContextVisibilityOverride(context, async () => {
      try {
        // Skip cover handling if auto-cover is disabled. Contextual visibility still applies.
        if (this.autoCoverSystem.isEnabled()) {
          await this._getUseCaseForContext(context)?.handleCheckRoll(check, context, event);
        }
      } catch (error) {
        console.error('SF2e Sightlines | Error in Check.roll wrapper:', error);
      }

      // Outside the try: a roll that fails must not be rolled again
      return await wrapped(check, context, event, callback);
    });
  }

  /**
   * Whether this is the Stealth initiative of a creature the players are not meant to know about.
   * One that fails to hide counts too: the roll comes before the comparison, and a card that is
   * public only on a failure would say which creatures succeeded.
   * @param {Object} context - Check context, or the copy of it a chat message keeps
   * @param {Actor} actor - Who rolled; a message's context holds only the id
   * @returns {boolean}
   */
  #isHiddenEnemyInitiative(context, actor = context?.actor) {
    // This runs before every check in the game, so nothing here may stop the roll.
    try {
      return (
        encounterStealthInitiativeService.isEnabled() &&
        context?.type === 'initiative' &&
        this._isStealthContext(context) &&
        encounterStealthInitiativeService.isHiddenEnemy(actor)
      );
    } catch (error) {
      console.error('SF2e Sightlines | Could not tell whether an initiative roll is secret:', error);
      return false;
    }
  }

  /**
   * Get the appropriate use case for a given context
   * @param {Object} ctx - Context object
   * @returns {Object|null} - Use case object or null
   * @private
   */
  _getUseCaseForContext(ctx) {
    if (!ctx) {
      return null;
    }

    const options = Array.from(ctx.options || []);

    // Check for attack context
    if (this._isAttackContext(ctx)) {
      return this.attackRollUseCase;
    }

    // Check for saving throw context
    if (ctx.type === 'saving-throw') {
      const domains = Array.from(ctx.domains || []);
      const isReflex =
        ctx.statistic === 'reflex' ||
        domains.includes('reflex') ||
        options.includes('check:statistic:reflex');
      return isReflex ? this.savingThrowUseCase : null;
    }

    // Check for stealth context
    if (this._isStealthContext(ctx, options)) {
      return this.stealthCheckUseCase;
    }
    return null;
  }

  _isStealthContext(ctx, options = Array.from(ctx?.options || [])) {
    if (options.includes('action:sneak')) return false;
    if (options.includes('action:hide')) return false;

    const isStealthInitiative =
      ctx?.type === 'initiative' &&
      (options.includes('check:statistic:base:stealth') ||
        options.includes('stealth-check') ||
        ctx.slug === 'stealth' ||
        ctx.statistic === 'stealth' ||
        ctx.statistic?.slug === 'stealth');

    return isStealthInitiative;
  }

  /**
   * Check if context is an attack context
   * @param {Object} ctx - Context object
   * @returns {boolean}
   * @private
   */
  _isAttackContext(ctx) {
    if (!ctx) return false;

    // Direct attack roll
    if (ctx.type === 'attack-roll') return true;

    // Attack action
    if (ctx.type === 'action-check' && ctx.action === 'attack') return true;

    // Strike with attack trait
    if (ctx.type === 'strike-attack-roll') return true;


    // Check domains for attack
    if (
      Array.isArray(ctx.domains) &&
      (ctx.domains.includes('attack') || ctx.domains.includes('attack-roll'))
    ) {
      return true;
    }

    return false;
  }
}
