/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/**
 * TemplateManager.js
 * Manages template-related cover data for area effects
 */

import { MODULE_ID, SYSTEM_ID } from '../../constants.js';
import autoCoverSystem from './AutoCoverSystem.js';

/**
 * Center of a region's shape in pixels. A v14 emanation has no x/y of its own, only the `base` it
 * surrounds (a token: top-left in pixels, size in grid spaces), so reading x/y put it at 0,0.
 * @param {Object} shape - Region shape data
 * @returns {{x: number, y: number}|null}
 */
export function regionShapeCenter(shape) {
  const x = Number(shape?.x);
  const y = Number(shape?.y);
  if (shape?.x != null && shape?.y != null && Number.isFinite(x) && Number.isFinite(y)) return { x, y };
  const base = shape?.base;
  if (!base) return null;
  if (base.type === 'circle' || base.type === 'ellipse') return regionShapeCenter({ x: base.x, y: base.y });
  const scale = base.type === 'token' ? canvas?.grid?.size || 100 : 1;
  const left = Number(base.x);
  const top = Number(base.y);
  const width = Number(base.width) * scale;
  const height = Number(base.height) * scale;
  if (![left, top, width, height].every(Number.isFinite)) return null;
  return { x: left + width / 2, y: top + height / 2 };
}

export class TemplateManager {
  /**
   * Flag scope for template data
   * @type {string}
   * @readonly
   */
  static FLAG_SCOPE = MODULE_ID;
  /**
   * Map of template data
   * @type {Map<string, Object>}
   * @private
   */
  _templatesData = null;

  /**
   * Map of active reflex saves
   * @type {Map<string, Object>}
   * @private
   */
  _activeReflexSaves = null;

  _templateTargetIndex = null;

  constructor() {
    // Initialize or reference global maps for template data
    this._templatesData = new Map();
    this._activeReflexSaves = new Map();
    this._templateTargetIndex = new Map();
    this.autoCoverSystem = autoCoverSystem;
    // Start cleanup timer
    this._startCleanupTimer();
  }

  getTemplatesData() {
    return this._templatesData;
  }

  async onCreateRegion(document, options, userId) {
    try {
      await this.registerTemplate(document, { isAuthor: userId === game.user.id });
    } catch (e) {
      console.error('SF2e Sightlines | Error in createRegion hook:', e);
    }
  }

  /** Find who made an area from the item it came from: a spell, a weapon or a consumable. */
  getAreaCreator(document) {
    let creator = null,
      creatorId = null,
      creatorType = 'unknown';
    try {
      const flags = document?.flags?.[SYSTEM_ID];
      const actorUuid = flags?.origin?.actor;
      const actor = actorUuid ? fromUuidSync(actorUuid) : null;

      if (actor) {
        // Unlinked tokens of one creature share an actor id, but not its UUID
        const tokens = canvas?.tokens?.placeables?.filter?.((t) => t.actor?.uuid === actor.uuid) || [];
        if (tokens.length > 0) {
          // Linked tokens of one creature share even that: the message the area came from names the token
          const speaker = game?.messages?.get?.(flags.messageId)?.speaker?.token;
          creator =
            tokens.find((t) => t.id === speaker) ?? tokens.find((t) => t.controlled) ?? tokens[0];
          creatorId = creator.id;
          creatorType = 'item-origin';
        } else {
          // Use actor ID if no token is found
          creatorId = `actor:${actor.id}`;
          creatorType = 'actor-only';
        }
      }
    } catch (e) {
      console.error('SF2e Sightlines | Error getting area origin actor:', e);
    }
    return { creator, creatorId, creatorType };
  }

  async getCoverBonusForTokensInsideTemplate(tokensInside, center) {
    // Calculate cover for each token inside and store in our template data map
    const targetData = {};
    const tokenIds = [];
    for (const token of tokensInside) {
      try {
        // Calculate cover from template center to token
        const state = this.autoCoverSystem.detectCoverFromPoint(center, token);
        const { getCoverBonusByState } = await import('../../helpers/cover-helpers.js');
        const bonus = getCoverBonusByState(state) || 0;

        targetData[token.id] = {
          tokenId: token.id,
          tokenName: token.name,
          actorId: token.actor?.id,
          actorName: token.actor?.name,
          state,
          bonus,
          saveProcessed: false,
        };

        tokenIds.push(token.id);
      } catch (e) {
        console.error('SF2e Sightlines | Error calculating cover for token:', e);
      }
    }
    return { targetData, tokenIds };
  }

