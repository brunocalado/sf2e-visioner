/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/**
 * Override Validation Indicator - floating, draggable button with tooltip
 * - Pulses when there are invalid overrides pending
 * - Hover: shows a compact tooltip summary of changes
 * - Left-click: opens full OverrideValidationDialog
 * - Right-click: opens the same window; with Shift it rejects all
 * - Drag to move; position persists in localStorage
 */


import { COVER_STATES, MODULE_ID, TOOLKIT_ID, VISIBILITY_STATES } from '../constants.js';
import { scheduleCanvasPerceptionUpdate } from '../helpers/perception-refresh.js';
import {
  addTokenBorder,
  addTokenLabel,
  removeTokenBorder,
  removeTokenLabel,
  updateTokenLabelZoom,
} from '../managers/token-manager/borders.js';
import { getLastMovedTokenId, setLastMovedTokenId } from '../services/runtime-state.js';
import { overrideToDisplayVisibility } from '../visibility/perception-profile.js';

function hasOverrideVisibilityData(override) {
  return (
    typeof override?.state === 'string' ||
    typeof override?.detectionState === 'string' ||
    typeof override?.hasConcealment === 'boolean' ||
    typeof override?.awarenessState === 'string'
  );
}

function getVisibilityStateLabelKey(state, { manual = false } = {}) {
  const config = VISIBILITY_STATES?.[state];
  if (!config) return String(state ?? '');
  return manual && config.manualLabel ? config.manualLabel : config.label;
}

const AUTO_COVER_DISPLAY = {
  icon: 'fas fa-arrows-rotate',
  label: 'Auto Cover',
  cssClass: 'cover-auto',
};

// The borders drawn on the map while a row is hovered; the tooltip's legend shows the same two
const OBSERVER_HIGHLIGHT = 0x2196f3;
const TARGET_HIGHLIGHT = 0xffd54f;
const cssHex = (color) => `#${color.toString(16).padStart(6, '0')}`;

function isTakeCoverAutoRelease(override) {
  return (
    override?.coverOnly === true ||
    override?.coverOverrideSource === 'take_cover_action' ||
    override?.source === 'take_cover_action'
  );
}

const pairKey = (override) => `${override?.observerId}-${override?.targetId}`;

function shouldSuppressCoverChange(override) {
  return override?.suppressCoverChange === true;
}

function getExpectedCover(override) {
  return override?.expectedCover ?? (override?.hasCover ? 'standard' : 'none');
}

function getDisplayCurrentCover(override) {
  if (shouldSuppressCoverChange(override)) return getExpectedCover(override);
  return isTakeCoverAutoRelease(override) ? 'auto' : override?.currentCover || 'none';
}

function isAutoCalculatedCoverChange(override) {
  if (shouldSuppressCoverChange(override)) return false;
  if (isTakeCoverAutoRelease(override)) return false;
  const previousCover = getExpectedCover(override);
  const currentCover = override?.currentCover || 'none';
  return (
    override?.coverChangeSource === 'auto' ||
    (currentCover !== previousCover && !!override?.currentCover)
  );
}

class OverrideValidationIndicator {
  static #instance = null;

  static getInstance() {
    if (!this.#instance) this.#instance = new this();
    return this.#instance;
  }

  constructor() {
    this._el = null;
    this._tooltipEl = null;
    this._data = null; // { overrides: [], tokenName }
    // Keep the raw list passed in (unfiltered): the window lists and answers all of it, whatever the button's filters hide
    this._rawOverrides = [];
    this._overrideStack = new Map(); // tokenId -> { overrides, tokenName, timestamp }
    this._currentTokenId = null;
    this._drag = { active: false, start: { x: 0, y: 0 }, offset: { x: 0, y: 0 }, moved: false };
    this._rowHighlightTokens = [];
    // Guard against rapid show->hide flicker when recomputations settle to 0
    this._lastShowAt = 0; // ms timestamp of last show() with non-empty items
    this._lastCount = 0; // last shown count
    this._minVisibleMs = 800; // minimum time to keep visible after a non-empty show
    this._lastStyleSize = null;
    this._suppressValidationShows = 0;
  }

  // Pair → what the GM was shown when they kept the override. The same proposal is not made twice; a
  // different one (other state, other cover) is, and so is one that held again in between. It lives in this
  // client for the session: in the override's flag it would write a document to every client for a note
  // only this button needs.
  #rejected = new Map();

  #signature(override) {
    const state = overrideToDisplayVisibility(override);
    return `${state}|${override.currentVisibility || 'observed'}|${override.currentCover || 'none'}`;
  }

  /** Keep these overrides: they leave the button and are not proposed again until something changes. */
  reject(overrides) {
    this.dropPairs(overrides);
    for (const override of overrides) {
      this.#rejected.set(pairKey(override), this.#signature(override));
    }
  }

  forgetRejections() {
    this.#rejected.clear();
  }

  // Determine whether an override item represents a meaningful change to display
  // We include differences in:
  // - visibility state (excluding 'avs' state)
  // - cover level
  // - concealment expectation vs current (concealed or hidden)
  #hasDisplayChange(o) {
    if (!o) return false;
    if (o.controlReleaseOnly === true) return true;
    const coverOnly = o.coverOnly === true;
    if (!coverOnly && !hasOverrideVisibilityData(o)) return false;

    const prevVis = coverOnly ? null : overrideToDisplayVisibility(o);

    // Filter out overrides with no meaningful state or 'avs' state
    if (!coverOnly && (!prevVis || prevVis === 'avs')) {
      return false;
    }

    const prevCover = getExpectedCover(o);
    const curVis = o.currentVisibility || 'observed';
    const curCover = getDisplayCurrentCover(o);
    const showCoverChange = !shouldSuppressCoverChange(o) && prevCover !== curCover;

    // Filter out 'avs' visibility states from display
    if (!coverOnly && (prevVis === 'avs' || curVis === 'avs')) {
      return false;
    }

