/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { CoverQuickOverrideDialog } from '../QuickOverrideDialog.js';
import { StealthInitiativeCoverWaitingDialog } from '../StealthInitiativeCoverWaitingDialog.js';
import { requestGMStealthInitiativeCover } from '../../services/socket.js';
import { higherStealthCoverState } from './usecases/stealth-observer-analysis.js';
import { saveStealthInitiativeCoverChoice } from './stealth-initiative-cover-choice.js';

class StealthInitiativeCoverCoordinator {
  async resolveCoverState({ hider, suggestedState, manualCoverState = 'none' }) {
    if (manualCoverState && manualCoverState !== 'none') {
      return higherStealthCoverState(manualCoverState, suggestedState);
    }

    if (game.user?.isGM) {
      return this.openCoverDialog(hider?.name ?? '', suggestedState, {
        tokenId: hider?.document?.id ?? hider?.id,
        combatId: game.combat?.id,
      });
    }

    return this._requestFromGM(hider, suggestedState);
  }

  async openCoverDialog(hiderName, suggestedState, { tokenId, combatId } = {}) {
    try {
      const title =
        game.i18n
          ?.localize?.('SF2E_SIGHTLINES.DIALOG_TITLES.STEALTH_INITIATIVE_COVER')
          ?.replace?.('{NAME}', hiderName) ?? `Set Cover — ${hiderName}'s Stealth Roll`;
      const confirmLabel = game.i18n?.localize?.('SF2E_SIGHTLINES.UI.SET_COVER') ?? 'Set Cover';

      const chosen = await new Promise((resolve) => {
        const app = new CoverQuickOverrideDialog(suggestedState, 'none', {
          isStealthContext: true,
          title,
          confirmLabel,
        });
        app.setResolver(resolve);
        app.render(true);
      });

      if (chosen !== null && chosen !== undefined) {
        await saveStealthInitiativeCoverChoice({ combatId, tokenId, state: chosen });
      }
      return chosen ?? suggestedState;
    } catch (e) {
      console.warn('SF2e Sightlines | Failed to open stealth-initiative cover dialog:', e);
      return suggestedState;
    }
  }

  async _requestFromGM(hider, suggestedState) {
    const answer = requestGMStealthInitiativeCover({
      hiderTokenId: hider?.document?.id ?? hider?.id ?? null,
      combatId: game.combat?.id,
      suggestedState,
    });
    if (!answer) return suggestedState;

    let waitingDialog = null;
    try {
      waitingDialog = new StealthInitiativeCoverWaitingDialog();
      waitingDialog.render(true);
    } catch (_) { }
    try {
      return (await answer) ?? suggestedState;
    } finally {
      waitingDialog?.close();
    }
  }
}

const stealthInitiativeCoverCoordinator = new StealthInitiativeCoverCoordinator();
export default stealthInitiativeCoverCoordinator;
export { StealthInitiativeCoverCoordinator };
