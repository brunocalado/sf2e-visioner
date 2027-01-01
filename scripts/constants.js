/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/**
 * Constants and configuration for SF2e Sightlines
 */

export const MODULE_ID = 'sf2e-sightlines';

// The module that holds the shared look. Its tokens, fonts and .sf-* components reach only what
// carries this class, so every root Sightlines draws has it beside its own.
export const TOOLKIT_ID = 'sf2e-toolkit';

// Its starship battles keep the ships in a dock beside the deck, where cover means nothing.
export const SBATTLE_ID = 'sf2e-sbattle';

// The module this one was forked from. With both active, every roll is answered twice, so the
// ready hook warns about it. Its flags and settings are not read: they are under another id, and a
// migration would be kept forever for the sake of a handful of worlds.
export const UPSTREAM_MODULE_ID = 'pf2e-visioner';

// The system's id scopes its flags, settings, assets and packs. Its globals and hooks do not follow it:
// they are still `game.pf2e`, `CONFIG.PF2E` and `pf2e.*`, shared with Pathfinder's code.
export const SYSTEM_ID = 'sf2e';
export const MODULE_TITLE = 'SF2e Sightlines';

/**
 * Visibility state enum values - string constants for visibility states
 */
export const VisibilityState = {
  OBSERVED: 'observed',
  CONCEALED: 'concealed',
  HIDDEN: 'hidden',
  UNDETECTED: 'undetected',
  UNNOTICED: 'unnoticed',
};

/**
 * Lighting level enum values - string constants for lighting conditions
 */
export const LightingLevel = {
  BRIGHT: 'bright',
  DIM: 'dim',
  DARKNESS: 'darkness',
  MAGICAL_DARKNESS: 'magicalDarkness',
  GREATER_MAGICAL_DARKNESS: 'greaterMagicalDarkness',
};

/**
 * Sense type enum values - string constants for sense types used in detection
 */
export const SenseType = {
  VISION: 'vision',
  DARKVISION: 'darkvision',
  GREATER_DARKVISION: 'greaterDarkvision',
  LOW_LIGHT_VISION: 'lowLightVision',
  HEARING: 'hearing',
  TREMORSENSE: 'tremorsense',
  LIFESENSE: 'lifesense',
  THOUGHTSENSE: 'thoughtsense',
  SCENT: 'scent',
  ECHOLOCATION: 'echolocation',
  SEE_INVISIBILITY: 'see-invisibility',
  LIGHT_PERCEPTION: 'light-perception',
};

/**
 * Visibility states supported by the module - aligned with PF2E detection conditions
 */
export const VISIBILITY_STATES = {
  avs: {
    label: 'SF2E_SIGHTLINES.VISIBILITY_STATES.avs',
    pf2eCondition: null,
    scope: 'generic',
    manual: true,
    mode: 'automatic',
    visible: true,
    icon: 'fas fa-bolt-auto',
    color: 'var(--visibility-avs)', // Neutral: AVS is not a state
    cssClass: 'visibility-avs',
  },
  observed: {
    label: 'SF2E_SIGHTLINES.VISIBILITY_STATES.observed',
    pf2eCondition: null,
    scope: 'generic',
    manual: true,
    visible: true,
    icon: 'fas fa-eye',
    color: 'var(--visibility-observed)', // Green
    cssClass: 'visibility-observed',
  },
  concealed: {
    label: 'SF2E_SIGHTLINES.VISIBILITY_STATES.concealed',
    manualLabel: 'SF2E_SIGHTLINES.VISIBILITY_STATES.observed_concealed',
    pf2eCondition: 'concealed',
    scope: 'generic',
    manual: true,
    visible: true,
    icon: 'fas fa-cloud',
    color: 'var(--visibility-concealed)', // Lemon
    cssClass: 'visibility-concealed',
  },
  hidden: {
    label: 'SF2E_SIGHTLINES.VISIBILITY_STATES.hidden',
    pf2eCondition: 'hidden',
    scope: 'generic',
    manual: true,
    visible: true,
    icon: 'fas fa-eye-slash',
    color: 'var(--visibility-hidden)', // Pink
    cssClass: 'visibility-hidden',
  },
  undetected: {
    label: 'SF2E_SIGHTLINES.VISIBILITY_STATES.undetected',
    pf2eCondition: 'undetected',
    scope: 'generic',
    manual: true,
    visible: false, // Hide completely like invisible used to
    icon: 'fas fa-ghost',
    color: 'var(--visibility-undetected)', // Red
    cssClass: 'visibility-undetected',
  },
  unnoticed: {
    label: 'SF2E_SIGHTLINES.VISIBILITY_STATES.unnoticed',
    pf2eCondition: null,
    scope: 'encounter',
    manual: false,
    visible: false,
    icon: 'fas fa-user-secret',
    color: 'var(--visibility-unnoticed)', // Blue
    cssClass: 'visibility-unnoticed',
  },
};

/** States the Token Manager shows on a row but neither offers as a choice nor writes. */
export const MANUAL_VISIBILITY_STATE_EXCLUSIONS = new Set(['unnoticed']);

export function getManualVisibilityStateEntries() {
  return Object.entries(VISIBILITY_STATES).filter(([, config]) => config.manual !== false);
}

export function getVisibilityStateLabelKey(state, { manual = false } = {}) {
  const config = VISIBILITY_STATES[state];
  if (!config) return String(state ?? '');
  return manual && config.manualLabel ? config.manualLabel : config.label;
}

/**
 * Cover states supported by the module - aligned with PF2E cover rules
 */
export const COVER_STATES = {
  none: {
    label: 'SF2E_SIGHTLINES.COVER_STATES.none',
    pf2eCondition: null,
    icon: 'fas fa-shield-slash',
    color: 'var(--cover-none)', // Grey
    cssClass: 'cover-none',
    bonusAC: 0,
    bonusReflex: 0,
    bonusStealth: 0,
    canHide: false,
  },
  lesser: {
    label: 'SF2E_SIGHTLINES.COVER_STATES.lesser',
    pf2eCondition: 'lesser-cover',
    icon: 'fa-regular fa-shield',
    color: 'var(--cover-lesser)', // Dull cyan
    cssClass: 'cover-lesser',
    bonusAC: 1,
    bonusReflex: 0,
    bonusStealth: 0,
    canHide: false,
  },
  standard: {
    label: 'SF2E_SIGHTLINES.COVER_STATES.standard',
    pf2eCondition: 'cover',
    icon: 'fas fa-shield-alt',
    color: 'var(--cover-standard)', // Cyan
    cssClass: 'cover-standard',
    bonusAC: 2,
    bonusReflex: 2,
    bonusStealth: 2,
    canHide: true,
  },
  greater: {
    label: 'SF2E_SIGHTLINES.COVER_STATES.greater',
    pf2eCondition: 'greater-cover',
    icon: 'fas fa-shield',
    color: 'var(--cover-greater)', // Bright cyan
    cssClass: 'cover-greater',
    bonusAC: 4,
    bonusReflex: 4,
    bonusStealth: 4,
    canHide: true,
  },
};

