/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/**
 * CoverUIManager.js
 * Manages UI elements for auto-cover functionality
 */
import { COVER_STATES, MODULE_ID, SYSTEM_ID, TOOLKIT_ID } from '../../constants.js';
import { getCoverBonusByState, getCoverLabel } from '../../helpers/cover-helpers.js';
import { getCoverBetween } from '../../utils.js';
import { CoverQuickOverrideDialog } from '../QuickOverrideDialog.js';
import autoCoverSystem from './AutoCoverSystem.js';

// A cover level as the chip the module's windows use: its icon and its name
function coverChip(state) {
  const { icon, cssClass } = COVER_STATES[state] ?? COVER_STATES.none;
  return `<span class="sf-state pv-state-chip ${cssClass}"><i class="${icon}" inert></i><span>${getCoverLabel(state)}</span></span>`;
}

// One remark beside the roll's DC, for the GM. `indicatorClass` is what the hooks look for.
function rollNote(indicatorClass, tooltip, content) {
  return `<span class="${indicatorClass} pv-roll-note ${MODULE_ID} ${TOOLKIT_ID}" data-tooltip="${tooltip}" data-tooltip-direction="UP">${content}</span>`;
}

const CHANGED_TO = '<i class="fas fa-arrow-right" inert></i>';

export class CoverUIManager {
  constructor() {
    this.autoCoverSystem = autoCoverSystem;
  }

  _shouldUseSubmitButtonFallback(dialog) {
    const ctx = dialog?.context ?? {};
    const options = Array.from(ctx.options || []);

    if (ctx.type === 'saving-throw') return true;
    if (ctx.type === 'attack-roll' || ctx.type === 'strike-attack-roll') return true;
    if (ctx.type === 'action-check' && ctx.action === 'attack') return true;

    const domains = Array.isArray(ctx.domains) ? ctx.domains : [];
    const isAttack = domains.includes('attack') || domains.includes('attack-roll');
    if (isAttack) return true;

    const isStealthInitiative =
      ctx.type === 'initiative' &&
      (options.includes('check:statistic:base:stealth') ||
        options.includes('stealth-check') ||
        ctx.slug === 'stealth' ||
        ctx.statistic === 'stealth' ||
        ctx.statistic?.slug === 'stealth');

    return isStealthInitiative;
  }