  async onUpdateRegion(document, changes) {
    try {
      if (!this._templatesData.has(document?.id)) return;

      // If position or shape changed, we might need to recalculate cover
      if (
        changes.shapes !== undefined ||
        changes.elevation !== undefined ||
        changes.levels !== undefined
      ) {
        await this.registerTemplate(document);
      }
    } catch (e) {
      console.error('SF2e Sightlines | Error in updateRegion hook:', e);
    }
  }

  async onDeleteRegion(document) {
    try {
      if (!this._templatesData.has(document?.id)) return;

      if (this._templatesData.has(document?.id) && document?.id) {
        const isTemplateActiveForReflexSaves = this._activeReflexSaves?.has?.(document.id);

        if (isTemplateActiveForReflexSaves) {
          // Schedule cleanup after 10 seconds to allow reflex saves to be processed
          setTimeout(() => {
            try {
              if (this._templatesData?.has?.(document.id)) {
                // Remove from our maps
                this._removeTemplateFromTargetIndex(document.id);
                this._templatesData.delete(document.id);

                // Also clean up from active reflex saves tracking
                if (this._activeReflexSaves) {
                  this._activeReflexSaves.delete(document.id);
                }
              }
            } catch (e) {
              console.error('SF2e Sightlines | Error in delayed template cleanup:', e);
            }
          }, 10000); // 10 seconds delay
        } else {
          // Only remove from our maps, don't delete the actual template from canvas
          this._removeTemplateFromTargetIndex(document.id);
          this._templatesData.delete(document.id);

          // Also clean up from active reflex saves tracking
          if (this._activeReflexSaves) {
            this._activeReflexSaves.delete(document.id);
          }
        }
      }
    } catch (e) {
      console.error('SF2e Sightlines | Error in deleteRegion hook:', e);
    }
  }

  /**
   * Starts a timer to clean up old template data
   * @private
   */
  _startCleanupTimer() {
    // Clean up old templates every minute
    setInterval(() => {
      try {
        this.cleanupOldTemplates();
      } catch (error) {
        console.error('SF2e Sightlines | Error in template cleanup:', error);
      }
    }, 60000);
  }

  /**
   * Removes templates older than 10 minutes
   */
  cleanupOldTemplates() {
    const now = Date.now();
    const oldTemplates = [];

    for (const [id, data] of this._templatesData.entries()) {
      // Keep templates with active reflex saves regardless of age
      if (this._activeReflexSaves.has(id)) continue;

      // Remove templates older than 10 minutes
      if (now - data.timestamp > 600000) {
        // 10 minutes
        oldTemplates.push(id);
      }
    }

    // Only remove template data from our maps, don't delete templates from canvas
    for (const id of oldTemplates) {
      this._removeTemplateFromTargetIndex(id);
      this._templatesData.delete(id);
    }
  }

  /**
   * Registers a new template with all tokens inside it
   * @param {Object} document - Template document
   * @param {Object} [options]
   * @param {boolean} [options.isAuthor] - Whether this client's user has just placed the area
   * @returns {Object} Template data
   */
  async registerTemplate(document, { isAuthor = false } = {}) {
    // Guard against null/undefined documents
    if (!document) {
      return null;
    }

    if (!(document.displayMeasurements && document.highlightMode === 'coverage')) return null;

    // The hook also reaches clients viewing another scene, whose tokens the area does not touch
    if (document.parent !== canvas.scene) return null;

    // Get template details
    const shape = document.shapes?.[0];
    if (!shape) return null;
    const center = regionShapeCenter(shape) ?? { x: 0, y: 0 };
    const tType = shape.type;
    const radiusFeet =
      ((Number(shape.radius ?? shape.length) || 0) * (canvas.scene?.grid?.distance || 5)) /
      (canvas.grid?.size || 100);
    const dirDeg = Number(shape.rotation ?? 0);
    const halfAngle = Number(shape.angle ?? 90) / 2;

    // Try to determine the caster/creator of the template
    let creator = null;
    let creatorId = null;
    let creatorType = 'unknown';

    const origin = this.getAreaCreator(document);
    if (origin.creatorId) ({ creator, creatorId, creatorType } = origin);

    const previous = this._templatesData.get(document.id);
    if (!creatorId && previous?.creatorId) {
      creatorId = previous.creatorId;
      creatorType = previous.creatorType;
    }
    // Only the author's own selection says anything about who made the area
    if (!creatorId && isAuthor) {
      creator = canvas?.tokens?.controlled?.[0] ?? game?.user?.character?.getActiveTokens?.()?.[0];
      if (creator) {
        creatorId = creator.id;
        creatorType = 'controlled';
      }
    }

    // Find all tokens inside the template
    const candidates = canvas?.tokens?.placeables?.filter?.((t) => t?.actor) || [];
    const tokensInside = candidates.filter((token) => {
      if (document.levels?.size && !document.levels.has(token.document?.level)) return false;
      return document.testPoint({ ...token.center, elevation: token.document?.elevation ?? 0 });
    });

    const { targetData, tokenIds } = await this.getCoverBonusForTokensInsideTemplate(
      tokensInside,
      center,
    );

    // Store template data with all targets inside it
    const templateData = {
      id: document.id,
      type: tType,
      center,
      radiusFeet,
      dirDeg,
      halfAngle,
      creatorId,
      creatorType,
      tokenIds,
      targets: targetData,
      timestamp: Date.now(),
    };

    this._templatesData.set(document.id, templateData);
    this._indexTemplateData(document.id, templateData);

    if (document.flags?.[SYSTEM_ID]?.origin?.rollOptions?.includes('origin:item:defense:reflex')) {
      this._activeReflexSaves.set(document.id, { ts: Date.now() });
    }

    return templateData;
  }