/**
 * The state colours as PIXI numbers, for what is drawn on the canvas, where a CSS variable cannot be
 * read cheaply. Each mirrors the --visibility-* or --cover-* property of the :root block of
 * styles/base.css: change both together.
 */
export const VISIBILITY_CANVAS_COLORS = Object.freeze({
  observed: 0x63d471,
  concealed: 0xedeb5f,
  hidden: 0xff8fd0,
  undetected: 0xf27a6d,
  unnoticed: 0x4f8cff,
});

export const COVER_CANVAS_COLORS = Object.freeze({
  none: 0xb6bdca,
  lesser: 0x6aa3ae,
  standard: 0x3fbdd1,
  greater: 0x7debfa,
});

/**
 * The shared surface tokens as PIXI numbers, for the chips and labels drawn on the canvas. They
 * mirror --bg-panel, --border-strong, --text-1 and --accent of SF2e Toolkit.
 */
export const CANVAS_SURFACE_COLORS = Object.freeze({
  panel: 0x0f1218,
  border: 0x2b313d,
  text: 0xeceff4,
  accent: 0xb79cff,
});

/** --font-data of SF2e Toolkit, for the labels drawn on the canvas: PIXI cannot read a CSS variable */
export const CANVAS_LABEL_FONT = '"SF2eT JetBrains Mono", monospace';

/**
 * Special senses supported by the module
 */
