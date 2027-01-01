/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID } from '../../../constants.js';
import { ActionQualifier } from '../../../rule-elements/operations/ActionQualifier.js';
import { getStealthBypassEffects } from '../../../items/stealth-prerequisite-items.js';
import { FeatsHandler } from '../../services/FeatsHandler.js';
import { applySneakCoverSuggestions } from './sneak-cover-bonus.js';
import {
  applySneakVisualFilters,
  getSneakDialogFilteredOutcomes,
} from './sneak-dialog-filtering.js';
import {
  prepareSneakOutcomeContexts,
  recalculateSneakPositionOutcomes,
} from './sneak-outcome-context.js';
import { viewportEmptiedRows } from '../BaseAction/base-action-empty-rows.js';

export async function prepareSneakDialogContext(app, context) {
  const movementType = getSneakMovementType(app.sneakingToken);

  await app._captureCurrentEndPositionsForOutcomes(app.outcomes);

  const filteredOutcomes = await getSneakDialogFilteredOutcomes(app, {
    includeDefeated: true,
    preserveOverrides: true,
  });

  await app._extractPositionTransitions(filteredOutcomes);
  applySneakCoverSuggestions(app, filteredOutcomes);
  await recalculateSneakPositionOutcomes(app, filteredOutcomes, {
    refreshLiveEndVisibility: true,
  });
  storeInitialAvsOutcomes(filteredOutcomes);

  const processedOutcomes = prepareSneakOutcomeContexts(app, filteredOutcomes, {
    currentVisibilityMode: 'dialog',
    includeOldVisibility: true,
    oldStatePreference: 'currentFirst',
    useSneakerOverrideFlags: true,
  });
  let sortedOutcomes = app._sortOutcomesByQualification(
    applySneakVisualFilters(processedOutcomes, {
      hideFoundryHidden: app.hideFoundryHidden,
    }),
  );
  sortedOutcomes = applySneakVisualFilters(sortedOutcomes, {
    showChangesOnly: app.showChangesOnly,
  });

  syncSneakActionableState(app, sortedOutcomes);
  assignSneakBaseContext(app, context, sortedOutcomes);

  app.outcomes = processedOutcomes;
  context.sneakDistance = await buildSneakDistanceContext(app, movementType);
  context.prereqBadges = await buildSneakPrereqBadges(app);

  Object.assign(context, app.buildCommonContext(sortedOutcomes));
  context.viewportEmptied = await viewportEmptiedRows(app, sortedOutcomes, () =>
    listSneakRows(app),
  );
  context.sneakAllowExtendedEndStates = game.settings.get(
    MODULE_ID,
    'sneakAllowHiddenUndetectedEndPosition',
  );

  return context;
}

// The rows the window would list, without the position capture the real render does first.
async function listSneakRows(app) {
  const filtered = await getSneakDialogFilteredOutcomes(app, { includeDefeated: true });
  const rows = prepareSneakOutcomeContexts(app, filtered, {
    currentVisibilityMode: 'dialog',
    includeOldVisibility: true,
    oldStatePreference: 'currentFirst',
    useSneakerOverrideFlags: true,
  });
  return applySneakVisualFilters(rows, {
    hideFoundryHidden: app.hideFoundryHidden,
    showChangesOnly: app.showChangesOnly,
  });
}

export function getSneakMovementType(sneakingToken) {
  try {
    const raw = sneakingToken?.document?.movementAction || sneakingToken?.document?.movementType;
    const value = String(raw || '').toLowerCase();
    if (['walk', 'land', 'ground', 'move'].includes(value)) return 'walk';
    if (['stride'].includes(value)) return 'stride';
    if (['leap'].includes(value)) return 'leap';
    if (['climb'].includes(value)) return 'climb';
    if (['fly', 'flying'].includes(value)) return 'fly';
    if (['swim'].includes(value)) return 'swim';
    if (['burrow'].includes(value)) return 'burrow';
    if (['teleport'].includes(value)) return 'teleport';
    if (['deploy'].includes(value)) return 'deploy';
    if (['travel'].includes(value)) return 'travel';
  } catch {
    /* Default to walk */
  }

  return 'walk';
}

function storeInitialAvsOutcomes(outcomes) {
  outcomes.forEach((outcome) => {
    if (outcome._initialAVSOutcome) return;

    outcome._initialAVSOutcome = {
      newVisibility: outcome.newVisibility,
      outcome: outcome.outcome,
      rollTotal: outcome.rollTotal,
    };
  });
}

function syncSneakActionableState(app, sortedOutcomes) {
  sortedOutcomes.forEach((processedOutcome, index) => {
    if (app.outcomes[index]) {
      app.outcomes[index].hasActionableChange = processedOutcome.hasActionableChange;
    }
  });
}

function assignSneakBaseContext(app, context, sortedOutcomes) {
  context.sneaker = {
    name: app.sneakingToken.name,
    image: app.resolveTokenImage(app.sneakingToken),
    actionType: 'sneak',
    actionLabel: 'Enhanced sneak action results with position tracking',
  };

  context.sneakingToken = app.sneakingToken;
  context.outcomes = sortedOutcomes;
  context.ignoreAllies = !!app.ignoreAllies;
  context.hideFoundryHidden = !!app.hideFoundryHidden;
  context.showChangesOnly = !!app.showChangesOnly;
  context.hasPositionData = app._hasPositionData;
  context.positionDisplayMode = app._positionDisplayMode;
  app._lastRenderedOutcomes = sortedOutcomes;
}

