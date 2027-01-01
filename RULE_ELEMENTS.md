# SF2e Sightlines Rule Elements

This document describes the custom rule elements provided by the SF2e Sightlines module for controlling visibility, cover, and related mechanics through the `SF2eSightlinesEffect` key.

## Overview

The `SF2eSightlinesEffect` rule element accepts an array of operations that modify visibility, cover, detection modes, senses, and action qualifications. All operations use the same priority-based stacking system: when multiple operations target the same pair, every active operation is applied cumulatively in descending priority order.

## Core Concepts

### Priority Stacking

Rule element operations are prioritized numerically. When multiple operations apply to the same observer-target pair, every active operation is applied cumulatively in descending priority order. Priority controls the order of application, not exclusion; all operations that pass their predicates are applied to the running state.

### Cover Ladder

Relative cover adjustments use a cover ladder. For `mode: "step"`:

- None = 0
- Lesser = 1
- Standard = 2
- Greater = 4

Steps clamp to the ladder: stepping down from None stays at None; stepping up from Greater stays at Greater.

For `mode: "bonus"`, the adjustment amount is subtracted from the AC bonus (e.g., `-2` reduces any cover AC bonus by 2). The cover values map to AC bonuses: none = 0, lesser = 1, standard = 2, greater = 4. After applying the adjustment, the result clamps back to the cover ladder.

For `mode: "minimum"`, the result is the higher of the current cover and `state` (e.g., `state: "lesser"` turns none into lesser and leaves lesser, standard, and greater unchanged). An unknown `state` leaves cover unchanged.

### Scopes

- **`while-active`**: The adjustment persists for the entire duration of the effect
- **`next-attack`**: The adjustment applies to the first qualifying roll, then clears; cannot be re-applied until the effect is toggled or reapplied

## Operations

### adjustCover

Adjusts a target's effective cover at roll time without permanently changing stored cover values. Useful for spells and abilities that penetrate cover or ignore it, and for abilities that guarantee a minimum level of cover.

**Fields:**

- `type` (required): `"adjustCover"`
- `mode` (required): `"step"`, `"bonus"`, or `"minimum"`
  - `"step"`: Adjust by cover steps (e.g., `-1` reduces standard to lesser)
  - `"bonus"`: Adjust by AC bonus amount (e.g., `-2` for a -2 AC bonus)
  - `"minimum"`: Raise cover to at least `state`, never lowering it
- `steps` (required if mode is `"step"`): Integer, positive or negative (e.g., `-1`, `2`)
- `amount` (required if mode is `"bonus"`): Integer AC bonus (e.g., `-2`)
- `state` (required if mode is `"minimum"`): `"lesser"`, `"standard"`, or `"greater"`
- `scope` (required): `"while-active"` or `"next-attack"`
- `direction` (required): `"from"` (observer gains reduced cover view) or `"to"` (target gains reduced cover protection)
- `observers` (required if direction is `"from"`): `"all"`, `"enemies"`, `"allies"`, `"targeted"`, `"selected"`, or `"specific"`
- `targets` (required if direction is `"to"`): `"all"`, `"enemies"`, `"allies"`, `"targeted"`, `"selected"`, or `"specific"`
- `tokenIds` (required if `observers`/`targets` is `"specific"`): a list of scene token ids the adjustment is scoped to
- `predicate` (optional): Predicate array evaluated against the roll context; adjustments apply only if true
- `source` (optional): Label for audit/chat output (e.g., `"cover-ignoring-effect"`)

**Behavior:**

- **Cumulative application**: All active adjustments are applied cumulatively to the cover state in descending priority order; priority controls application order only, not exclusion
- **Next-attack consume-once**: A `next-attack` adjustment applies to the first qualifying roll, then the adjustment is consumed and cleared from the flag; it returns only if the carrying effect is reapplied or retriggers the operation
- **While-active persist**: A `while-active` adjustment remains active for the entire effect duration
- **Predicate gating**: If a predicate is supplied, the adjustment only applies if the predicate evaluates true in the roll context

**Examples:**

**One step less cover (step-based, while-active):**
```json
{
  "key": "SF2eSightlinesEffect",
  "operations": [
    {
      "type": "adjustCover",
      "mode": "step",
      "steps": -1,
      "direction": "from",
      "observers": "all",
      "scope": "while-active",
      "source": "cover-ignoring-effect"
    }
  ],
  "priority": 120
}
```

All observers treat the target as having one less step of cover (e.g., standard becomes lesser) for the duration of the effect.

**A weapon that punches through cover (bonus-based, next-attack, with predicate):**
```json
{
  "key": "SF2eSightlinesEffect",
  "operations": [
    {
      "type": "adjustCover",
      "mode": "bonus",
      "amount": -2,
      "direction": "to",
      "targets": "targeted",
      "scope": "next-attack",
      "source": "cover-piercing-weapon",
      "predicate": ["item:slug:cover-piercing-weapon"]
    }
  ],
  "priority": 120
}
```

When rolling an attack with the item whose slug is `cover-piercing-weapon`, the target's cover AC bonus is reduced by 2 on the next attack roll, then the adjustment clears.