export const SPECIAL_SENSES = {
  vision: {
    label: 'SF2E_SIGHTLINES.SPECIAL_SENSES.vision',
    description: 'SF2E_SIGHTLINES.SPECIAL_SENSES.vision_description',
    type: 'precise',
    defaultRange: Infinity,
    detectsLiving: true,
    detectsUndead: true,
    detectsConstructs: true,
    canDistinguish: false,
    icon: 'fas fa-eye',
    hasRangeLimit: true,
  },
  // Vision senses commonly used in PF2e
  darkvision: {
    label: 'SF2E_SIGHTLINES.SPECIAL_SENSES.darkvision',
    description: 'SF2E_SIGHTLINES.SPECIAL_SENSES.darkvision_description',
    type: 'precise',
    defaultRange: Infinity, // No range limit by default
    detectsLiving: true,
    detectsUndead: true,
    detectsConstructs: true,
    canDistinguish: false,
    icon: 'fa-regular fa-moon',
    hasRangeLimit: true,
  },
  'greater-darkvision': {
    label: 'SF2E_SIGHTLINES.SPECIAL_SENSES.greater_darkvision',
    description: 'SF2E_SIGHTLINES.SPECIAL_SENSES.greater_darkvision_description',
    type: 'precise',
    defaultRange: Infinity,
    detectsLiving: true,
    detectsUndead: true,
    detectsConstructs: true,
    canDistinguish: false,
    icon: 'fas fa-moon',
    hasRangeLimit: true,
  },
  'low-light-vision': {
    label: 'SF2E_SIGHTLINES.SPECIAL_SENSES.low_light_vision',
    description: 'SF2E_SIGHTLINES.SPECIAL_SENSES.low_light_vision_description',
    type: 'precise',
    defaultRange: Infinity,
    detectsLiving: true,
    detectsUndead: true,
    detectsConstructs: true,
    canDistinguish: false,
    icon: 'fas fa-moon-over-sun',
    hasRangeLimit: true,
  },
  lowlightvision: {
    label: 'SF2E_SIGHTLINES.SPECIAL_SENSES.low_light_vision',
    description: 'SF2E_SIGHTLINES.SPECIAL_SENSES.low_light_vision_description',
    type: 'precise',
    defaultRange: Infinity,
    detectsLiving: true,
    detectsUndead: true,
    detectsConstructs: true,
    canDistinguish: false,
    icon: 'fas fa-moon-over-sun',
    hasRangeLimit: true,
  },
  'infrared-vision': {
    label: 'SF2E_SIGHTLINES.SPECIAL_SENSES.infrared_vision',
    description: 'SF2E_SIGHTLINES.SPECIAL_SENSES.infrared_vision_description',
    type: 'precise',
    defaultRange: Infinity,
    detectsLiving: true,
    detectsUndead: true,
    detectsConstructs: true,
    canDistinguish: false,
    icon: 'fas fa-thermometer-half',
    hasRangeLimit: true,
  },
  lifesense: {
    label: 'SF2E_SIGHTLINES.SPECIAL_SENSES.lifesense',
    description: 'SF2E_SIGHTLINES.SPECIAL_SENSES.lifesense_description',
    type: 'imprecise',
    defaultRange: 10,
    detectsLiving: true, // Vitality energy - most creature types
    detectsUndead: true, // Void energy - undead creatures
    detectsConstructs: false, // No life force or void energy
    canDistinguish: true, // Can tell the difference between living and undead
    icon: 'fas fa-heartbeat',
    hasRangeLimit: true,
  },
  thoughtsense: {
    label: 'SF2E_SIGHTLINES.SPECIAL_SENSES.thoughtsense',
    description: 'SF2E_SIGHTLINES.SPECIAL_SENSES.thoughtsense_description',
    type: 'imprecise',
    defaultRange: 30,
    detectsLiving: true,
    detectsUndead: true,
    detectsConstructs: false,
    canDistinguish: false,
    icon: 'fas fa-brain',
    hasRangeLimit: true,
  },
  echolocation: {
    label: 'SF2E_SIGHTLINES.SPECIAL_SENSES.echolocation',
    description: 'SF2E_SIGHTLINES.SPECIAL_SENSES.echolocation_description',
    type: 'precise', // Precise hearing
    defaultRange: 40,
    detectsLiving: true,
    detectsUndead: true,
    detectsConstructs: true, // Sound-based, detects all solid objects
    canDistinguish: false,
    icon: 'fas fa-volume-high',
    hasRangeLimit: true,
  },
  truesight: {
    label: 'SF2E_SIGHTLINES.SPECIAL_SENSES.truesight',
    description: 'SF2E_SIGHTLINES.SPECIAL_SENSES.truesight_description',
    type: 'precise',
    defaultRange: Infinity,
    detectsLiving: true,
    detectsUndead: true,
    detectsConstructs: true,
    canDistinguish: true,
    icon: 'fas fa-search',
    hasRangeLimit: true,
  },
  'see-invisibility': {
    label: 'SF2E_SIGHTLINES.SPECIAL_SENSES.see_the_unseen',
    description: 'SF2E_SIGHTLINES.SPECIAL_SENSES.see_the_unseen_description',
    type: 'precise',
    defaultRange: Infinity,
    detectsLiving: true,
    detectsUndead: true,
    detectsConstructs: true,
    canDistinguish: true,
    icon: 'fas fa-low-vision',
    hasRangeLimit: true,
  },
  tremorsense: {
    label: 'SF2E_SIGHTLINES.SPECIAL_SENSES.tremorsense',
    description: 'SF2E_SIGHTLINES.SPECIAL_SENSES.tremorsense_description',
    type: 'imprecise',
    defaultRange: 30,
    detectsLiving: true,
    detectsUndead: true,
    detectsConstructs: true, // Vibration-based, detects all moving/grounded creatures
    canDistinguish: false,
    icon: 'fas fa-wave-square',
    hasRangeLimit: true,
  },
  scent: {
    label: 'SF2E_SIGHTLINES.SPECIAL_SENSES.scent',
    description: 'SF2E_SIGHTLINES.SPECIAL_SENSES.scent_description',
    type: 'imprecise',
    defaultRange: 30,
    detectsLiving: true,
    detectsUndead: false, // Most undead don't have scent
    detectsConstructs: false, // No biological scent
    canDistinguish: true, // Can distinguish different scents
    icon: 'fas fa-nose',
    hasRangeLimit: true,
  },
  bloodsense: {
    label: 'SF2E_SIGHTLINES.SPECIAL_SENSES.bloodsense',
    description: 'SF2E_SIGHTLINES.SPECIAL_SENSES.bloodsense_description',
    type: 'imprecise',
    defaultRange: 30,
    detectsLiving: true,
    detectsUndead: false,
    detectsConstructs: false,
    canDistinguish: true,
    icon: 'fas fa-tint',
    hasRangeLimit: true,
  },
  magicsense: {
    label: 'SF2E_SIGHTLINES.SPECIAL_SENSES.magicsense',
    description: 'SF2E_SIGHTLINES.SPECIAL_SENSES.magicsense_description',
    type: 'imprecise',
    defaultRange: 30,
    detectsLiving: true,
    detectsUndead: true,
    detectsConstructs: true,
    canDistinguish: false,
    icon: 'fas fa-hat-wizard',
    hasRangeLimit: true,
  },
  'electromagnetic-sense': {
    label: 'SF2E_SIGHTLINES.SPECIAL_SENSES.electromagnetic_sense',
    description: 'SF2E_SIGHTLINES.SPECIAL_SENSES.electromagnetic_sense_description',
    type: 'imprecise',
    defaultRange: 30,
    detectsLiving: true,
    detectsUndead: true,
    detectsConstructs: true,
    canDistinguish: false,
    icon: 'fas fa-bolt',
    hasRangeLimit: true,
  },
  'motion-sense': {
    label: 'SF2E_SIGHTLINES.SPECIAL_SENSES.motion_sense',
    description: 'SF2E_SIGHTLINES.SPECIAL_SENSES.motion_sense_description',
    type: 'imprecise',
    defaultRange: 30,
    detectsLiving: true,
    detectsUndead: true,
    detectsConstructs: true,
    canDistinguish: false,
    icon: 'fas fa-running',
    hasRangeLimit: true,
  },
  spiritsense: {
    label: 'SF2E_SIGHTLINES.SPECIAL_SENSES.spiritsense',
    description: 'SF2E_SIGHTLINES.SPECIAL_SENSES.spiritsense_description',
    type: 'imprecise',
    defaultRange: 30,
    detectsLiving: true,
    detectsUndead: true,
    detectsConstructs: false,
    canDistinguish: true,
    icon: 'fas fa-ghost',
    hasRangeLimit: true,
  },
  wavesense: {
    label: 'SF2E_SIGHTLINES.SPECIAL_SENSES.wavesense',
    description: 'SF2E_SIGHTLINES.SPECIAL_SENSES.wavesense_description',
    type: 'imprecise',
    defaultRange: 30,
    detectsLiving: true,
    detectsUndead: true,
    detectsConstructs: true,
    canDistinguish: false,
    icon: 'fas fa-water',
    hasRangeLimit: true,
  },
  // Generic hearing (distinct from echolocation)
  hearing: {
    label: 'SF2E_SIGHTLINES.SPECIAL_SENSES.hearing',
    description: 'SF2E_SIGHTLINES.SPECIAL_SENSES.hearing_description',
    type: 'imprecise',
    defaultRange: Infinity,
    detectsLiving: true,
    detectsUndead: true,
    detectsConstructs: true,
    canDistinguish: false,
    icon: 'fas fa-volume-up',
    hasRangeLimit: true,
  },
};

/**
 * Sneak action flags
 */
export const SNEAK_FLAGS = {
  SNEAK_ACTIVE: 'sneak-active', // Flag indicating token is currently sneaking
};

/**
 * Default module settings
 */
