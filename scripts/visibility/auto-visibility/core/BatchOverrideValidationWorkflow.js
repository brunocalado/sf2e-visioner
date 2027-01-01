/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

export class BatchOverrideValidationWorkflow {
  #getLastMovedTokenId;
  #isTokenMovementActive;
  #overrideValidationManager;
  #warn;

  constructor({
    getLastMovedTokenId = () => null,
    isTokenMovementActive = () => false,
    overrideValidationManager = null,
    warn = () => {},
  } = {}) {
    this.#getLastMovedTokenId = getLastMovedTokenId;
    this.#isTokenMovementActive = isTokenMovementActive;
    this.#overrideValidationManager = overrideValidationManager;
    this.#warn = warn;
  }

  async runBeforeResultApplication({ isMovementBatch = false } = {}) {
    const tokenId = this.#getLastMovedTokenId();
    if (isMovementBatch) {
      return { queued: false, tokenId, skipped: 'movement-batch' };
    }

    if (this.#isTokenMovementActive()) {
      return { queued: false, tokenId, skipped: 'active-movement' };
    }

    if (!tokenId || !this.#overrideValidationManager) {
      return { queued: false, tokenId };
    }

    const hasQueuedMovementValidation =
      this.#overrideValidationManager.hasQueuedValidation?.(tokenId) === true;
    if (!hasQueuedMovementValidation) {
      return { queued: false, tokenId, skipped: 'non-movement-batch' };
    }

    try {
      await this.#overrideValidationManager.processQueuedValidations();
      return { queued: true, tokenId };
    } catch (error) {
      this.#warn('SF2e Sightlines | Error processing override validation in batch:', error);
      return { queued: false, tokenId, error };
    }
  }
}