**A defensive stance (minimum, while-active):**
```json
{
  "key": "SF2eSightlinesEffect",
  "operations": [
    {
      "type": "adjustCover",
      "mode": "minimum",
      "state": "lesser",
      "direction": "from",
      "observers": "all",
      "scope": "while-active",
      "source": "defensive-stance"
    }
  ],
  "priority": 120
}
```

The creature carrying the effect has at least lesser cover against every attacker while the effect exists. Existing standard or greater cover is kept. Removing the effect removes the adjustment.

Other modules can check support with `game.modules.get("sf2e-sightlines").api.coverAdjustmentModes`, which returns `["step", "bonus", "minimum"]`.

**Scoped to a specific creature:**

Use `"specific"` with `tokenIds` (scene token ids) to adjust cover for one chosen pair instead of the whole scene. The field follows `direction`: `"to"` reads `targets`, `"from"` reads `observers`.

Effect on the attacker — reduce one specific defender's cover from this attacker only:
```json
{
  "key": "SF2eSightlinesEffect",
  "operations": [
    {
      "type": "adjustCover",
      "mode": "step",
      "steps": -1,
      "direction": "to",
      "targets": "specific",
      "tokenIds": ["<defenderTokenId>"],
      "scope": "while-active",
      "source": "vs-specific"
    }
  ],
  "priority": 120
}
```

Effect on the defender — reduce its cover only against one specific attacker:
```json
{
  "key": "SF2eSightlinesEffect",
  "operations": [
    {
      "type": "adjustCover",
      "mode": "step",
      "steps": -1,
      "direction": "from",
      "observers": "specific",
      "tokenIds": ["<attackerTokenId>"],
      "scope": "while-active",
      "source": "vs-specific"
    }
  ],
  "priority": 120
}
```

Every other creature continues to use its normally detected cover. `"targeted"` (current targets), `"enemies"`, and `"allies"` are also accepted in place of `"specific"`.

---

## Additional Operations

The rule element takes 13 other operations. In all of them `source` names the operation, `predicate` limits it, and `priority` on the rule orders it.

`direction` says whose view changes. With `"from"`, it is how the observers see the creature that carries the effect. With `"to"`, it is how that creature sees the others. `observers` accepts the same values as in `adjustCover`, with `tokenIds` for `"specific"` and `range` for a distance in feet.

| Operation | What it does | Its fields |
|---|---|---|
| `overrideVisibility` | Sets a visibility state, or replaces some states with another | `state`, or `fromStates` with `toState`; `direction`, `observers`, `range`, `sourceTags`, `levelComparison`, `selectors` |
| `conditionalState` | Sets one state while the creature has a condition and another while it does not | `condition`, `thenState`, `elseState`, `stateType`, `direction`, `observers` |
| `distanceBasedVisibility` | Sets the state by distance | `distanceBands`, each with `minDistance`, `maxDistance` and `state`; `direction`, `observers` |
| `auraVisibility` | Sets the state between those inside and outside a radius around the creature | `auraRadius`, `insideOutsideState`, `outsideInsideState`, `sourceExempt`, `includeSourceAsTarget`, `auraTargets` |
| `ignoreVisibilitySources` | Lets the creature see through tagged sources. See [source tags](docs/visibility-source-tags.md) | `sourceTags`, `fromStates` |
| `overrideCover` | Sets the cover between the creature and others | `state`, `direction`, `targets`, `range`, `preventAutoCover` |
| `provideCover` | Makes the creature a source of cover for others | `state`, `blockedEdges`, `requiresTakeCover`, `autoCoverBehavior` |
| `modifySenses` | Changes the senses the creature already has | `senseModifications`: a sense type or `all`, each with `range`, `maxRange` or `precision` |
| `modifyDetectionModes` | Changes the token's detection modes | `modeModifications`: a mode id or `all`, each with `enabled`, `range` or `maxRange` |
| `modifyActionQualification` | Changes what lets the creature Hide, Sneak or Seek | `qualifications`: `hide`, `sneak` or `seek`, each with keys such as `qualifiesOnConcealment`, `qualifiesOnCover`, `ignoreConcealment` |
| `modifyLighting` | Treats the creature as standing in a given light | `lightingLevel` |
| `offGuardSuppression` | Keeps the creature from being off-guard because of a state | `suppressedStates` |
| `shareVision` | Shares vision with another creature | `masterActorUuid`, `mode`: `"one-way"`, `"two-way"`, `"replace"` or `"reverse"` |

`scripts/rule-elements/examples.json` has a complete rule for several of them.

### Concealed Against Ranged Attacks

An effect on the defender can apply Concealed only during incoming ranged attack rolls:

```json
{
  "key": "SF2eSightlinesEffect",
  "operations": [
    {
      "type": "overrideVisibility",
      "state": "concealed",
      "selectors": ["attack-roll"],
      "predicate": ["item:ranged"],
      "direction": "from",
      "observers": "all"
    }
  ]
}
```

`selectors` declares the system's roll contexts in which Sightlines evaluates the operation. Its `predicate` is passed unchanged to the system's predicates, so any roll options available to that context can qualify the visibility state. This example supplies `target:condition:concealed` for ranged attacks while leaving the token's normal observer-target state unchanged.
