/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID, SYSTEM_ID } from '../../../constants.js';

/**
 * TemplateEventHandler handles template-related events and their effects on visibility.
 * Manages template creation, updates, deletion, and special handling for darkness spells.
 * 
 * Follows SOLID principles by depending on abstractions rather than concrete implementations.
 */
export class TemplateEventHandler {
    /** @type {SystemStateProvider} */
    #systemState;

    constructor(systemStateProvider) {
        this.#systemState = systemStateProvider;
    }

    /**
     * Initialize template event handlers
     */
    initialize() {
        // The system places spell effect areas as Regions.
        Hooks.on('createRegion', this.handleRegionCreate.bind(this));
        Hooks.on('updateRegion', this.handleRegionUpdate.bind(this));
        Hooks.on('deleteRegion', this.handleRegionDelete.bind(this));
        Hooks.on('canvasReady', this.handleCanvasReady.bind(this));
    }

    /**
     * Handle PF2e v14 region creation (spell effect areas).
     */
    async handleRegionCreate(region) {
        if (!this.#systemState.shouldProcessEvents()) return;

        try {
            if (this.#isDarknessRegion(region)) {
                await this.#ensureDarknessRegionLayerVisibility(region);
                await this.#ensureDarknessLightForRegion(region);
            }
        } catch {
            /* best-effort */
        }
    }

    /**
     * Handle PF2e v14 region updates (spell effect areas).
     */
    async handleRegionUpdate(region, changes = {}) {
        if (!this.#systemState.shouldProcessEvents()) return;

        const significantChange =
            changes.x !== undefined ||
            changes.y !== undefined ||
            changes.shapes !== undefined ||
            changes.flags !== undefined ||
            changes.name !== undefined ||
            changes.hidden !== undefined;

        if (!significantChange) return;

        try {
            if (this.#isDarknessRegion(region)) {
                await this.#ensureDarknessRegionLayerVisibility(region);
                const existingId = region.getFlag?.(MODULE_ID, 'darknessLightId');
                if (existingId) await this.#syncDarknessLightForRegion(region);
                else await this.#ensureDarknessLightForRegion(region);
            } else if (region.getFlag?.(MODULE_ID, 'darknessLightId')) {
                await this.#removeDarknessLightForRegion(region);
            }
        } catch {
            /* best-effort */
        }
    }

    /**
     * Handle PF2e v14 region deletion (spell effect areas).
     */
    async handleRegionDelete(region) {
        if (!this.#systemState.shouldProcessEvents()) return;

        try {
            await this.#removeDarknessLightForRegion(region);
        } catch {
            /* best-effort */
        }
    }

    /**
     * Repair persisted Darkness spell Regions created with PF2e's always-visible default.
     */
    async handleCanvasReady() {
        if (!this.#systemState.shouldProcessEvents()) return;

        const collection = canvas.scene?.regions;
        const regions =
            collection?.contents ??
            (typeof collection?.values === 'function' ? Array.from(collection.values()) : []);
        const updates = regions
            .filter((region) => this.#isDarknessRegion(region))
            .map((region) => this.#ensureDarknessRegionLayerVisibility(region));
        await Promise.allSettled(updates);
    }

    /**
     * Robust check if a PF2e Region represents the Darkness spell.
     */
    #isDarknessRegion(region) {
        return this.#isDarknessAreaDocument(region);
    }

    /**
     * Robust check if a PF2e effect area document represents the Darkness spell.
     */
    #isDarknessAreaDocument(document) {
        try {
            const normalize = (v = '') =>
                String(v)
                    .toLowerCase()
                    .replace(/\u2019/g, "'")
                    .replace(/'+/g, '')
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/^-+|-+$/g, '');
            const pf2e = document.flags?.[SYSTEM_ID] || {};
            const item = pf2e.item || {};
            const origin = pf2e.origin || {};
            const slug = normalize(origin.slug || item.slug || origin.name || item.name || '');
            if (slug === 'darkness') return true;
            const name = (origin.name || item.name || '').toString().toLowerCase();
            if (name.includes('darkness')) return true;
            const rawList = [
                ...(origin.traits || []),
                ...(item.traits || []),
                ...(origin.rollOptions || []),
                ...(item.rollOptions || []),
            ].map((t) => String(t).toLowerCase());
            const rawSet = new Set(rawList);
            if (
                rawSet.has('darkness') ||
                rawSet.has('origin:item:darkness') ||
                rawSet.has('origin:item:slug:darkness') ||
                rawList.some((t) => t.includes('darkness'))
            ) {
                return true;
            }
            const normSet = new Set(rawList.map((t) => normalize(t)));
            if (
                normSet.has('darkness') ||
                normSet.has('origin-item-darkness') ||
                normSet.has('origin-item-slug-darkness')
            ) {
                return true;
            }
            return false;
        } catch {
            return false;
        }
    }

    /**
     * Keep Darkness geometry editable on the Region layer without exposing its
     * coverage highlight or measurements during ordinary token play.
     */
    async #ensureDarknessRegionLayerVisibility(region) {
        const layerVisibility = globalThis.CONST?.REGION_VISIBILITY_MODES?.LAYER ?? 0;
        if (region?.visibility === layerVisibility) return;
        await region?.update?.({ visibility: layerVisibility });
    }

    /**
     * Determine spell rank from PF2e origin/item flags.
     */
    #extractDarknessRank(document, fallback = 0) {
        try {
            const pf2e = document.flags?.[SYSTEM_ID] || {};
            const origin = pf2e.origin || {};
            const item = pf2e.item || {};
            let darknessRank = Number(origin.castRank || item.castRank || 0) || 0;
            if (!darknessRank) {
                const rolls = [...(origin.rollOptions || []), ...(item.rollOptions || [])];
                const rankOpt = rolls.find((r) => /(^|:)rank:(\d+)/i.test(String(r)));
                if (rankOpt) {
                    const m = String(rankOpt).match(/(^|:)rank:(\d+)/i);
                    if (m) darknessRank = Number(m[2]) || 0;
                }
            }
            return darknessRank || fallback;
        } catch {
            return fallback;
        }
    }

    /**
     * Ensure a magical darkness light exists for a PF2e v14 Darkness effect-area Region.
     */
    async #ensureDarknessLightForRegion(region) {
        try {
            const existingId = region.getFlag?.(MODULE_ID, 'darknessLightId');
            if (existingId && canvas.scene?.lights?.get?.(existingId)) {
                await this.#syncDarknessLightForRegion(region);
                return;
            }

            const metrics = this.#getRegionLightMetrics(region);
            if (!metrics) return;

            const darknessRank = this.#extractDarknessRank(region);
            const data = {
                x: metrics.x,
                y: metrics.y,
                hidden: false,
                flags: {
                    [MODULE_ID]: {
                        heightenedDarkness: darknessRank >= 4,
                        linkedRegionId: region.id,
                        source: 'pf2e-darkness',
                        darknessRank,
                    },
                },
                config: { bright: metrics.distance, dim: metrics.distance, negative: true },
                rotation: 0,
                walls: true,
                vision: true,
            };

            const created = await canvas.scene?.createEmbeddedDocuments?.('AmbientLight', [data]);
            const createdDoc = Array.isArray(created) ? created[0] : null;
            const lightId = createdDoc?.id || createdDoc?._id || null;
            if (lightId) {
                try {
                    await region.setFlag?.(MODULE_ID, 'darknessLightId', lightId);
                } catch {
                    /* ignore */
                }
            }
        } catch (e) {
            console.warn('SF2e Sightlines | Failed to create Darkness light for region:', e);
        }
    }

    /**
     * Sync a linked Darkness light to its PF2e v14 effect-area Region.
     */
    async #syncDarknessLightForRegion(region) {
        try {
            const lightId = region.getFlag?.(MODULE_ID, 'darknessLightId');
            if (!lightId) return;

            const metrics = this.#getRegionLightMetrics(region);
            if (!metrics) return;

            const darknessRank = this.#extractDarknessRank(region, null);
            const update = {
                _id: lightId,
                x: metrics.x,
                y: metrics.y,
                'config.bright': metrics.distance,
                'config.dim': metrics.distance,
                'config.negative': true,
                hidden: false,
                ...(darknessRank ? { [`flags.${MODULE_ID}.darknessRank`]: darknessRank } : {}),
            };
            if (typeof darknessRank === 'number') {
                update[`flags.${MODULE_ID}.heightenedDarkness`] = darknessRank >= 4;
            }

            await canvas.scene?.updateEmbeddedDocuments?.('AmbientLight', [update]);
        } catch (e) {
            console.warn('SF2e Sightlines | Failed to sync Darkness light for region:', e);
        }
    }