  /**
   * Get template data by ID
   * @param {string} templateId
   * @returns {Object|null}
   */
  getTemplateData(templateId) {
    return this._templatesData.get(templateId) || null;
  }

  _removeTemplateFromTargetIndex(templateId) {
    if (!templateId || !this._templateTargetIndex) return;

    for (const [targetId, entries] of this._templateTargetIndex.entries()) {
      const filtered = entries.filter((entry) => entry.id !== templateId);
      if (filtered.length > 0) this._templateTargetIndex.set(targetId, filtered);
      else this._templateTargetIndex.delete(targetId);
    }
  }

  _indexTemplateData(templateId, templateData) {
    if (!templateId || !templateData?.targets || !this._templateTargetIndex) return;

    this._removeTemplateFromTargetIndex(templateId);
    const timestamp = Number(templateData.timestamp || 0);
    for (const targetId of Object.keys(templateData.targets)) {
      const entries = this._templateTargetIndex.get(targetId) || [];
      entries.push({ id: templateId, data: templateData, timestamp });
      entries.sort((a, b) => b.timestamp - a.timestamp);
      this._templateTargetIndex.set(targetId, entries);
    }
  }

  _findLatestTemplateForTargetByScan(targetId) {
    if (!targetId) return null;

    let latest = null;
    let latestTs = 0;
    for (const [id, data] of this._templatesData.entries()) {
      if (!data?.targets?.[targetId]) continue;
      const timestamp = Number(data.timestamp || 0);
      if (timestamp > latestTs) {
        latest = { id, data };
        latestTs = timestamp;
      }
    }

    return latest;
  }

  getLatestTemplateForTarget(targetId) {
    if (!targetId) return null;

    const entries = this._templateTargetIndex?.get?.(targetId) || [];
    while (entries.length > 0) {
      const entry = entries[0];
      if (this._templatesData.get(entry.id) === entry.data) {
        return { id: entry.id, data: entry.data };
      }
      entries.shift();
    }

    if (entries.length === 0) this._templateTargetIndex?.delete?.(targetId);

    const latest = this._findLatestTemplateForTargetByScan(targetId);
    if (latest) this._indexTemplateData(latest.id, latest.data);
    return latest;
  }

  /**
   * Check if a template is being used for reflex saves
   * @param {string} templateId
   * @returns {boolean}
   */
  getActiveReflexSaveTemplate(templateId) {
    return this._activeReflexSaves.get(templateId);
  }

  /**
   * Mark a template as being used for reflex saves
   * @param {string} templateId
   */
  addActiveReflexSaveTemplate(templateId) {
    if (!templateId) return;
    this._activeReflexSaves.set(templateId, { ts: Date.now() });
  }

  /**
   * Unmark a template as being used for reflex saves
   * @param {string} templateId
   */
  removeActiveReflexSaveTemplate(templateId) {
    if (!templateId) return;
    this._activeReflexSaves.delete(templateId);
  }

  /**
   * Remove template data
   * @param {string} templateId
   */
  removeTemplateData(templateId) {
    if (!templateId) return;
    this._removeTemplateFromTargetIndex(templateId);
    this._templatesData.delete(templateId);
    this._activeReflexSaves.delete(templateId);
  }
}

const templateManager = new TemplateManager();
export default templateManager;