  /**
   * Injects cover override UI into a roll/dialog (buttons + roll binding)
   * @param {Dialog} dialog - The check modifiers dialog
   * @param {HTMLElement} html - Dialog HTML
   * @param {string} state - Detected cover state to preselect
   * @param {Token} target - The defending/observed token
   * @param {(args: { chosen: string, dialog: any, dctx: any, subject: Token|null, target: Token|null, targetActor: Actor|null, originalState: string }) => void} [onChosen]
   *        Optional callback to handle chosen state on roll. If omitted, a default AC effect + override store is applied.
   */
  async injectDialogCoverUI(dialog, html, state, target, manualCover, onChosen) {
    try {
      const allowOverride = manualCover === 'none';

      if (html && !html.querySelector('.pv-cover-override')) {
        const current = dialog?._pvCoverOverride ?? state ?? 'none';
        const container = document.createElement('div');
        container.className = 'pv-cover-override';
        container.style.margin = '6px 0 8px 0';
        container.innerHTML = `
                    <div class="pv-cover-row" style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
                      <div class="pv-cover-title" style="font-weight:600;">${game.i18n?.localize?.('SF2E_SIGHTLINES.UI.COVER_OVERRIDE') ?? 'Cover'}</div>
                      ${allowOverride ? '<div class="pv-cover-buttons" style="display:flex; gap:6px;"></div>' : `<div class="pv-cover-manual" style="display:flex;">Manual cover detected, override unavailable</div>`}
                    </div>
                `;
        if (allowOverride) {
          const btns = container.querySelector('.pv-cover-buttons');
          const states = ['none', 'lesser', 'standard', 'greater'];
          for (const s of states) {
            const label = getCoverLabel(s);
            const bonus = getCoverBonusByState(s);
            const isActive = s === current;
            const cfg = COVER_STATES?.[s] || {};
            const iconClass =
              cfg.icon ||
              (s === 'none'
                ? 'fas fa-shield-slash'
                : s === 'lesser'
                  ? 'fa-regular fa-shield'
                  : s === 'standard'
                    ? 'fas fa-shield-alt'
                    : 'fas fa-shield');
            const color = cfg.color || 'inherit';
            const tooltip = `${label}${bonus > 0 ? ` (+${bonus})` : ''}`;
            btns.insertAdjacentHTML(
              'beforeend',
              `
                        <button type="button" class="pv-cover-btn${isActive ? ' active' : ''}" data-state="${s}" data-tooltip="${tooltip}" data-tooltip-direction="UP" aria-label="${tooltip}" style="width:28px; height:28px; padding:0; line-height:0; border:1px solid rgba(255,255,255,0.2); border-radius:6px; background:${isActive ? 'var(--color-bg-tertiary, rgba(0,0,0,0.2))' : 'transparent'}; color:inherit; cursor:pointer; display:inline-flex; align-items:center; justify-content:center;">
                          <i class="${iconClass}" style="color:${color}; display:block; width:18px; height:18px; line-height:18px; text-align:center; font-size:16px; margin:0;"></i>
                        </button>
                    `,
            );
          }
        }

        const anchor =
          html.querySelector('.roll-mode-panel') ?? html.querySelector('.dialog-buttons');
        anchor?.before(container);
        dialog.setPosition();
        if (allowOverride) {
          container.addEventListener('click', (ev) => {
            try {
              const btn = ev.target.closest('.pv-cover-btn');
              if (!btn) return;
              const sel = btn.dataset.state || 'none';
              dialog._pvCoverOverride = sel;
              container.querySelectorAll('.pv-cover-btn').forEach((el) => {
                const active = el.dataset?.state === sel;
                el.classList.toggle('active', active);
                el.style.background = active
                  ? 'var(--color-bg-tertiary, rgba(0,0,0,0.2))'
                  : 'transparent';
              });
            } catch (e) {
              console.error('SF2e Sightlines | Error in cover override button click:', e);
            }
          });
        }
      }

      // Ensure current roll uses selected (or auto) cover via dialog injection
      try {
        const getFirstMatch = (...selectors) => {
          for (const selector of selectors) {
            const el = html?.querySelector(selector);
            if (el) return el;
          }
          return null;
        };
        const selectors = ['button.roll'];
        if (this._shouldUseSubmitButtonFallback(dialog)) {
          selectors.push('button[type=submit]', 'button[type="submit"]');
        }
        const rollBtnEl = getFirstMatch(...selectors);
        if (rollBtnEl && !rollBtnEl.dataset?.pvCoverBind) {
          rollBtnEl.dataset.pvCoverBind = '1';
          rollBtnEl.addEventListener(
            'click',
            () => {
              try {
                const dctx = dialog?.context || {};
                const tgt = dctx?.target || target;
                const tgtActor = tgt?.actor;
                if (!tgtActor) return;
                const chosen =
                  manualCover !== 'none'
                    ? manualCover
                    : (dialog?._pvCoverOverride ?? state ?? 'none');
                const subjectToken = dctx?.actor?.token;
                const subjectActor = dctx?.actor || null;

                // Delegate to callback if provided
                if (typeof onChosen === 'function') {
                  try {
                    dctx._sightlinesRollId = foundry?.utils?.randomID?.();
                    onChosen({
                      chosen,
                      dialog,
                      dctx,
                      subject: subjectToken,
                      subjectActor,
                      target: tgt,
                      targetActor: tgtActor,
                      originalState: state,
                      rollId: dctx._sightlinesRollId,
                    });
                  } catch (cbErr) {
                    console.warn('SF2e Sightlines | onChosen callback failed:', cbErr);
                  }
                  return;
                }
              } catch (_) { }
            },
            true,
          );
        }
      } catch (e) {
        console.error('SF2e Sightlines | Error in dialog roll button handler:', e);
      }
    } catch (err) {
      console.warn('SF2e Sightlines | injectDialogCoverUI failed:', err);
    }
  }