export const DEFAULT_SETTINGS = {
  visibilityV2MigrationVersion: {
    name: 'SF2e Sightlines Visibility V2 Migration Version',
    hint: 'Internal migration marker for canonical perception profile storage.',
    scope: 'world',
    config: false,
    restricted: true,
    type: Number,
    default: 0,
  },

  // Visibility Indicators
  hiddenWallsEnabled: {
    name: 'SF2E_SIGHTLINES.SETTINGS.HIDDEN_WALLS.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.HIDDEN_WALLS.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: true,
  },

  hiddenTilesEnabled: {
    name: 'SF2E_SIGHTLINES.SETTINGS.HIDDEN_TILES.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.HIDDEN_TILES.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: true,
  },

  extinguishLightWhenSwimming: {
    name: 'SF2E_SIGHTLINES.SETTINGS.EXTINGUISH_LIGHT_SWIMMING.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.EXTINGUISH_LIGHT_SWIMMING.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },

  relightHeldLightWhenLeavingSwimming: {
    name: 'SF2E_SIGHTLINES.SETTINGS.RELIGHT_LIGHT_LEAVING_SWIMMING.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.RELIGHT_LIGHT_LEAVING_SWIMMING.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },

  systemConditionOverrides: {
    name: 'SF2E_SIGHTLINES.SETTINGS.SYSTEM_CONDITION_OVERRIDES.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.SYSTEM_CONDITION_OVERRIDES.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },

  stealthBreakingActionConsequences: {
    name: 'SF2E_SIGHTLINES.SETTINGS.STEALTH_BREAKING_ACTION_CONSEQUENCES.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.STEALTH_BREAKING_ACTION_CONSEQUENCES.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: true,
  },

  enableHoverTooltips: {
    name: 'SF2E_SIGHTLINES.SETTINGS.ENABLE_HOVER_TOOLTIPS.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.ENABLE_HOVER_TOOLTIPS.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: true,
  },

  allowPlayerTooltips: {
    name: 'SF2E_SIGHTLINES.SETTINGS.ALLOW_PLAYER_TOOLTIPS.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.ALLOW_PLAYER_TOOLTIPS.hint',
    scope: 'client',
    config: true,
    restricted: true,
    type: Boolean,
    default: true,
  },

  hoverExplain: {
    name: 'SF2E_SIGHTLINES.SETTINGS.HOVER_EXPLAIN.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.HOVER_EXPLAIN.hint',
    scope: 'client',
    config: true,
    restricted: false,
    type: Boolean,
    default: false,
  },

  playerHoverExplain: {
    name: 'SF2E_SIGHTLINES.SETTINGS.PLAYER_HOVER_EXPLAIN.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.PLAYER_HOVER_EXPLAIN.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },

  tooltipFontSize: {
    name: 'SF2E_SIGHTLINES.SETTINGS.TOOLTIP_FONT_SIZE.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.TOOLTIP_FONT_SIZE.hint',
    scope: 'client',
    config: true,
    restricted: false,
    type: String,
    choices: {
      tiny: 'SF2E_SIGHTLINES.SETTINGS.TOOLTIP_FONT_SIZE.CHOICES.tiny',
      small: 'SF2E_SIGHTLINES.SETTINGS.TOOLTIP_FONT_SIZE.CHOICES.small',
      medium: 'SF2E_SIGHTLINES.SETTINGS.TOOLTIP_FONT_SIZE.CHOICES.medium',
      large: 'SF2E_SIGHTLINES.SETTINGS.TOOLTIP_FONT_SIZE.CHOICES.large',
      xlarge: 'SF2E_SIGHTLINES.SETTINGS.TOOLTIP_FONT_SIZE.CHOICES.xlarge',
    },
    default: 'medium',
  },

  tooltipBadgeOpensManager: {
    name: 'SF2E_SIGHTLINES.SETTINGS.TOOLTIP_BADGE_OPENS_MANAGER.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.TOOLTIP_BADGE_OPENS_MANAGER.hint',
    scope: 'client',
    config: true,
    restricted: false,
    type: Boolean,
    default: true,
  },

  // AVS changes indicator floating button size
  avsChangesIndicatorSize: {
    name: 'SF2E_SIGHTLINES.SETTINGS.AVS_CHANGES_INDICATOR_SIZE.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.AVS_CHANGES_INDICATOR_SIZE.hint',
    scope: 'client',
    config: true,
    restricted: false, // players can choose their preferred size
    type: String,
    choices: {
      small: 'SF2E_SIGHTLINES.SETTINGS.AVS_CHANGES_INDICATOR_SIZE.CHOICES.small',
      medium: 'SF2E_SIGHTLINES.SETTINGS.AVS_CHANGES_INDICATOR_SIZE.CHOICES.medium',
      large: 'SF2E_SIGHTLINES.SETTINGS.AVS_CHANGES_INDICATOR_SIZE.CHOICES.large',
      xlarge: 'SF2E_SIGHTLINES.SETTINGS.AVS_CHANGES_INDICATOR_SIZE.CHOICES.xlarge',
    },
    default: 'medium',
  },

  // Shared vision indicator floating button size
  sharedVisionIndicatorSize: {
    name: 'SF2E_SIGHTLINES.SETTINGS.SHARED_VISION_INDICATOR_SIZE.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.SHARED_VISION_INDICATOR_SIZE.hint',
    scope: 'client',
    config: true,
    restricted: false,
    type: String,
    choices: {
      small: 'SF2E_SIGHTLINES.SETTINGS.SHARED_VISION_INDICATOR_SIZE.CHOICES.small',
      medium: 'SF2E_SIGHTLINES.SETTINGS.SHARED_VISION_INDICATOR_SIZE.CHOICES.medium',
      large: 'SF2E_SIGHTLINES.SETTINGS.SHARED_VISION_INDICATOR_SIZE.CHOICES.large',
      xlarge: 'SF2E_SIGHTLINES.SETTINGS.SHARED_VISION_INDICATOR_SIZE.CHOICES.xlarge',
    },
    default: 'small',
  },

  blockPlayerTargetTooltips: {
    name: 'SF2E_SIGHTLINES.SETTINGS.REMOVE_PLAYER_TARGET_TOOLTIPS.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.REMOVE_PLAYER_TARGET_TOOLTIPS.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    // Hide and Sneak are secret checks, and the badges on a player's own token would tell their result.
    default: true,
  },

  // Auto-Visibility System
  autoVisibilityEnabled: {
    name: 'SF2E_SIGHTLINES.SETTINGS.AUTO_VISIBILITY_ENABLED.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.AUTO_VISIBILITY_ENABLED.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },

  suppressAvsGmVisionWarning: {
    name: 'SF2E_SIGHTLINES.SETTINGS.AVS_GM_VISION_WARNING_SUPPRESS.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.AVS_GM_VISION_WARNING_SUPPRESS.hint',
    scope: 'client',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },

  autoVisibilityDebugMode: {
    name: 'SF2E_SIGHTLINES.SETTINGS.AUTO_VISIBILITY_DEBUG_MODE.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.AUTO_VISIBILITY_DEBUG_MODE.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },

  avsOnlyInCombat: {
    name: 'SF2E_SIGHTLINES.SETTINGS.AVS_ONLY_IN_COMBAT.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.AVS_ONLY_IN_COMBAT.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },

  enableStealthInitiativeVisibility: {
    name: 'SF2E_SIGHTLINES.SETTINGS.ENABLE_STEALTH_INITIATIVE_VISIBILITY.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.ENABLE_STEALTH_INITIATIVE_VISIBILITY.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },

  raisePcShieldsWhenDefending: {
    name: 'SF2E_SIGHTLINES.SETTINGS.RAISE_PC_SHIELDS_WHEN_DEFENDING.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.RAISE_PC_SHIELDS_WHEN_DEFENDING.hint',
    scope: 'world',
    config: false,
    restricted: true,
    type: Boolean,
    default: false,
  },

  disableLineOfSightCalculation: {
    name: 'SF2E_SIGHTLINES.SETTINGS.DISABLE_LINE_OF_SIGHT.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.DISABLE_LINE_OF_SIGHT.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },

  avsOverrideValidationOnTurnChange: {
    name: 'SF2E_SIGHTLINES.SETTINGS.AVS_OVERRIDE_VALIDATION_ON_TURN_CHANGE.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.AVS_OVERRIDE_VALIDATION_ON_TURN_CHANGE.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: true,
  },

  avsSkipTimedOverrideValidation: {
    name: 'SF2E_SIGHTLINES.SETTINGS.AVS_SKIP_TIMED_OVERRIDE_VALIDATION.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.AVS_SKIP_TIMED_OVERRIDE_VALIDATION.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: true,
  },

  peripheralVisionEnabled: {
    name: 'SF2E_SIGHTLINES.SETTINGS.PERIPHERAL_VISION_ENABLED.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.PERIPHERAL_VISION_ENABLED.hint',
    scope: 'client',
    config: true,
    restricted: false,
    type: Boolean,
    default: false,
  },

  peripheralVisionStrength: {
    name: 'SF2E_SIGHTLINES.SETTINGS.PERIPHERAL_VISION_STRENGTH.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.PERIPHERAL_VISION_STRENGTH.hint',
    scope: 'client',
    config: true,
    restricted: false,
    type: Number,
    range: {
      min: 0.1,
      max: 1,
      step: 0.05,
    },
    default: 0.6,
  },

  visionProfilesEnabled: {
    name: 'SF2E_SIGHTLINES.SETTINGS.VISION_PROFILES_ENABLED.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.VISION_PROFILES_ENABLED.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },

  defaultVisionProfile: {
    name: 'SF2E_SIGHTLINES.SETTINGS.DEFAULT_VISION_PROFILE.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.DEFAULT_VISION_PROFILE.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: String,
    choices: {
      auto: 'SF2E_SIGHTLINES.IMMERSIVE.PROFILES.auto',
      default: 'SF2E_SIGHTLINES.IMMERSIVE.PROFILES.default',
      human: 'SF2E_SIGHTLINES.IMMERSIVE.PROFILES.human',
      elf: 'SF2E_SIGHTLINES.IMMERSIVE.PROFILES.elf',
      dwarf: 'SF2E_SIGHTLINES.IMMERSIVE.PROFILES.dwarf',
      canid: 'SF2E_SIGHTLINES.IMMERSIVE.PROFILES.canid',
      felid: 'SF2E_SIGHTLINES.IMMERSIVE.PROFILES.felid',
      owl: 'SF2E_SIGHTLINES.IMMERSIVE.PROFILES.owl',
    },
    default: 'auto',
  },

  darkAdaptationEnabled: {
    name: 'SF2E_SIGHTLINES.SETTINGS.DARK_ADAPTATION_ENABLED.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.DARK_ADAPTATION_ENABLED.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },

  darkAdaptationSeconds: {
    name: 'SF2E_SIGHTLINES.SETTINGS.DARK_ADAPTATION_SECONDS.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.DARK_ADAPTATION_SECONDS.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Number,
    range: {
      min: 2,
      max: 30,
      step: 1,
    },
    default: 8,
  },

  nightEyesGlimpse: {
    name: 'SF2E_SIGHTLINES.SETTINGS.NIGHT_EYES_GLIMPSE.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.NIGHT_EYES_GLIMPSE.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },

  nightEyesSilhouette: {
    name: 'SF2E_SIGHTLINES.SETTINGS.NIGHT_EYES_SILHOUETTE.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.NIGHT_EYES_SILHOUETTE.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },

  animaterWindowLight: {
    name: 'SF2E_SIGHTLINES.SETTINGS.ANIMATER_WINDOW_LIGHT.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.ANIMATER_WINDOW_LIGHT.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: true,
  },

  visionEdgeSoftness: {
    name: 'SF2E_SIGHTLINES.SETTINGS.VISION_EDGE_SOFTNESS.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.VISION_EDGE_SOFTNESS.hint',
    scope: 'client',
    config: true,
    restricted: false,
    type: Number,
    range: {
      min: 0,
      max: 30,
      step: 1,
    },
    default: 0,
  },

  // Camera Vision Aggregation
  enableCameraVisionAggregation: {
    name: 'SF2E_SIGHTLINES.SETTINGS.ENABLE_CAMERA_VISION_AGGREGATION.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.ENABLE_CAMERA_VISION_AGGREGATION.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },

  // Token Filtering
  ignoreAllies: {
    name: 'SF2E_SIGHTLINES.SETTINGS.IGNORE_ALLIES_DEFAULT.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.IGNORE_ALLIES_DEFAULT.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: true,
  },
  hideHiddenTokenHealthEstimates: {
    name: 'SF2E_SIGHTLINES.SETTINGS.HIDE_HIDDEN_TOKEN_HEALTH_ESTIMATES.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.HIDE_HIDDEN_TOKEN_HEALTH_ESTIMATES.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: String,
    choices: {
      off: 'SF2E_SIGHTLINES.SETTINGS.HIDE_HIDDEN_TOKEN_HEALTH_ESTIMATES.CHOICES.off',
      players: 'SF2E_SIGHTLINES.SETTINGS.HIDE_HIDDEN_TOKEN_HEALTH_ESTIMATES.CHOICES.players',
      all: 'SF2E_SIGHTLINES.SETTINGS.HIDE_HIDDEN_TOKEN_HEALTH_ESTIMATES.CHOICES.all',
    },
    default: 'off',
  },
  // Visual filter: hide Foundry-hidden tokens in UIs
  hideFoundryHiddenTokens: {
    name: 'SF2E_SIGHTLINES.SETTINGS.HIDE_FOUNDRY_HIDDEN_TOKENS.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.HIDE_FOUNDRY_HIDDEN_TOKENS.hint',
    scope: 'client',
    config: true,
    restricted: true,
    type: Boolean,
    default: true,
  },
  // Sneak End Position Qualification
  sneakAllowHiddenUndetectedEndPosition: {
    name: 'SF2E_SIGHTLINES.SETTINGS.SNEAK_ALLOW_HIDDEN_UNDETECTED_END_POSITION.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.SNEAK_ALLOW_HIDDEN_UNDETECTED_END_POSITION.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },
  // Token Filtering
  enableAllTokensVision: {
    name: 'SF2E_SIGHTLINES.SETTINGS.ENABLE_ALL_TOKENS_VISION.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.ENABLE_ALL_TOKENS_VISION.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: true,
  },

  gmObserverView: {
    name: 'SF2E_SIGHTLINES.SETTINGS.GM_OBSERVER_VIEW.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.GM_OBSERVER_VIEW.hint',
    scope: 'client',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },

  showGmObserverViewIndicator: {
    name: 'SF2E_SIGHTLINES.SETTINGS.SHOW_GM_OBSERVER_VIEW_INDICATOR.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.SHOW_GM_OBSERVER_VIEW_INDICATOR.hint',
    scope: 'client',
    config: true,
    restricted: true,
    type: Boolean,
    default: true,
  },

  showGmObserverWallHighlights: {
    name: 'SF2E_SIGHTLINES.SETTINGS.SHOW_GM_OBSERVER_WALL_HIGHLIGHTS.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.SHOW_GM_OBSERVER_WALL_HIGHLIGHTS.hint',
    scope: 'client',
    config: true,
    restricted: true,
    type: Boolean,
    default: true,
  },

  gmObserverViewDarknessOpacity: {
    name: 'SF2E_SIGHTLINES.SETTINGS.GM_OBSERVER_VIEW_DARKNESS_OPACITY.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.GM_OBSERVER_VIEW_DARKNESS_OPACITY.hint',
    scope: 'client',
    config: true,
    restricted: true,
    type: Number,
    default: 0.7,
    range: {
      min: 0,
      max: 1,
      step: 0.05,
    },
  },

  // Loot DCs
  lootStealthDC: {
    name: 'SF2E_SIGHTLINES.SETTINGS.LOOT_STEALTH_DC.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.LOOT_STEALTH_DC.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Number,
    default: 15,
  },

  // Walls DCs
  wallStealthDC: {
    name: 'SF2E_SIGHTLINES.SETTINGS.WALL_STEALTH_DC.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.WALL_STEALTH_DC.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Number,
    default: 15,
  },

  // Include additional object types in managers
  includeLootActors: {
    name: 'SF2E_SIGHTLINES.SETTINGS.INCLUDE_LOOT_ACTORS.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.INCLUDE_LOOT_ACTORS.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: true,
  },
  defaultEncounterFilter: {
    name: 'SF2E_SIGHTLINES.SETTINGS.DEFAULT_ENCOUNTER_FILTER.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.DEFAULT_ENCOUNTER_FILTER.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: true,
  },

  // Seek Action Settings
  seekUseTemplate: {
    name: 'SF2E_SIGHTLINES.SETTINGS.SEEK_USE_TEMPLATE.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.SEEK_USE_TEMPLATE.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },

  seekTemplateSkipDialog: {
    name: 'SF2E_SIGHTLINES.SETTINGS.SEEK_TEMPLATE_SKIP_DIALOG.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.SEEK_TEMPLATE_SKIP_DIALOG.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },

  seekTemplateMaxPlacementDistance: {
    name: 'SF2E_SIGHTLINES.SETTINGS.SEEK_TEMPLATE_MAX_PLACEMENT_DISTANCE.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.SEEK_TEMPLATE_MAX_PLACEMENT_DISTANCE.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Number,
    default: 0,
    range: {
      min: 0,
      max: 500,
      step: 5,
    },
  },


  limitSeekRangeInCombat: {
    name: 'SF2E_SIGHTLINES.SETTINGS.LIMIT_SEEK_RANGE.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.LIMIT_SEEK_RANGE.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },

  // Seek range limitation outside of combat
  limitSeekRangeOutOfCombat: {
    name: 'SF2E_SIGHTLINES.SETTINGS.LIMIT_SEEK_RANGE_OUT_OF_COMBAT.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.LIMIT_SEEK_RANGE_OUT_OF_COMBAT.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },

  customSeekDistance: {
    name: 'SF2E_SIGHTLINES.SETTINGS.CUSTOM_SEEK_DISTANCE.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.CUSTOM_SEEK_DISTANCE.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Number,
    default: 30,
  },

  // Separate distance for out-of-combat seeks
  customSeekDistanceOutOfCombat: {
    name: 'SF2E_SIGHTLINES.SETTINGS.CUSTOM_SEEK_DISTANCE_OOC.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.CUSTOM_SEEK_DISTANCE_OOC.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Number,
    default: 30,
  },

  // Interface Settings
  useHudButton: {
    name: 'SF2E_SIGHTLINES.SETTINGS.TOKEN_HUD_BUTTON.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.TOKEN_HUD_BUTTON.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: true,
  },

  searchHudButton: {
    name: 'SF2E_SIGHTLINES.SETTINGS.SEARCH_HUD_BUTTON.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.SEARCH_HUD_BUTTON.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: true,
  },

  // Show Sightlines tools in Tokens and Walls scene controls
  showSightlinesSceneTools: {
    name: 'SF2E_SIGHTLINES.SETTINGS.SIGHTLINES_SCENE_CONTROLS.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.SIGHTLINES_SCENE_CONTROLS.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: true,
  },

  // Hidden Wall Indicator Width (half width in pixels)
  hiddenWallIndicatorWidth: {
    name: 'SF2E_SIGHTLINES.SETTINGS.HIDDEN_WALL_INDICATOR_WIDTH.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.HIDDEN_WALL_INDICATOR_WIDTH.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Number,
    range: {
      min: 1,
      max: 30,
      step: 1,
    },
    default: 10,
  },

  // Dim Lighting Threshold
  dimLightingThreshold: {
    name: 'SF2E_SIGHTLINES.SETTINGS.DIM_LIGHTING_THRESHOLD.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.DIM_LIGHTING_THRESHOLD.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Number,
    range: {
      min: 0,
      max: 1,
      step: 0.05,
    },
    default: 0.25,
  },

  // Token Manager
  integrateRollOutcome: {
    name: 'SF2E_SIGHTLINES.SETTINGS.MANAGER_ROLL_COMPARISON.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.MANAGER_ROLL_COMPARISON.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },

  flankingSizeRule: {
    name: 'SF2E_SIGHTLINES.SETTINGS.FLANKING_SIZE_RULE.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.FLANKING_SIZE_RULE.hint',
    scope: 'world',
    config: false,
    restricted: true,
    type: String,
    choices: {
      raw: 'SF2E_SIGHTLINES.SETTINGS.FLANKING_SIZE_RULE.CHOICES.raw',
      anySquare: 'SF2E_SIGHTLINES.SETTINGS.FLANKING_SIZE_RULE.CHOICES.anySquare',
      anyCorner: 'SF2E_SIGHTLINES.SETTINGS.FLANKING_SIZE_RULE.CHOICES.anyCorner',
      oppositeArcs: 'SF2E_SIGHTLINES.SETTINGS.FLANKING_SIZE_RULE.CHOICES.oppositeArcs',
      lineThrough: 'SF2E_SIGHTLINES.SETTINGS.FLANKING_SIZE_RULE.CHOICES.lineThrough',
    },
    default: 'raw',
  },

  autoCover: {
    name: 'SF2E_SIGHTLINES.SETTINGS.AUTO_COVER.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.AUTO_COVER.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: true,
  },
  computeCoverAtCombatStart: {
    name: 'SF2E_SIGHTLINES.SETTINGS.COMPUTE_COVER_AT_COMBAT_START.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.COMPUTE_COVER_AT_COMBAT_START.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },

  // Auto-Cover behavior tuning
  autoCoverTokenIntersectionMode: {
    name: 'SF2E_SIGHTLINES.SETTINGS.TOKEN_INTERSECTION_MODE.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.TOKEN_INTERSECTION_MODE.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: String,
    choices: {
      any: 'SF2E_SIGHTLINES.SETTINGS.TOKEN_INTERSECTION_MODE.CHOICES.any',
      length10: 'SF2E_SIGHTLINES.SETTINGS.TOKEN_INTERSECTION_MODE.CHOICES.length10',
      coverage: 'SF2E_SIGHTLINES.SETTINGS.TOKEN_INTERSECTION_MODE.CHOICES.coverage',
      tactical: 'SF2E_SIGHTLINES.SETTINGS.TOKEN_INTERSECTION_MODE.CHOICES.tactical',
    },
    default: 'length10',
  },
  autoCoverIgnoreUndetected: {
    name: 'SF2E_SIGHTLINES.SETTINGS.AUTO_COVER_IGNORE_UNDETECTED.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.AUTO_COVER_IGNORE_UNDETECTED.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },

  autoCoverVisualizationOnlyInEncounter: {
    name: 'SF2E_SIGHTLINES.SETTINGS.AUTO_COVER_VISUALIZATION_COMBAT_ONLY.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.AUTO_COVER_VISUALIZATION_COMBAT_ONLY.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: true,
  },
  autoCoverVisualizationRespectFogForGM: {
    name: 'SF2E_SIGHTLINES.SETTINGS.AUTO_COVER_GM_RESPECT_FOG.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.AUTO_COVER_GM_RESPECT_FOG.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },
  autoCoverIgnoreDead: {
    name: 'SF2E_SIGHTLINES.SETTINGS.AUTO_COVER_IGNORE_DEAD.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.AUTO_COVER_IGNORE_DEAD.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: true,
  },
  slowDoorStepDegrees: {
    name: 'SF2E_SIGHTLINES.SETTINGS.SLOW_DOOR_STEP_DEGREES.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.SLOW_DOOR_STEP_DEGREES.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Number,
    default: 1,
    range: { min: 1, max: 45, step: 1 },
  },
  peekSlitAngle: {
    name: 'SF2E_SIGHTLINES.SETTINGS.PEEK_SLIT_ANGLE.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.PEEK_SLIT_ANGLE.hint',
    scope: 'world',
    config: false,
    restricted: true,
    type: Number,
    default: 10,
  },
  peekSweepAngle: {
    name: 'SF2E_SIGHTLINES.SETTINGS.PEEK_SWEEP_ANGLE.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.PEEK_SWEEP_ANGLE.hint',
    scope: 'world',
    config: false,
    restricted: true,
    type: Number,
    default: 20,
  },
  peekRange: {
    name: 'SF2E_SIGHTLINES.SETTINGS.PEEK_RANGE.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.PEEK_RANGE.hint',
    scope: 'world',
    config: false,
    restricted: true,
    type: Number,
    default: 0,
  },
  requireGmApprovalForDoorPeek: {
    name: 'SF2E_SIGHTLINES.SETTINGS.REQUIRE_GM_APPROVAL_FOR_DOOR_PEEK.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.REQUIRE_GM_APPROVAL_FOR_DOOR_PEEK.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },
  allDoorsPeekable: {
    name: 'SF2E_SIGHTLINES.SETTINGS.ALL_DOORS_PEEKABLE.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.ALL_DOORS_PEEKABLE.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },
  playerPeekBlockMode: {
    name: 'SF2E_SIGHTLINES.SETTINGS.PLAYER_PEEK_BLOCK_MODE.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.PLAYER_PEEK_BLOCK_MODE.hint',
    scope: 'world',
    config: false,
    restricted: true,
    type: String,
    choices: {
      none: 'SF2E_SIGHTLINES.PEEK.BLOCK_MODE_NONE',
      corner: 'SF2E_SIGHTLINES.PEEK.BLOCK_MODE_CORNER',
      door: 'SF2E_SIGHTLINES.PEEK.BLOCK_MODE_DOOR',
      both: 'SF2E_SIGHTLINES.PEEK.BLOCK_MODE_BOTH',
    },
    default: 'none',
  },
  cornerPeekEnabled: {
    name: 'SF2E_SIGHTLINES.SETTINGS.CORNER_PEEK_ENABLED.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.CORNER_PEEK_ENABLED.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: true,
  },
  autoCoverIgnoreSmallerTokens: {
    name: 'SF2E_SIGHTLINES.SETTINGS.AUTO_COVER_IGNORE_SMALLER_TOKENS.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.AUTO_COVER_IGNORE_SMALLER_TOKENS.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },
  autoCoverIgnoreSameSizeTokens: {
    name: 'SF2E_SIGHTLINES.SETTINGS.AUTO_COVER_IGNORE_SAME_SIZE_TOKENS.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.AUTO_COVER_IGNORE_SAME_SIZE_TOKENS.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },
  autoCoverIgnoreLargerTokens: {
    name: 'SF2E_SIGHTLINES.SETTINGS.AUTO_COVER_IGNORE_LARGER_TOKENS.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.AUTO_COVER_IGNORE_LARGER_TOKENS.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },
  autoCoverIgnoreAllies: {
    name: 'SF2E_SIGHTLINES.SETTINGS.AUTO_COVER_IGNORE_ALLIES.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.AUTO_COVER_IGNORE_ALLIES.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },

  // Wall cover thresholds (percentage of the target token blocked by walls)
  wallCoverStandardThreshold: {
    name: 'SF2E_SIGHTLINES.SETTINGS.WALL_STANDARD_THRESHOLD.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.WALL_STANDARD_THRESHOLD.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Number,
    default: 50,
  },
  wallCoverGreaterThreshold: {
    name: 'SF2E_SIGHTLINES.SETTINGS.WALL_GREATER_THRESHOLD.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.WALL_GREATER_THRESHOLD.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Number,
    default: 70,
  },
  wallCoverAllowGreater: {
    name: 'SF2E_SIGHTLINES.SETTINGS.WALLS_ALLOW_GREATER.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.WALLS_ALLOW_GREATER.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: true,
  },
  autoCoverIgnoreProne: {
    name: 'SF2E_SIGHTLINES.SETTINGS.IGNORE_PRONE_TOKENS.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.IGNORE_PRONE_TOKENS.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false, // the rules do not except prone creatures from giving cover
  },
  keybindingOpensTMInTargetMode: {
    name: 'SF2E_SIGHTLINES.SETTINGS.KEYBIND_OPEN_MANAGER_TARGET_MODE.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.KEYBIND_OPEN_MANAGER_TARGET_MODE.hint',
    scope: 'world',
    // Deprecated per redesign mockup (removed from UI). Keep for backward compatibility.
    config: false,
    restricted: false,
    type: Boolean,
    default: false,
  },

  debug: {
    name: 'SF2E_SIGHTLINES.SETTINGS.DEBUG.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.DEBUG.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: false,
  },
  // Show Quick Edit tool in token controls
  showQuickEditTool: {
    name: 'SF2E_SIGHTLINES.SETTINGS.SIGHTLINES_QUICK_EDIT_TOOL.name',
    hint: 'SF2E_SIGHTLINES.SETTINGS.SIGHTLINES_QUICK_EDIT_TOOL.hint',
    scope: 'world',
    config: true,
    restricted: true,
    type: Boolean,
    default: true,
  },
};

/**
 * UI Constants
 */
export const UI_CONSTANTS = {
  ENCOUNTER_FILTER_TEXT: 'SF2E_SIGHTLINES.UI.ENCOUNTER_FILTER_TEXT',
};

/**
 * Keybinding configurations
 */
export const TIMED_OVERRIDE_TYPES = {
  ROUNDS: 'rounds',
  REALTIME: 'realtime',
};

export const TURN_TIMING = {
  START: 'start',
  END: 'end',
};

export const REALTIME_CHECK_INTERVAL_MS = 30000;

export const KEYBINDINGS = {
  openTokenManager: {
    name: 'SF2E_SIGHTLINES.KEYBINDINGS.OPEN_TOKEN_MANAGER.name',
    hint: 'SF2E_SIGHTLINES.KEYBINDINGS.OPEN_TOKEN_MANAGER.hint',
    editable: [{ key: 'KeyV', modifiers: ['Control', 'Shift'] }],
    restricted: true,
  },
  openQuickPanel: {
    name: 'SF2E_SIGHTLINES.KEYBINDINGS.OPEN_QUICK_PANEL.name',
    hint: 'SF2E_SIGHTLINES.KEYBINDINGS.OPEN_QUICK_PANEL.hint',
    editable: [],
    restricted: true,
  },
  toggleObserverMode: {
    name: 'SF2E_SIGHTLINES.KEYBINDINGS.TOGGLE_OBSERVER_MODE.name',
    hint: 'SF2E_SIGHTLINES.KEYBINDINGS.TOGGLE_OBSERVER_MODE.hint',
    editable: [{ key: 'KeyO', modifiers: [] }],
    restricted: false,
  },
  holdCoverOverride: {
    name: 'SF2E_SIGHTLINES.KEYBINDINGS.HOLD_COVER_OVERRIDE.name',
    hint: 'SF2E_SIGHTLINES.KEYBINDINGS.HOLD_COVER_OVERRIDE.hint',
    // No default binding; user can configure
    editable: [],
    restricted: false,
  },
  showAutoCoverOverlay: {
    name: 'SF2E_SIGHTLINES.KEYBINDINGS.SHOW_AUTO_COVER_OVERLAY.name',
    hint: 'SF2E_SIGHTLINES.KEYBINDINGS.SHOW_AUTO_COVER_OVERLAY.hint',
    editable: [{ key: 'KeyG', modifiers: [] }],
    restricted: false,
  },
  holdCoverVisualization: {
    name: 'SF2E_SIGHTLINES.KEYBINDINGS.HOLD_COVER_VISUALIZATION.name',
    hint: 'SF2E_SIGHTLINES.KEYBINDINGS.HOLD_COVER_VISUALIZATION.hint',
    editable: [{ key: 'KeyY', modifiers: [] }],
    restricted: false,
  },
  holdPeek: {
    name: 'SF2E_SIGHTLINES.KEYBINDINGS.HOLD_PEEK.name',
    hint: 'SF2E_SIGHTLINES.KEYBINDINGS.HOLD_PEEK.hint',
    editable: [],
    restricted: false,
  },
  toggleGmObserverView: {
    name: 'SF2E_SIGHTLINES.KEYBINDINGS.TOGGLE_GM_OBSERVER_VIEW.name',
    hint: 'SF2E_SIGHTLINES.KEYBINDINGS.TOGGLE_GM_OBSERVER_VIEW.hint',
    uneditable: [{ key: 'KeyG', modifiers: ['Control'] }],
    editable: [],
    restricted: true,
  },
  holdDoorPeek: {
    name: 'SF2E_SIGHTLINES.KEYBINDINGS.HOLD_DOOR_PEEK.name',
    hint: 'SF2E_SIGHTLINES.KEYBINDINGS.HOLD_DOOR_PEEK.hint',
    editable: [],
    restricted: false,
  },
  showWallCoverLabels: {
    name: 'SF2E_SIGHTLINES.KEYBINDINGS.SHOW_WALL_COVER_LABELS.name',
    hint: 'SF2E_SIGHTLINES.KEYBINDINGS.SHOW_WALL_COVER_LABELS.hint',
    editable: [],
    restricted: true,
  },
  openWallManager: {
    name: 'SF2E_SIGHTLINES.KEYBINDINGS.OPEN_WALL_MANAGER.name',
    hint: 'SF2E_SIGHTLINES.KEYBINDINGS.OPEN_WALL_MANAGER.hint',
    editable: [],
    restricted: true,
  },
  openHazardLootManager: {
    name: 'SF2E_SIGHTLINES.KEYBINDINGS.OPEN_HAZARD_LOOT_MANAGER.name',
    hint: 'SF2E_SIGHTLINES.KEYBINDINGS.OPEN_HAZARD_LOOT_MANAGER.hint',
    editable: [],
    restricted: true,
  },
  showVisibilityFactors: {
    name: 'SF2E_SIGHTLINES.KEYBINDINGS.SHOW_VISIBILITY_FACTORS.name',
    hint: 'SF2E_SIGHTLINES.KEYBINDINGS.SHOW_VISIBILITY_FACTORS.hint',
    editable: [],
    restricted: true,
  },
};