async function buildSneakDistanceContext(app, movementType) {
  try {
    const { SneakSpeedService } = await import('../../services/SneakSpeedService.js');
    const actor = app.sneakingToken?.actor || app.sneakingToken;
    const baseSpeed = Number(actor?.system?.movement?.speeds?.land?.value ?? 0) || 0;
    const originalSpeed = getOriginalSneakSpeed(app, baseSpeed);
    const maxFeet = await SneakSpeedService.getSneakMaxDistanceFeet(app.sneakingToken);
    const multiplier = getSneakSpeedMultiplier(app);
    const movementLabel = game.i18n.localize(`SF2E_SIGHTLINES.MOVEMENT.${movementType}`);
    const { supported, speedVal } = getSneakMovementSupport(actor, movementType);

    return {
      maxFeet,
      baseSpeed: originalSpeed,
      multiplier,
      tooltip: buildSneakDistanceTooltip(originalSpeed, multiplier),
      movementType,
      movementLabel,
      movementIcon: getSneakMovementIcon(movementType),
      supported,
      speed: speedVal,
      statusClass: supported ? 'ok' : 'warn',
      supportTooltip: supported
        ? `${movementLabel} speed: ${speedVal} ft`
        : `${movementLabel} speed unavailable for this actor`,
    };
  } catch {
    return undefined;
  }
}

function getOriginalSneakSpeed(app, baseSpeed) {
  try {
    const flagVal = app.sneakingToken?.actor?.getFlag?.(MODULE_ID, 'sneak-original-walk-speed');
    if (Number.isFinite(Number(flagVal)) && Number(flagVal) > 0) return Number(flagVal);
  } catch {
    /* Use base speed */
  }

  return baseSpeed;
}

function getSneakSpeedMultiplier(app) {
  try {
    return FeatsHandler.getSneakSpeedMultiplier(app.sneakingToken) ?? 0.5;
  } catch {
    return 0.5;
  }
}

function buildSneakDistanceTooltip(originalSpeed, multiplier) {
  return [`Base Speed: ${originalSpeed} ft`, `Sneak Multiplier: x${multiplier}`].join('\n');
}

function getSneakMovementIcon(movementType) {
  switch (movementType) {
    case 'stride':
      return 'fas fa-running';
    case 'leap':
      return 'fas fa-person-running';
    case 'climb':
      return 'fas fa-mountain';
    case 'fly':
      return 'fas fa-feather';
    case 'swim':
      return 'fas fa-person-swimming';
    case 'burrow':
      return 'fas fa-person-digging';
    case 'teleport':
      return 'fas fa-bolt';
    case 'travel':
      return 'fas fa-route';
    case 'deploy':
      return 'fas fa-box-open';
    case 'walk':
    default:
      return 'fas fa-person-walking';
  }
}

function getSneakMovementSupport(actor, movementType) {
  try {
    const speeds = actor?.system?.movement?.speeds || {};
    const key = movementType === 'walk' ? 'land' : movementType;
    const speedVal = Number(speeds?.[key]?.value ?? 0) || 0;
    return { supported: speedVal > 0, speedVal };
  } catch {
    return { supported: true, speedVal: 0 };
  }
}

async function buildSneakPrereqBadges(app) {
  try {
    const badges = [];
    const actorOrToken = app.sneakingToken;
    const has = (slug) => hasSneakFeat(actorOrToken, slug);

    addLegendarySneakBadge(badges, has);
    addStealthItemBadges(badges, actorOrToken);
    addSneakRuleElementBadges(app, badges);

    return badges;
  } catch {
    return [];
  }
}

function hasSneakFeat(actorOrToken, slug) {
  try {
    return FeatsHandler.hasFeat(actorOrToken, slug);
  } catch {
    return false;
  }
}

function addStealthItemBadges(badges, actorOrToken) {
  for (const effect of getStealthBypassEffects(actorOrToken, 'sneak')) {
    badges.push({
      key: `stealth-item-${effect.id}`,
      icon: 'fas fa-user-secret',
      label: effect.name,
      tooltip: game.i18n.localize('SF2E_SIGHTLINES.STEALTH_PREREQ_ITEMS.BADGE_TOOLTIP'),
    });
  }
}

function addLegendarySneakBadge(badges, has) {
  if (!has('legendary-sneak')) return;

  badges.push({
    key: 'legendary-sneak',
    icon: 'fas fa-shoe-prints',
    label: game.i18n.localize('SF2E_SIGHTLINES.SNEAK_AUTOMATION.BADGES.LEGENDARY_SNEAK_LABEL'),
    tooltip: game.i18n.localize(
      'SF2E_SIGHTLINES.SNEAK_AUTOMATION.BADGES.LEGENDARY_SNEAK_TOOLTIP',
    ),
  });
}

function addSneakRuleElementBadges(app, badges) {
  try {
    const ruleMessages = ActionQualifier.getCustomMessages(app.sneakingToken, 'sneak');
    if (!ruleMessages?.length) return;

    ruleMessages.forEach((message) => {
      badges.push({
        key: 'rule-element-sneak',
        icon: 'fas fa-scroll',
        label: game.i18n.localize('SF2E_SIGHTLINES.RULE_ELEMENTS.BADGE.LABEL'),
        tooltip: message,
      });
    });
  } catch {
    /* Optional rule-element badges */
  }
}