  // Popup/keybind/dialog helpers
  async isHoldingCoverOverrideKey() {
    try {
      const keybinding = game.keybindings.get(MODULE_ID, 'holdCoverOverride');
      if (!keybinding?.[0]) return false;
      const binding = keybinding[0];
      const keyboard = game.keyboard;
      if (!keyboard) return false;
      let keyCode = binding.key;
      if (keyCode.startsWith('Key')) keyCode = keyCode.replace('Key', '');
      const isKeyPressed = keyboard.downKeys.has(keyCode) || keyboard.downKeys.has(binding.key);
      return isKeyPressed;
    } catch (e) {
      console.warn('SF2e Sightlines | Error checking keybind:', e);
      return false;
    }
  }

  async openCoverQuickOverrideDialog(initialState = 'none', manualCover, isStealthContext = false) {
    return new Promise((resolve) => {
      try {
        const app = new CoverQuickOverrideDialog(initialState, manualCover, { isStealthContext });
        app.setResolver(resolve);
        app.render(true);
      } catch (e) {
        resolve(null);
      }
    });
  }

  async getCoverPopupChosenState(state, manualCover) {
    const isHoldingOverrideKey = await this.isHoldingCoverOverrideKey();
    if (!isHoldingOverrideKey) return null;
    try {
      const chosen = await this.openCoverQuickOverrideDialog(state, manualCover);
      return chosen;
    } catch (e) {
      console.warn('SF2e Sightlines | Failed to open cover override dialog:', e);
      return null;
    }
  }

  /**
   * Show popup and return the chosen cover state (or null if cancelled/no override).
   * No effect/stat/actor logic here; only UI.
   */
  async showPopupAndApply(detectedState, manualCover) {
    try {
      if (game.user.flags?.[SYSTEM_ID]?.settings?.showCheckDialogs) {
        return;
      }
      const chosen = await this.getCoverPopupChosenState(detectedState, manualCover);
      return { chosen, rollId: foundry?.utils?.randomID?.() };
    } catch (e) {
      console.warn('SF2e Sightlines | Popup error in CoverUIManager:', e);
      return { chosen: null };
    }
  }

