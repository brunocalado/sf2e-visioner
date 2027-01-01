# Concealing aura

Two effects for a cloud that moves with a creature: everyone inside is concealed,
everyone outside is concealed to those inside, and the creature at the center sees
through it.

Import `in-area.json` as a world effect item. Import `caster.json`, then replace
`Item.REPLACE_WITH_IN_AREA_EFFECT_ID` in its Aura rule with the imported In Area
item's UUID. Apply the Source effect to the creature. The system's own Aura rule
applies the In Area effect to whoever enters and removes it when they leave.

Both visibility operations replace only Observed with Concealed. A direct
`state: "concealed"` override would also turn invisible creatures into concealed
ones. The creature at the center ignores only the sources tagged `concealing-aura`,
so invisibility and concealment from anything else still count for it.

Several visibility replacements can be active on the same creature. Removing an
effect removes its own and leaves the others.

## Custom factor labels

Set the optional `label` on an `SF2eSightlinesEffect` rule to change the text that
`getVisibilityFactors` returns for it, which other modules show in chat cards:

```json
{
  "key": "SF2eSightlinesEffect",
  "label": "Concealing Aura",
  "operations": [{
    "type": "overrideVisibility",
    "direction": "from",
    "fromStates": ["observed"],
    "toState": "concealed",
    "source": "concealing-aura-within",
    "sourceTags": ["concealing-aura"]
  }]
}
```

An operation's own `label` is used before the rule's. Without either, the text is
the localized "Rule-element override". Labels are only for display: source ids, tags
and the `rule-element-override` slug do not change. Only the override that won is
reported for each pair of tokens.