    // Only show if there are actual state differences
    return (!coverOnly && prevVis !== curVis) || showCoverChange;
  }

  // Determine whether an override should be shown based on sneak status
  // For tokens with active sneak flag, only show observer changes (where the sneaking token is observing others)
  // and filter out target changes (where others are observing the sneaking token)
  #createDisplayFilterContext(movedTokenId = null) {
    return {
      movedTokenId,
      sneakingByTokenId: new Map(),
    };
  }

  #isSneakingToken(tokenId, context) {
    if (!tokenId) return false;
    const cache = context?.sneakingByTokenId;
    if (cache?.has(tokenId)) return cache.get(tokenId);
    const token = canvas?.tokens?.get?.(tokenId);
    const sneaking = !!token?.document?.getFlag?.(MODULE_ID, 'sneak-active');
    cache?.set(tokenId, sneaking);
    return sneaking;
  }

  #getDisplayOverrides(overrides, movedTokenId = null) {
    const all = Array.isArray(overrides) ? overrides : [];
    const context = this.#createDisplayFilterContext(movedTokenId);
    return all.filter((o) => this.#hasDisplayChange(o) && this.#shouldShowOverride(o, movedTokenId, context));
  }

  #shouldShowOverride(o, movedTokenId = null, context = null) {
    if (!o || !o.observerId || !o.targetId) return true; // If missing data, show by default

    try {
      // Check if observer is sneaking
      const observerIsSneaking = this.#isSneakingToken(o.observerId, context);

      // Check if target is sneaking  
      const targetIsSneaking = this.#isSneakingToken(o.targetId, context);

      // If observer is sneaking, only show overrides where they are the observer (what they can see)
      if (observerIsSneaking) {
        return true; // Show observer changes (sneaking token observing others)
      }

      // If target is sneaking, filter out passive target changes except for the token that just moved.
      // Moved target overrides must stay visible so stale stealth can be cleared.
      if (targetIsSneaking && o.targetId !== movedTokenId) {
        return false; // Hide target changes (others observing sneaking token)
      }

      return true; // Show all other overrides
    } catch {
      return true; // On error, show by default
    }
  }

  show(overrideData, tokenName, movedTokenId = null, options = {}) {
    if (!game.user?.isGM) {
      return;
    }
    if (this._suppressValidationShows > 0) return;

    const proposed = Array.isArray(overrideData) ? overrideData : [];
    const all = proposed.filter((o) => this.#rejected.get(pairKey(o)) !== this.#signature(o));
    // An empty list redraws the queue; one the GM has already answered replaces what the same token
    // was asked before, and asks nothing
    if (proposed.length > 0 && all.length === 0) {
      if (movedTokenId && this._overrideStack.delete(movedTokenId)) {
        this._rawOverrides = [];
        this.#showWhatIsLeft();
      }
      return;
    }

    this._showOptions = options || {};

    try {
      const avsOnlyInCombat = game.settings.get(MODULE_ID, 'avsOnlyInCombat');
      if (avsOnlyInCombat) {
        const inCombat = !!(game.combat?.started && game.combat?.combatants?.size > 0);
        if (!inCombat) {
          this.hide(true);
          return;
        }
      }
    } catch {
      /* ignore */
    }

    // Keep a raw copy for the window regardless of display filters
    this._rawOverrides = all;
    // Filter for display: show only entries that actually changed (visibility or cover) and handle sneak filtering
    const overrides = this.#getDisplayOverrides(all, movedTokenId);

    if (movedTokenId && overrides.length > 0) {
      this._overrideStack.set(movedTokenId, {
        overrides: all,
        tokenName,
        timestamp: Date.now()
      });
      this._currentTokenId = movedTokenId;
      this.#showStackedIndicator(movedTokenId);
    } else if (this._overrideStack.size > 0) {
      this.#showStackedIndicator();
    } else {
      this.#showDirect(overrides, all, tokenName);
    }
  }

  #showDirect(overrides, rawOverrides, tokenName) {
    if (overrides.length === 0) {
      if (Date.now() - this._lastShowAt < this._minVisibleMs) {
        return;
      }
      this.hide(true);
      return;
    }

    this._rawOverrides = rawOverrides;
    this.#ensureStyles();
    this._data = { overrides, tokenName, movedTokenId: null, pulse: false };
    if (!this._el) this.#createElement();
    this.#updateBadge();
    this.#updateTurnChangeBadge();
    this._el.classList.add('sf2e-sightlines-override-indicator--visible');
    this._el.classList.remove('pulse');
    this._lastShowAt = Date.now();
    this._lastCount = overrides.length;
  }

  #showStackedIndicator(preferredTokenId = this._currentTokenId) {
    // First, clean up entries with no valid overrides
    const entries = [];
    for (const [tokenId, data] of Array.from(this._overrideStack.entries())) {
      const filtered = this.#getDisplayOverrides(data.overrides, tokenId);
      if (filtered.length === 0) {
        this._overrideStack.delete(tokenId);
      } else {
        entries.push([tokenId, data, filtered]);
      }
    }

    if (entries.length === 0) {
      this.hide(true);
      return;
    }

    let currentIndex = entries.findIndex(([tokenId]) => tokenId === preferredTokenId);
    if (currentIndex < 0) currentIndex = entries.length - 1;
    const [currentTokenId, currentData, filtered] = entries[currentIndex];

    this._rawOverrides = currentData.overrides;
    this._currentTokenId = currentTokenId;

    this.#ensureStyles();
    const queuePosition = this._overrideStack.size > 1
      ? ` (${game.i18n.format('SF2E_SIGHTLINES.OVERRIDE_INDICATOR.QUEUE_POSITION', { current: currentIndex + 1, total: entries.length })})`
      : '';

    const nextEntry = entries.length > 1
      ? entries[(currentIndex - 1 + entries.length) % entries.length]
      : null;
    const previousEntry = entries.length > 1
      ? entries[(currentIndex + 1) % entries.length]
      : null;
    const nextTokenName = nextEntry ? nextEntry[1].tokenName : null;
    const previousTokenName = previousEntry ? previousEntry[1].tokenName : null;

    this._data = {
      overrides: filtered,
      tokenName: currentData.tokenName + queuePosition,
      movedTokenId: currentTokenId,
      pulse: false,
      nextTokenName,
      previousTokenName,
      queueCurrent: currentIndex + 1,
      queueTotal: entries.length,
      queueTokenIds: entries.map(([tokenId]) => tokenId),
    };
    if (!this._el) this.#createElement();
    this.#updateBadge();
    this.#updateQueueBadge();
    this.#updateTurnChangeBadge();
    this._el.classList.add('sf2e-sightlines-override-indicator--visible');
    this._el.classList.remove('pulse');
    this._lastShowAt = Date.now();
    this._lastCount = filtered.length;
    if (this._tooltipEl?.isConnected) this.#renderTooltipContents();
  }

  cycleQueue(direction = 'next') {
    const tokenIds = Array.isArray(this._data?.queueTokenIds) ? this._data.queueTokenIds : [];
    if (tokenIds.length <= 1) return false;
    let currentIndex = tokenIds.indexOf(this._currentTokenId);
    if (currentIndex < 0) currentIndex = tokenIds.length - 1;
    const offset = direction === 'previous' ? 1 : -1;
    const nextIndex = (currentIndex + offset + tokenIds.length) % tokenIds.length;
    this._currentTokenId = tokenIds[nextIndex];
    this.#showStackedIndicator(this._currentTokenId);
    return true;
  }

  #updateBadge() {
    const badge = this._el?.querySelector('.indicator-badge');
    if (!badge) return;
    const count = this._data?.overrides?.length || 0;
    badge.textContent = count > 0 ? String(count) : '';
  }

  #updateTurnChangeBadge() {
    const turnChangeBadge = this._el?.querySelector('.indicator-round-change');
    if (!turnChangeBadge) return;
    const isTurnChange = this._showOptions?.isTurnChange || false;
    turnChangeBadge.style.display = isTurnChange ? 'flex' : 'none';
  }

  #updateQueueBadge() {
    const queueContainer = this._el?.querySelector('.indicator-queue');
    if (!queueContainer) return;

    const queueSize = this._overrideStack.size;
    if (queueSize <= 1) {
      queueContainer.innerHTML = '';
      return;
    }

    queueContainer.innerHTML = `
      <div class="queue-badge" data-tooltip="${queueSize} tokens in queue">
        <i class="fas fa-layer-group"></i>
        <span class="queue-count">${queueSize}</span>
      </div>
    `;
  }

  addToStack(tokenId) {
    if (!game.user?.isGM) return;
    const token = canvas.tokens?.get(tokenId);
    if (!token) return;

    if (!this._overrideStack.has(tokenId)) {
      const overrides = this.#getOverridesForToken(tokenId);
      if (overrides.length > 0) {
        this._overrideStack.set(tokenId, {
          overrides,
          tokenName: token.name,
          timestamp: Date.now()
        });
        this.#showStackedIndicator();
      }
    }
  }

  #getOverridesForToken(tokenId) {
    const overrides = [];
    try {
      const token = canvas.tokens?.get(tokenId);
      if (!token) return overrides;

      const flags = token.document?.flags?.[MODULE_ID] || {};
      for (const [flagKey, flagData] of Object.entries(flags)) {
        if (!flagKey.startsWith('avs-override-from-')) continue;
        const observerId = flagKey.replace('avs-override-from-', '');
        const observerToken = canvas.tokens?.get(observerId);
        overrides.push({
          observerId,
          targetId: tokenId,
          observerName: flagData.observerName || observerToken?.name || 'Unknown',
          targetName: token.name,
          state: overrideToDisplayVisibility(flagData),
          hasCover: flagData.hasCover,
          hasConcealment: flagData.hasConcealment,
          expectedCover: flagData.expectedCover,
          coverOnly: flagData.coverOnly,
          coverOverrideSource: flagData.coverOverrideSource,
          source: flagData.source,
        });
      }

      const allTokens = canvas.tokens?.placeables || [];
      for (const t of allTokens) {
        const fk = `avs-override-from-${tokenId}`;
        const fd = t.document?.flags?.[MODULE_ID]?.[fk];
        if (fd) {
          overrides.push({
            observerId: tokenId,
            targetId: t.id,
            observerName: token.name,
            targetName: t.name,
            state: overrideToDisplayVisibility(fd),
            hasCover: fd.hasCover,
            hasConcealment: fd.hasConcealment,
            expectedCover: fd.expectedCover,
            coverOnly: fd.coverOnly,
            coverOverrideSource: fd.coverOverrideSource,
            source: fd.source,
          });
        }
      }
    } catch { }
    return overrides;
  }

  hide(force = false) {
    if (!this._el) {
      if (force) {
        this._currentTokenId = null;
        this._overrideStack.clear();
        this._lastCount = 0;
      }
      return;
    }
    if (!force && this._lastCount > 0 && Date.now() - this._lastShowAt < this._minVisibleMs) return;

    if (this._currentTokenId) {
      this._overrideStack.delete(this._currentTokenId);
      this._currentTokenId = null;
    }

    if (this._overrideStack.size > 0 && !force) {
      this.#showStackedIndicator();
    } else {
      this._el.classList.remove('sf2e-sightlines-override-indicator--visible');
      this._el.classList.remove('pulse');
      this.#hideTooltip();
      this._lastCount = 0;
      this._overrideStack.clear();
    }
  }

  /**
   * Remove one released AVS override from the pending validation UI.
   * Other observer-target pairs must remain available for validation.
   */
  removeOverridePair(observerId, targetId) {
    if (!observerId || !targetId) return false;
    return this.dropPairs([{ observerId, targetId }]);
  }

  /** Take pairs off the button and out of the queue; whatever else is pending stays. */
  dropPairs(pairs) {
    const dropped = new Set(pairs.map(pairKey));
    // A rejected pair is on no list, and what is asked about it later has to be judged afresh
    for (const key of dropped) this.#rejected.delete(key);
    let removed = false;
    const keepOtherPairs = (overrides) =>
      (Array.isArray(overrides) ? overrides : []).filter((override) => {
        const matches = dropped.has(pairKey(override));
        if (matches) removed = true;
        return !matches;
      });

    this._rawOverrides = keepOtherPairs(this._rawOverrides);

    for (const [tokenId, data] of Array.from(this._overrideStack.entries())) {
      const overrides = keepOtherPairs(data?.overrides);
      if (overrides.length > 0) {
        this._overrideStack.set(tokenId, { ...data, overrides });
      } else {
        this._overrideStack.delete(tokenId);
        if (this._currentTokenId === tokenId) this._currentTokenId = null;
      }
    }

    if (removed) this.#showWhatIsLeft();
    return removed;
  }

  #showWhatIsLeft() {
    if (this._overrideStack.size > 0) {
      this.#showStackedIndicator(this._currentTokenId);
      return;
    }

    const movedTokenId = this._data?.movedTokenId || null;
    const visible = this.#getDisplayOverrides(this._rawOverrides, movedTokenId);
    if (visible.length > 0) {
      this.#showDirect(visible, this._rawOverrides, this._data?.tokenName || '');
    } else {
      this.hide(true);
      this._rawOverrides = [];
    }
  }

  // Public: re-apply computed styles (e.g., after settings change)
  refreshStyles() {
    try {
      this.#ensureStyles();
      // Recompute tooltip contents/colors if visible
      if (this._tooltipEl?.isConnected) this.#renderTooltipContents();
    } catch { /* noop */ }
  }

  update(overrideData, tokenName) {
    if (!game.user?.isGM) return;
    // Ensure latest styles are applied (hot-reload safe)
    this.#ensureStyles();
    const all = Array.isArray(overrideData) ? overrideData : [];
    this._rawOverrides = all;
    // Maintain the same filtering rule for display - including sneak filtering
    const overrides = this.#getDisplayOverrides(all);
    this._data = { overrides, tokenName };
    this.#updateBadge();
    if (this._tooltipEl?.isConnected) this.#renderTooltipContents();
  }

  async openDialog() {
    if (!game.user?.isGM) return;
    if (!this._rawOverrides?.length) return;
    // The window lists the same changes, and the summary is drawn over it: over its buttons too
    this.#hideTooltip();
    try {
      const { OverrideValidationDialog } = await import('./OverrideValidationDialog.js');
      // Expose moved token id for grouping via a global scratch, then show dialog
      try {
        setLastMovedTokenId(this._data?.movedTokenId || null);
      } catch { }

      const dialog = new OverrideValidationDialog({
        invalidOverrides: this._rawOverrides,
        tokenName: this._data.tokenName,
        movedTokenId: this._data.movedTokenId || null,
        ...(this._showOptions || {})
      });
      await dialog.render(true);
      // Keep indicator visible; user can minimize dialog back
    } catch (e) {
      console.error('SF2e Sightlines | Failed to open OverrideValidationDialog from indicator:', e);
    }
  }

  hasQueuedTokens() {
    return this._overrideStack.size > 0;
  }

  /** Accept these overrides. What the queue holds about other tokens stays: the GM has not seen it yet. */
  async acceptAll(overrides) {
    if (!overrides.length) return { accepted: 0 };

    this._suppressValidationShows += 1;
    this.dropPairs(overrides);
    try {
      const { default: AvsOverrideManager } = await import(
        '../chat/services/infra/AvsOverrideManager.js'
      );
      for (const override of overrides) {
        const { observerId, targetId } = override;
        await AvsOverrideManager.removeOverride(observerId, targetId, {
          ...(this.#getAcceptOptions(override) || {}),
          deferAvsRefresh: true,
        });
      }
      ui.notifications?.info?.(
        game.i18n.format('SF2E_SIGHTLINES.NOTIFICATIONS.AVS_ACCEPTED_PLURAL', {
          count: overrides.length,
          plural: overrides.length === 1 ? '' : 's',
        }),
      );

      try {
        const apiModule = await import('../api.js');
        try { await apiModule.autoVisibility.recalculateAll(true); } catch { /* noop */ }
        try { await apiModule.api.updateTokenVisuals(); } catch { /* noop */ }
        try { apiModule.api.refreshEveryonesPerception(); } catch { /* noop */ }
        try { scheduleCanvasPerceptionUpdate({ refreshVision: true }); } catch { /* noop */ }
      } catch (e) {
        console.warn('SF2e Sightlines | Post-clear AVS refresh failed:', e);
      }

      return { accepted: overrides.length };
    } catch (e) {
      console.error('SF2e Sightlines | Failed to clear overrides from indicator:', e);
      return { accepted: 0, error: e };
    } finally {
      this._suppressValidationShows = Math.max(0, this._suppressValidationShows - 1);
    }
  }

  keepAll() {
    if (!this._data?.overrides?.length) return;
    // The token on the button is answered; the others in the queue are still to be asked
    this.reject(this._data.overrides);
    ui.notifications?.info?.(
      game.i18n.localize('SF2E_SIGHTLINES.NOTIFICATIONS.AVS_REJECTED_ALL'),
    );
  }

  #getAcceptOptions(override) {
    const isTakeCoverTracking =
      override?.coverOnly === true ||
      override?.coverOverrideSource === 'take_cover_action' ||
      override?.source === 'take_cover_action';
    return isTakeCoverTracking
      ? { acceptedCoverState: override.currentCover || 'none' }
      : undefined;
  }

  #createElement() {
    this.#ensureStyles();

    const el = document.createElement('div');
    el.className = `sf2e-sightlines-override-indicator ${MODULE_ID} ${TOOLKIT_ID} pv-float`;
    el.innerHTML = `
      <div class="indicator-icon"><i class="fas fa-bolt-auto"></i></div>
      <div class="indicator-badge"></div>
      <div class="indicator-queue"></div>
      <div class="indicator-round-change" data-tooltip="Turn Change"><i class="fas fa-clock"></i></div>
    `;

    // Restore position
    try {
      const saved = localStorage.getItem('sf2e-sightlines-override-indicator-pos');
      if (saved) {
        const pos = JSON.parse(saved);
        if (pos?.left) el.style.left = pos.left;
        if (pos?.top) el.style.top = pos.top;
      }
    } catch { }

    // Mouse handlers
    el.addEventListener('mousedown', (ev) => this.#onMouseDown(ev));
    document.addEventListener('mousemove', (ev) => this.#onMouseMove(ev));
    document.addEventListener('mouseup', (ev) => this.#onMouseUp(ev));

    // Hover tooltip with delayed hide so cursor can reach the tooltip
    el.addEventListener('mouseenter', () => {
      clearTimeout(this._tooltipHideTimer);
      this.#showTooltip();
    });
    el.addEventListener('mouseleave', () => {
      this._tooltipHideTimer = setTimeout(() => this.#hideTooltip(), 150);
    });

    // Scroll tooltip content when hovering over indicator
    el.addEventListener('wheel', (e) => {
      if (this._tooltipEl?.isConnected) {
        e.preventDefault();
        const scrollable = this._tooltipEl.querySelector('.tip-content-scrollable');
        if (scrollable) {
          scrollable.scrollTop += e.deltaY;
        }
      }
    }, { passive: false });

    // Clicks
    el.addEventListener('click', async (ev) => {
      if (this._drag.moved) return; // ignore click after drag
      ev.preventDefault();
      ev.stopPropagation();
      await this.openDialog();
    });
    el.addEventListener('contextmenu', async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (ev.shiftKey) this.keepAll();
      else await this.openDialog();
    });

    document.body.appendChild(el);
    this._el = el;
  }

  #onMouseDown(event) {
    if (event.button !== 0) return; // left only for drag
    this._drag.active = true;
    this._drag.moved = false;
    this._drag.start.x = event.clientX;
    this._drag.start.y = event.clientY;
    const rect = this._el.getBoundingClientRect();
    this._drag.offset.x = event.clientX - rect.left;
    this._drag.offset.y = event.clientY - rect.top;
    this._el.classList.add('dragging');
  }

  #onMouseMove(event) {
    if (!this._drag.active) return;
    const dx = event.clientX - this._drag.start.x;
    const dy = event.clientY - this._drag.start.y;
    if (!this._drag.moved && Math.hypot(dx, dy) > 4) this._drag.moved = true;
    if (!this._drag.moved) return;
    const x = event.clientX - this._drag.offset.x;
    const y = event.clientY - this._drag.offset.y;
    const maxX = window.innerWidth - this._el.offsetWidth;
    const maxY = window.innerHeight - this._el.offsetHeight;
    this._el.style.left = Math.max(0, Math.min(x, maxX)) + 'px';
    this._el.style.top = Math.max(0, Math.min(y, maxY)) + 'px';
  }

  #onMouseUp() {
    if (!this._drag.active) return;
    this._drag.active = false;
    this._el.classList.remove('dragging');
    if (this._drag.moved) {
      try {
        localStorage.setItem(
          'sf2e-sightlines-override-indicator-pos',
          JSON.stringify({ left: this._el.style.left, top: this._el.style.top })
        );
      } catch { }
      setTimeout(() => (this._drag.moved = false), 50);
    } else {
      this._drag.moved = false;
    }
  }

  #showTooltip() {
    if (!this._data?.overrides?.length) return;
    if (this._tooltipEl?.isConnected) return;
    const tip = document.createElement('div');
    tip.className = `sf2e-sightlines-override-tooltip ${MODULE_ID} ${TOOLKIT_ID} pv-float`;
    this._tooltipEl = tip;
    this.#renderTooltipContents();

    tip.addEventListener('mouseenter', () => clearTimeout(this._tooltipHideTimer));
    tip.addEventListener('mouseleave', () => {
      this._tooltipHideTimer = setTimeout(() => this.#hideTooltip(), 150);
    });

    document.body.appendChild(tip);
    const rect = this._el.getBoundingClientRect();
    tip.style.left = rect.right + 8 + 'px';
    // Moved up only when it would leave the window
    const top = Math.min(rect.top - 8, window.innerHeight - tip.offsetHeight - 8);
    tip.style.top = Math.max(8, top) + 'px';
  }

  #hideTooltip() {
    this.#clearRowTokenHighlights();
    if (this._tooltipEl?.parentElement) this._tooltipEl.parentElement.removeChild(this._tooltipEl);
    this._tooltipEl = null;
  }

  #clearRowTokenHighlights() {
    const entries = Array.isArray(this._rowHighlightTokens) ? this._rowHighlightTokens : [];
    for (const { token, key, kind } of entries) {
      try {
        if (kind === 'label') removeTokenLabel(token, { key });
        else removeTokenBorder(token, { key });
      } catch { /* best-effort hover cleanup */ }
    }
    this._rowHighlightTokens = [];
  }

  refreshRowTokenLabelZoom(zoom) {
    const entries = Array.isArray(this._rowHighlightTokens) ? this._rowHighlightTokens : [];
    for (const { token, key, kind } of entries) {
      if (kind !== 'label') continue;
      try {
        updateTokenLabelZoom(token, zoom, { key });
      } catch { /* best-effort zoom refresh */ }
    }
  }

  #highlightRowTokens(row) {
    this.#clearRowTokenHighlights();
    const observerId = row?.dataset?.observerId;
    const targetId = row?.dataset?.targetId;
    if (!observerId && !targetId) return;

    const observer = observerId ? canvas?.tokens?.get?.(observerId) : null;
    const target = targetId ? canvas?.tokens?.get?.(targetId) : null;
    const stateLabel = row?.dataset?.stateLabel || 'STATE CHANGE';

    const addHighlight = (token, options) => {
      if (!token) return;
      try {
        addTokenBorder(token, false, options);
        this._rowHighlightTokens.push({ token, key: options.key });
      } catch { /* best-effort hover highlight */ }
    };

    addHighlight(observer, {
      key: '_sf2eSightlinesObserverHoverBorder',
      color: OBSERVER_HIGHLIGHT,
      width: 3,
      alpha: 0.95,
      padding: 4,
      radius: 8,
    });
    addHighlight(target, {
      key: '_sf2eSightlinesTargetHoverBorder',
      color: TARGET_HIGHLIGHT,
      width: 3,
      alpha: 0.95,
      padding: observer && target && observer === target ? 9 : 4,
      radius: 8,
    });

    const addLabel = (token, text, options) => {
      if (!token) return;
      try {
        addTokenLabel(token, text, options);
        this._rowHighlightTokens.push({ token, key: options.key, kind: 'label' });
      } catch { /* best-effort hover label */ }
    };
    addLabel(observer, 'OBSERVER · SEES', {
      key: '_sf2eSightlinesObserverHoverLabel',
      borderColor: OBSERVER_HIGHLIGHT,
    });
    addLabel(target, `TARGET · ${stateLabel}`.toUpperCase(), {
      key: '_sf2eSightlinesTargetHoverLabel',
      borderColor: TARGET_HIGHLIGHT,
      position: observer && observer === target ? 'bottom' : 'top',
    });
  }

  #bindRowContextMenus() {
    if (!this._tooltipEl) return;
    const rows = this._tooltipEl.querySelectorAll('.tip-row[data-observer-id][data-target-id]');
    rows.forEach((row) => {
      row.addEventListener('mouseenter', () => this.#highlightRowTokens(row));
      row.addEventListener('mouseleave', () => this.#clearRowTokenHighlights());
      row.addEventListener('contextmenu', async (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        this.#clearRowTokenHighlights();
        const observerId = row.dataset.observerId;
        const targetId = row.dataset.targetId;
        if (!observerId || !targetId) return;
        try {
          const { default: AvsOverrideManager } = await import(
            '../chat/services/infra/AvsOverrideManager.js'
          );
          const override = (this._rawOverrides || []).find(
            (o) => o.observerId === observerId && o.targetId === targetId,
          );
          const options = this.#getAcceptOptions(override);
          if (options) await AvsOverrideManager.removeOverride(observerId, targetId, options);
          else await AvsOverrideManager.removeOverride(observerId, targetId);
          row.style.opacity = '0.3';
          row.style.textDecoration = 'line-through';
          this._rawOverrides = (this._rawOverrides || []).filter(
            (o) => !(o.observerId === observerId && o.targetId === targetId)
          );
          if (this._data?.overrides) {
            this._data.overrides = this._data.overrides.filter(
              (o) => !(o.observerId === observerId && o.targetId === targetId)
            );
          }
          this.#updateBadge();
          if ((this._rawOverrides?.length || 0) === 0) {
            this.hide(true);
          }
        } catch (e) {
          console.warn('SF2e Sightlines | Failed to accept row override:', e);
        }
      });
    });
  }

  #bindQueueControls() {
    if (!this._tooltipEl) return;
    for (const button of this._tooltipEl.querySelectorAll('[data-action^="queue-"]')) {
      button.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        this.cycleQueue(button.dataset.action === 'queue-previous' ? 'previous' : 'next');
      });
    }
  }

  #renderTooltipContents() {
    if (!this._tooltipEl) return;
    this.#clearRowTokenHighlights();
    // Render the already-filtered display items to keep counts and grouping consistent
    // The _data.overrides should already be filtered by both #hasDisplayChange and #shouldShowOverride
    const all = this._data?.overrides || [];
    const movedId = this._data?.movedTokenId ?? getLastMovedTokenId();

    const mkName = (label) => `<span class="state-name">${label}</span>`;
    const mkVis = (key) => {
      if (key === 'avs') return '';
      const cfg = VISIBILITY_STATES?.[key];
      if (!cfg) return '';
      // Filter out 'avs' state from visibility display
      const labelKey = getVisibilityStateLabelKey(key, { manual: true });
      const label = game?.i18n?.localize?.(labelKey) || labelKey || '';
      const cls = cfg.cssClass || `visibility-${key}`;
      return `<i class="${cfg.icon} state-indicator ${cls}" data-kind="visibility" data-state="${key}" data-tooltip="${label}"></i>${mkName(label)}`;
    };
    const mkCover = (key, options = {}) => {
      const cfg =
        key === 'auto'
          ? AUTO_COVER_DISPLAY
          : COVER_STATES?.[key] || { icon: 'fas fa-shield', label: game.i18n.localize('SF2E_SIGHTLINES.TOKEN_MANAGER.COVER_STATE'), cssClass: 'cover-none' };
      const label = game?.i18n?.localize?.(cfg.label) || cfg.label || '';
      const cls = cfg.cssClass || `cover-${key}`;
      if (options.autoCalculated && key !== 'auto') {
        const autoLabel = 'Auto cover calculation';
        return `<span class="auto-cover-result" data-tooltip="${autoLabel}: ${label}"><i class="${AUTO_COVER_DISPLAY.icon} state-indicator cover-auto" data-kind="cover" data-state="auto" data-tooltip="${autoLabel}"></i><i class="${cfg.icon} state-indicator ${cls}" data-kind="cover" data-state="${key}" data-tooltip="${label} (auto calculated)"></i>${mkName(label)}</span>`;
      }
      return `<i class="${cfg.icon} state-indicator ${cls}" data-kind="cover" data-state="${key}" data-tooltip="${label}"></i>${mkName(label)}`;
    };
    const mkAvsControl = () => {
      const cfg = VISIBILITY_STATES?.avs || { icon: 'fas fa-bolt-auto', cssClass: 'visibility-avs' };
      const label = game?.i18n?.localize?.(cfg.label) || 'AVS';
      const cls = cfg.cssClass || 'visibility-avs';
      return `<i class="${cfg.icon} state-indicator ${cls}" data-kind="visibility" data-state="avs" data-tooltip="${label}: return control to AVS"></i>${mkName(label)}`;
    };
    const escapeAttr = (value) => String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const escapeText = (value) => String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const buildStealthPositionBypassBadge = (o) => o?.stealthPositionBypassLabel
      ? `<span class="stealth-position-bypass-badge" data-tooltip="${escapeAttr(o.stealthPositionBypassTooltip || o.stealthPositionBypassLabel)}"><i class="${escapeAttr(o.stealthPositionBypassIcon || 'fas fa-user-ninja')}"></i><span>${escapeText(o.stealthPositionBypassLabel)}</span></span>`
      : '';
    const readableVisibility = (key) => {
      const labelKey = getVisibilityStateLabelKey(key, { manual: true });
      const localized = game?.i18n?.localize?.(labelKey);
      return localized && localized !== labelKey ? localized : String(key || 'state');
    };
    const readableCover = (key) => {
      const cfg = key === 'auto' ? AUTO_COVER_DISPLAY : COVER_STATES?.[key];
      const labelKey = cfg?.label;
      const localized = labelKey ? game?.i18n?.localize?.(labelKey) : '';
      const label = localized && localized !== labelKey ? localized : key;
      return `${label || 'cover'} cover`;
    };
    const groupTooltip = (groupKey) =>
      groupKey === 'observer'
        ? 'Changes where this token is the observer: how this token sees other tokens.'
        : 'Changes where this token is the target: how other tokens see this token.';

    const buildRow = (o, { showStealthPositionBypass = true } = {}) => {
      // Items that reach here have already been filtered by #hasDisplayChange() and #shouldShowOverride()
      // So we should always display them, even if they don't show state changes
      if (!o) return '';

      const prevVis = overrideToDisplayVisibility(o);
      const prevCover = getExpectedCover(o);
      const curVis = o.currentVisibility || 'observed';
      const curCover = getDisplayCurrentCover(o);
      const autoCalculatedCover = isAutoCalculatedCoverChange(o);

      // Filter out 'avs' states from display but still show the row
      const showVisChange = prevVis !== curVis && prevVis !== 'avs' && curVis !== 'avs';
      const showCoverChange = !shouldSuppressCoverChange(o) && prevCover !== curCover;
      const showControlRelease = o.controlReleaseOnly === true && !showVisChange && !showCoverChange;
      const canvasStateLabel = showVisChange
        ? `${readableVisibility(prevVis)} → ${readableVisibility(curVis)}`
        : showControlRelease
          ? `${readableVisibility(prevVis)} → AVS`
          : showCoverChange
            ? `${readableCover(prevCover)} → ${readableCover(curCover)}`
            : 'State change';

      const reasons = (o.reasonIcons || []).map((r) => `<i class="${r.icon}" data-tooltip="${r.text}"></i>`).join('');
      const stealthPositionBypassBadge = showStealthPositionBypass
        ? buildStealthPositionBypassBadge(o)
        : '';
      const isDeferred = /deferred/i.test(o.source || '');
      const deferredBadge = isDeferred ? ` <span class="tip-deferred" data-tooltip="Applied from deferred Seek"><i class="fas fa-clock"></i></span>` : '';
      return `
        <div class="tip-row" data-observer-id="${o.observerId || ''}" data-target-id="${o.targetId || ''}" data-state-label="${escapeAttr(canvasStateLabel)}" data-tooltip="${game.i18n.localize('SF2E_SIGHTLINES.OVERRIDE_INDICATOR.ROW_RIGHT_CLICK')}">
          <div class="who">${o.observerName} <i class="fas fa-arrow-right"></i> ${o.targetName}</div>
          ${showVisChange ? `<div class="state-pair vis">${mkVis(prevVis)} <i class="fas fa-arrow-right"></i> ${mkVis(curVis)}${deferredBadge}</div>` : ''}
          ${showControlRelease ? `<div class="state-pair vis">${mkVis(prevVis)} <i class="fas fa-arrow-right"></i> ${mkVis(curVis)} ${mkAvsControl()}</div>` : ''}
          ${showCoverChange ? `<div class="state-pair cover">${mkCover(prevCover)} <i class="fas fa-arrow-right"></i> ${mkCover(curCover, { autoCalculated: autoCalculatedCover })}</div>` : ''}
          ${reasons || stealthPositionBypassBadge ? `<div class="reasons">${reasons}${stealthPositionBypassBadge}</div>` : ''}
        </div>
      `;
    };

    // If we know the moved token, split into two groups; otherwise render flat
    let contentHTML = '';
    if (movedId) {
      const asObserver = all.filter((o) => o.observerId === movedId);
      const asTarget = all.filter((o) => o.targetId === movedId);

      const movedTokenName = this._overrideStack.get(movedId)?.tokenName || null;
      const section = (title, arr, groupKey) => {
        if (!arr.length) return '';
        const headerBypassBadge = groupKey === 'target'
          ? buildStealthPositionBypassBadge(arr.find((o) => o.targetId === movedId))
          : '';
        const movingTokenIndicator = movedTokenName
          ? ` <span class="moving-token-indicator"><i class="fas fa-person-walking"></i> ${escapeText(movedTokenName)}${headerBypassBadge ? ` ${headerBypassBadge}` : ''}</span>`
          : '';
        return `
          <div class="tip-group" data-group="${groupKey}">
            <div class="tip-group-header">
              <div class="tip-subheader" data-tooltip="${escapeAttr(groupTooltip(groupKey))}">${title}${movingTokenIndicator}</div>
            </div>
            <div class="tip-group-body">${arr.map((o) => buildRow(o, { showStealthPositionBypass: !headerBypassBadge })).join('')}</div>
          </div>
        `;
      };

      contentHTML = section('Changes as observer', asObserver, 'observer') + section('Changes as target', asTarget, 'target');
      if (!contentHTML) contentHTML = '<div class="tip-empty">No details available</div>';
    } else {
      contentHTML = all.map(buildRow).join('') || '<div class="tip-empty">No details available</div>';
    }

    this._tooltipEl.innerHTML = `
      <div class="tip-header"><i class="fas fa-bolt-auto"></i> ${this._data?.overrides?.length || 0} ${game.i18n.localize('SF2E_SIGHTLINES.OVERRIDE_INDICATOR.TOOLTIP_HEADER')}</div>
      <div class="tip-content-scrollable">
        ${contentHTML}
      </div>
      <div class="tip-footer">
        ${this._data?.queueTotal > 1 ? `<div class="queue-navigation">
          <button type="button" class="sf-btn is-small" data-action="queue-previous" data-tooltip="${game.i18n.localize('SF2E_SIGHTLINES.OVERRIDE_INDICATOR.TOOLTIP_PREVIOUS')} ${escapeAttr(this._data.previousTokenName)}"><i class="fas fa-chevron-left"></i><span>${game.i18n.localize('SF2E_SIGHTLINES.OVERRIDE_INDICATOR.TOOLTIP_PREVIOUS')} ${escapeText(this._data.previousTokenName)}</span></button>
          <span class="queue-position">${this._data.queueCurrent}/${this._data.queueTotal}</span>
          <button type="button" class="sf-btn is-small" data-action="queue-next" data-tooltip="${game.i18n.localize('SF2E_SIGHTLINES.OVERRIDE_INDICATOR.TOOLTIP_NEXT')} ${escapeAttr(this._data.nextTokenName)}"><span>${game.i18n.localize('SF2E_SIGHTLINES.OVERRIDE_INDICATOR.TOOLTIP_NEXT')} ${escapeText(this._data.nextTokenName)}</span><i class="fas fa-chevron-right"></i></button>
        </div>` : ''}
        <div class="hover-border-legend"><span><i class="border-swatch observer"></i> Blue border = observer</span><span><i class="border-swatch target"></i> Yellow border = target</span></div>
        <div class="footer-row">
          <div class="footer-left">${game.i18n.localize('SF2E_SIGHTLINES.OVERRIDE_INDICATOR.TOOLTIP_LEFT_CLICK')}</div>
          <div class="footer-right">${game.i18n.localize('SF2E_SIGHTLINES.OVERRIDE_INDICATOR.TOOLTIP_RIGHT_CLICK')}</div>
        </div>
        <div class="footer-row">
          <div class="footer-left"></div>
          <div class="footer-right">${game.i18n.localize('SF2E_SIGHTLINES.OVERRIDE_INDICATOR.TOOLTIP_SHIFT_RIGHT_CLICK')}</div>
        </div>
      </div>
    `;

    this.#bindQueueControls();
    this.#bindRowContextMenus();
  }

  #ensureStyles() {
    const existing = document.getElementById('sf2e-sightlines-override-indicator-styles');
    // Read size preference (client setting); default medium
    let size = 'medium';
    try {
      size = game.settings.get(MODULE_ID, 'avsChangesIndicatorSize') || 'medium';
    } catch { /* setting might not exist yet during early loads */ }
    if (existing && this._lastStyleSize === size) return;

    const presets = {
      small: { box: 34, font: 15, badgeFont: 12, badgePadX: 5, badgePadY: 2, badgeOffset: 5, tipFont: 12, tipPad: 6 },
      medium: { box: 42, font: 18, badgeFont: 12, badgePadX: 6, badgePadY: 2, badgeOffset: 6, tipFont: 12, tipPad: 6 },
      large: { box: 52, font: 22, badgeFont: 12, badgePadX: 7, badgePadY: 3, badgeOffset: 7, tipFont: 13, tipPad: 7 },
      xlarge: { box: 64, font: 26, badgeFont: 13, badgePadX: 8, badgePadY: 4, badgeOffset: 8, tipFont: 14, tipPad: 8 },
    };
    const p = presets[size] || presets.medium;

    const css = `
      .sf2e-sightlines-override-indicator {
        position: fixed; top: 60%; left: 10px; width: ${p.box}px; height: ${p.box}px; display: none; align-items: center; justify-content: center; cursor: move; z-index: 1001; transition: transform .15s ease; user-select: none;
      }
      .sf2e-sightlines-override-indicator--visible { display: flex; }
      .sf2e-sightlines-override-indicator.dragging { cursor: grabbing; transform: scale(1.06); }
      .sf2e-sightlines-override-indicator .indicator-icon { font-size: ${p.font}px; color: var(--warning); }
      .sf2e-sightlines-override-indicator .indicator-badge,
      .sf2e-sightlines-override-indicator .queue-badge,
      .sf2e-sightlines-override-indicator .indicator-round-change { background: var(--bg-raised); border: 1px solid var(--border-strong); border-radius: var(--radius-sm); color: var(--text-1); font-family: var(--font-data); font-weight: 600; line-height: 1; }
      .sf2e-sightlines-override-indicator .indicator-badge { position: absolute; top: -8px; right: -6px; padding: ${p.badgePadY}px ${p.badgePadX}px; font-size: ${p.badgeFont}px; min-width: 18px; text-align: center; }
      .sf2e-sightlines-override-indicator .indicator-queue { position: absolute; bottom: -8px; right: -6px; }
      .sf2e-sightlines-override-indicator .queue-badge { display: flex; align-items: center; gap: 3px; padding: 2px 4px; font-size: 12px; }
      .sf2e-sightlines-override-indicator .indicator-round-change { position: absolute; bottom: -6px; left: -6px; display: none; align-items: center; justify-content: center; width: 20px; height: 20px; font-size: 12px; }

      .sf2e-sightlines-override-tooltip { position: fixed; min-width: 300px; max-width: 450px; z-index: 1002; font-size: ${p.tipFont}px; display: flex; flex-direction: column; max-height: min(80vh, 600px); }
      .sf2e-sightlines-override-tooltip .tip-header { padding: ${p.tipPad}px ${p.tipPad}px 6px ${p.tipPad}px; font-weight: 600; flex-shrink: 0; }
      .sf2e-sightlines-override-tooltip .tip-header > i { color: var(--warning); }
      .sf2e-sightlines-override-tooltip .tip-content-scrollable { overflow-y: auto; overflow-x: hidden; max-height: 250px; min-height: 50px; padding: 0 ${p.tipPad}px; flex: 1 1 auto; }
      .sf2e-sightlines-override-tooltip .tip-footer { padding: 6px ${p.tipPad}px ${p.tipPad}px ${p.tipPad}px; flex-shrink: 0; display: flex; flex-direction: column; gap: 4px; color: var(--text-2); }
      .sf2e-sightlines-override-tooltip .footer-row { display: flex; justify-content: space-between; align-items: center; white-space: nowrap; }
      .sf2e-sightlines-override-tooltip .footer-left { flex: 0 0 auto; }
      .sf2e-sightlines-override-tooltip .footer-right { flex: 0 0 auto; text-align: right; }
      .sf2e-sightlines-override-tooltip .queue-navigation { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 6px; }
      .sf2e-sightlines-override-tooltip .queue-navigation button { min-width: 0; }
      .sf2e-sightlines-override-tooltip .queue-navigation button span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .sf2e-sightlines-override-tooltip .queue-position { font-family: var(--font-data); white-space: nowrap; }
      .sf2e-sightlines-override-tooltip .hover-border-legend { display: flex; justify-content: space-between; gap: 10px; }
      .sf2e-sightlines-override-tooltip .hover-border-legend span { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
      .sf2e-sightlines-override-tooltip .border-swatch { display: inline-block; width: 10px; height: 10px; border: 2px solid; border-radius: 2px; }
      .sf2e-sightlines-override-tooltip .border-swatch.observer { border-color: ${cssHex(OBSERVER_HIGHLIGHT)}; }
      .sf2e-sightlines-override-tooltip .border-swatch.target { border-color: ${cssHex(TARGET_HIGHLIGHT)}; }
      .sf2e-sightlines-override-tooltip .tip-group { margin-top: 4px; }
      .sf2e-sightlines-override-tooltip .tip-group-header { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-top: 4px; }
      .sf2e-sightlines-override-tooltip .tip-subheader { font-weight: 600; }
      .sf2e-sightlines-override-tooltip .moving-token-indicator { margin-left: 8px; }
      .sf2e-sightlines-override-tooltip .tip-group-body { margin-top: 2px; }
      .sf2e-sightlines-override-tooltip .tip-row { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: center; padding: 4px 6px; border-top: 1px solid var(--border-divider); cursor: pointer; }
      .sf2e-sightlines-override-tooltip .tip-row:first-of-type { border-top: none; }
      .sf2e-sightlines-override-tooltip .tip-row:hover { background: var(--bg-raised); }
      .sf2e-sightlines-override-tooltip .who { flex: 1 1 120px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .sf2e-sightlines-override-tooltip .state-pair,
      .sf2e-sightlines-override-tooltip .auto-cover-result,
      .sf2e-sightlines-override-tooltip .reasons { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
      .sf2e-sightlines-override-tooltip .state-pair > .fa-arrow-right { margin: 0 2px; color: var(--text-2); }
      .sf2e-sightlines-override-tooltip .state-indicator { color: var(--pv-state, var(--text-2)); }
      .sf2e-sightlines-override-tooltip .state-name { color: var(--text-1); }
      .sf2e-sightlines-override-tooltip .reasons,
      .sf2e-sightlines-override-tooltip .tip-deferred { color: var(--text-2); }
      .sf2e-sightlines-override-tooltip .stealth-position-bypass-badge { display: inline-flex; align-items: center; gap: 4px; padding: 1px 5px; border: 1px solid var(--border-strong); border-radius: var(--radius-sm); background: var(--bg-raised); color: var(--text-1); white-space: nowrap; }
      .sf2e-sightlines-override-tooltip .tip-empty { color: var(--text-2); padding: 8px 0; }
    `;
    if (existing) {
      existing.textContent = css;
    } else {
      const style = document.createElement('style');
      style.id = 'sf2e-sightlines-override-indicator-styles';
      style.textContent = css;
      document.head.appendChild(style);
    }
    this._lastStyleSize = size;
  }
}

const overrideValidationIndicator = OverrideValidationIndicator.getInstance();
globalThis.Hooks?.on?.('canvasPan', (_canvas, position) => {
  overrideValidationIndicator.refreshRowTokenLabelZoom(position?.scale);
});
export default overrideValidationIndicator;
export { OverrideValidationIndicator };