  /**
   * Injects a cover override indicator into a chat message
   * @param {ChatMessage} message - The chat message
   * @param {HTMLElement} html - The message HTML element
   */
  async injectCoverOverrideIndicator(message, html, shouldShow = true) {
    try {
      // Only show override indicators to GMs
      if (!game.user.isGM || !shouldShow) {
        return;
      }

      // Check if this message has cover override information
      let overrideInfo = message?.flags?.[MODULE_ID]?.coverOverride;
      let ruleElementBlocks = message?.flags?.[MODULE_ID]?.ruleElementBlocks;
      let offGuardSuppression = message?.flags?.[MODULE_ID]?.offGuardSuppression;
      let coverAdjustment = message?.flags?.[MODULE_ID]?.coverAdjustment;

      // Also check for manual cover by examining the message for token references
      let manualCoverInfo = null;
      try {
        // Try to extract token information from the message to check manual cover
        const messageFlags = message?.flags || {};

        // Look for target token information in message flags or content
        let targetTokenId = this.autoCoverSystem.normalizeTokenRef(
          messageFlags?.[SYSTEM_ID]?.context?.target?.token,
        );
        let actorTokenId = messageFlags?.[SYSTEM_ID]?.context?.token;

        if (targetTokenId && actorTokenId) {
          const targetToken = canvas?.tokens?.get?.(targetTokenId);
          const actorToken = canvas?.tokens?.get?.(actorTokenId);

          if (targetToken && actorToken) {
            // Import and use getCoverBetween to check for manual cover
            const manualCover = getCoverBetween(actorToken, targetToken);

            if (manualCover && manualCover !== 'none') {
              manualCoverInfo = {
                state: manualCover,
                source: 'manual',
              };
            }
          }
        }
      } catch (manualCheckError) {
        console.error(
          'SF2e Sightlines | Could not check manual cover for message:',
          manualCheckError,
        );
      }

      // If no override info and no manual cover, nothing to show
      if (
        !overrideInfo &&
        !manualCoverInfo &&
        !ruleElementBlocks &&
        !offGuardSuppression &&
        !coverAdjustment
      ) {
        return;
      }

      // Check if indicator already exists to avoid duplicates
      if (
        html.querySelector(
          '.sf2e-sightlines-cover-override-indicator, .sf2e-sightlines-cover-manual-indicator, .sf2e-sightlines-cover-rule-element-indicator, .sf2e-sightlines-off-guard-suppression-indicator, .sf2e-sightlines-cover-adjustment-indicator',
        )
      ) {
        return;
      }

      let indicatorHtml = '';

      // Handle override indicator
      if (overrideInfo) {
        const { originalDetected, finalState, overrideSource } = overrideInfo;

        // Get human-readable labels
        const originalLabel = getCoverLabel(originalDetected);
        const finalLabel = getCoverLabel(finalState);

        // Create compact override indicator with crossed-out original and hover tooltip
        const tooltipText =
          overrideSource === 'popup'
            ? `Cover overridden via keybind popup`
            : overrideSource === 'dialog'
              ? `Cover overridden in roll dialog`
              : `Cover overridden`;

        indicatorHtml += rollNote(
          'sf2e-sightlines-cover-override-indicator',
          `${tooltipText}: ${originalLabel} → ${finalLabel}`,
          `${coverChip(originalDetected)}${CHANGED_TO}${coverChip(finalState)}`,
        );
      }

      // Handle manual cover indicator
      if (manualCoverInfo) {
        const { state } = manualCoverInfo;
        const coverLabel = getCoverLabel(state);
        const coverBonus = getCoverBonusByState(state);

        const tooltipText = `Manual cover applied: ${coverLabel}${coverBonus > 0 ? ` (+${coverBonus})` : ''}`;

        indicatorHtml += rollNote(
          'sf2e-sightlines-cover-manual-indicator',
          tooltipText,
          `<i class="fas fa-hand-paper" inert></i>${coverChip(state)}`,
        );
      }

      // Handle rule element blocks indicator
      if (ruleElementBlocks && ruleElementBlocks.length > 0) {
        try {
          const blockerNameSet = new Set(ruleElementBlocks.map(b => b.blockerName));
          const blockerNames = Array.from(blockerNameSet).join(', ');
          const tooltip = `Rule element prevented ${blockerNames} from granting cover`;
          indicatorHtml += rollNote(
            'sf2e-sightlines-cover-rule-element-indicator',
            tooltip,
            '<i class="fas fa-magic" inert></i><i class="fas fa-ban" inert></i>',
          );
        } catch (e) { }
      }

      if (offGuardSuppression) {
        try {
          const featureName = offGuardSuppression?.label || 'Deny Advantage';
          const state = offGuardSuppression?.visibilityState || 'hidden';
          const preventedModifier = offGuardSuppression?.preventedModifier ?? -2;
          const attackerName = offGuardSuppression?.attackerName || 'attacker';
          const defenderName = offGuardSuppression?.defenderName || 'defender';
          const tooltip =
            `${featureName}: ${defenderName} is not off-guard to ${state} ${attackerName} ` +
            `(${preventedModifier} AC penalty prevented)`;

          indicatorHtml += rollNote(
            'sf2e-sightlines-off-guard-suppression-indicator',
            tooltip,
            '<i class="fas fa-book" inert></i><i class="fas fa-user-shield" inert></i>',
          );
        } catch (e) { }
      }

      if (coverAdjustment) {
        try {
          const { originalState, finalState, sources } = coverAdjustment;
          const originalLabel = getCoverLabel(originalState);
          const finalLabel = getCoverLabel(finalState);
          const sourceList = Array.isArray(sources) ? sources.join(', ') : '';
          const tooltip =
            game.i18n?.localize?.('SF2E_SIGHTLINES.UI.COVER_ADJUSTMENT_TOOLTIP')
              ?.replace?.('{ORIGINAL}', originalLabel)
              ?.replace?.('{FINAL}', finalLabel)
              ?.replace?.('{SOURCES}', sourceList) ||
            `Cover adjusted by rule element: ${originalLabel} → ${finalLabel}`;

          indicatorHtml += rollNote(
            'sf2e-sightlines-cover-adjustment-indicator',
            tooltip,
            `<i class="fas fa-wand-magic-sparkles" inert></i>${coverChip(originalState)}${CHANGED_TO}${coverChip(finalState)}`,
          );
        } catch (e) {}
      }

      if (!indicatorHtml) return;

      // Find the specific AC span element (the adjusted AC value)
      const acSpan = html.querySelector('.target-dc .adjusted');
      const targetDcElement = html.querySelector('.target-dc');

      if (acSpan) {
        // Insert the indicator right after the AC span (inline)
        acSpan.insertAdjacentHTML('afterend', indicatorHtml);
      } else if (targetDcElement) {
        // The last span that only holds a number should be the final AC
        const acNumberSpan = [...targetDcElement.querySelectorAll('span')]
          .filter((span) => /^\d+$/.test(span.textContent.trim()))
          .at(-1);

        if (acNumberSpan) {
          acNumberSpan.insertAdjacentHTML('afterend', indicatorHtml);
        } else if (targetDcElement.innerHTML.includes(')')) {
          // Look for the closing parenthesis and insert before it
          targetDcElement.innerHTML = targetDcElement.innerHTML.replace(
            ')',
            () => indicatorHtml + ')',
          );
        } else {
          targetDcElement.insertAdjacentHTML('beforeend', indicatorHtml);
        }
      } else {
        // Fallback: any element with target or AC in the class name, then the attack roll
        const fallbackTarget =
          html.querySelector('[class*="target"], [class*="ac"], [class*="dc"]') ??
          [...html.querySelectorAll('.attack-roll, .dice-roll')].at(-1);

        if (fallbackTarget) {
          fallbackTarget.insertAdjacentHTML('afterend', indicatorHtml);
        } else {
          (html.querySelector('.message-content') ?? html).insertAdjacentHTML(
            'afterbegin',
            indicatorHtml,
          );
        }
      }
    } catch (e) {
      console.warn('SF2e Sightlines | Failed to inject cover override indicator:', e);
    }
  }