    /**
     * Remove the linked Darkness light when the PF2e v14 effect-area Region is deleted.
     */
    async #removeDarknessLightForRegion(region) {
        try {
            const lightId = region.getFlag?.(MODULE_ID, 'darknessLightId');
            if (!lightId) return;
            try {
                await canvas.scene?.deleteEmbeddedDocuments?.('AmbientLight', [lightId]);
            } catch {
                /* ignore delete errors */
            }
            try {
                await region.unsetFlag?.(MODULE_ID, 'darknessLightId');
            } catch {
                /* ignore flag errors */
            }
        } catch (e) {
            console.warn('SF2e Sightlines | Failed to remove Darkness light for region:', e);
        }
    }

    /**
     * Convert a Region shape into AmbientLight coordinates and distance units.
     */
    #getRegionLightMetrics(region) {
        const shape = region.shapes?.[0];
        if (!shape) return null;

        const x = Number(shape.x ?? region.x);
        const y = Number(shape.y ?? region.y);
        if (!Number.isFinite(x) || !Number.isFinite(y)) return null;

        const radiusPixels = this.#getRegionShapeRadiusPixels(shape);
        const distance = this.#pixelsToSceneDistance(radiusPixels) || 20;
        return { x, y, distance };
    }

    #getRegionShapeRadiusPixels(shape) {
        const type = String(shape.type || '').toLowerCase();
        if (type === 'circle' || type === 'cone') return Number(shape.radius) || 0;
        if (type === 'ellipse') return Math.max(Number(shape.radiusX) || 0, Number(shape.radiusY) || 0);
        if (type === 'rectangle') return Math.max(Number(shape.width) || 0, Number(shape.height) || 0) / 2;
        if (type === 'line') return Number(shape.length) || 0;
        if (type === 'emanation') return Number(shape.radius) || 0;
        return Number(shape.radius || shape.radiusX || shape.width || shape.length || 0) || 0;
    }

    #pixelsToSceneDistance(pixels) {
        const size = Number(canvas?.grid?.size || canvas?.dimensions?.size || 0);
        const distance = Number(canvas?.dimensions?.distance || canvas?.scene?.grid?.distance || 5);
        if (size > 0) return (Number(pixels) / size) * distance;
        return Number(pixels) || 0;
    }

}