  /**
   * Checks if a chat message should have a cover override indicator
   * @param {ChatMessage} message - The chat message to check
   * @returns {Promise<boolean>} True if the message has override information or manual cover
   */
  async shouldShowCoverOverrideIndicator(message, shouldShow = true) {
    try {
      if (!game.user.isGM || !shouldShow) {
        return false;
      }

      const hasOverride = !!message?.flags?.[MODULE_ID]?.coverOverride;
      const hasRuleElementBlocks = !!message?.flags?.[MODULE_ID]?.ruleElementBlocks;
      const hasOffGuardSuppression = !!message?.flags?.[MODULE_ID]?.offGuardSuppression;
      const hasCoverAdjustment = !!message?.flags?.[MODULE_ID]?.coverAdjustment;

      // Also check for manual cover
      let hasManualCover = false;
      try {
        const messageFlags = message?.flags || {};
        let targetTokenId = this.autoCoverSystem.normalizeTokenRef(
          messageFlags?.[SYSTEM_ID]?.context?.target?.token,
        );
        let actorTokenId = messageFlags?.[SYSTEM_ID]?.context?.token;

        if (targetTokenId && actorTokenId) {
          const targetToken = canvas?.tokens?.get?.(targetTokenId);
          const actorToken = canvas?.tokens?.get?.(actorTokenId);

          if (targetToken && actorToken) {
            const manualCover = getCoverBetween(actorToken, targetToken);
            hasManualCover = manualCover && manualCover !== 'none';
          }
        }
      } catch (manualCheckError) {
        console.error(
          'SF2e Sightlines | Could not check manual cover for shouldShow:',
          manualCheckError,
        );
      }

      return (
        hasOverride ||
        hasManualCover ||
        hasRuleElementBlocks ||
        hasOffGuardSuppression ||
        hasCoverAdjustment
      );
    } catch (e) {
      console.warn('SF2e Sightlines | Error in shouldShowCoverOverrideIndicator:', e);
      return false;
    }
  }
}

// Singleton instance
const coverUIManager = new CoverUIManager(autoCoverSystem);
export default coverUIManager;
