# SF2e Sightlines user guide

SF2e Sightlines keeps track of who can see whom, and how much cover each target has, for every pair of tokens in a Starfinder 2e game.

This guide starts with a short first scene. After that, each section covers one part of the module, so you can jump to what you need.

- [Install](#install)
- [Your first scene](#your-first-scene)
- [How the module thinks](#how-the-module-thinks)
- [Read the badges on the map](#read-the-badges-on-the-map)
- [Change a state by hand](#change-a-state-by-hand)
- [Automatic cover](#automatic-cover)
- [Automatic visibility](#automatic-visibility)
- [Seek, Hide, Sneak and the other actions](#seek-hide-sneak-and-the-other-actions)
- [Search while exploring](#search-while-exploring)
- [Hidden loot, hazards, walls and tiles](#hidden-loot-hazards-walls-and-tiles)
- [Walls and ledges](#walls-and-ledges)
- [Regions](#regions)
- [Peek through doors and around corners](#peek-through-doors-and-around-corners)
- [Open a door slowly](#open-a-door-slowly)
- [Share vision between tokens](#share-vision-between-tokens)
- [See everything as the GM](#see-everything-as-the-gm)
- [Immersive vision](#immersive-vision)
- [What you still do by hand](#what-you-still-do-by-hand)
- [Settings](#settings)
- [Shortcuts and tools](#shortcuts-and-tools)
- [Troubleshooting](#troubleshooting)

## Install

You need Foundry VTT v14 (build 14.371 or later) and the Starfinder 2e system 1.7.2 or later. The SF2e Toolkit module is required as well: it holds the look shared by the SF2e modules.

1. In Foundry's setup screen, open **Add-on Modules** and click **Install Module**.
2. Paste this link in **Manifest URL** and click **Install**. If Foundry does not install SF2e Toolkit with it, install it the same way from its own link, `https://github.com/brunocalado/sf2e-toolkit/releases/latest/download/module.json`.

```
https://github.com/brunocalado/sf2e-sightlines/releases/latest/download/module.json
```

3. Launch your world, open **Manage Modules** and enable **SF2e Sightlines**.

Do not run it with PF2e Visioner in the same world, because both would answer every roll. Perceptive is not supported next to it either. The GM sees a warning when one of them is on.

## Your first scene

1. Put a few tokens on a scene that has walls. Automatic cover is already on.
2. Select a token and target another one, then roll a Strike. If a creature or a wall is in the way, the target's AC includes the cover.
3. Open **Game Settings → Configure Settings → SF2e Sightlines** and open **SF2e Sightlines Settings**. In the **A.V.S. Settings** tab, turn on **Enable Auto-Visibility System** if you want visibility worked out for you too. It starts off.
4. Hover over a token. Badges on the other tokens show how each of them sees the one under the mouse.
5. Select a token and press **Ctrl+Shift+V**. The Token Manager opens, and there you can change any of those states.

## How the module thinks

Every state belongs to a pair: an **observer**, who looks, and a **target**, who is looked at. A guard can observe the soldier and not know that the operative is there, at the same time.

**Visibility**

| State | What it means for the observer |
| --- | --- |
| Observed | Nothing special. |
| Concealed | A DC 5 flat check to target the creature. |
| Hidden | A DC 11 flat check to target the creature, and the observer is off-guard to it. |
| Undetected | The observer doesn't know where the creature is, and is off-guard to it. |
| Unnoticed | The observer doesn't know that the creature is there at all. |

The module sets the state. It does not roll the flat check.

**Cover**

| Cover | Bonus |
| --- | --- |
| Lesser | +1 to AC |
| Standard | +2 to AC, Reflex saves and Stealth checks. You can Hide behind it. |
| Greater | +4 to AC, Reflex saves and Stealth checks. You can Hide behind it. |

Every state has an icon and a name, so you never need to tell them apart by color alone.

**Automatic or by hand.** A state comes either from the module's own calculation or from an **override**, which is a state that someone set. Overrides come from the Token Manager, the Quick Panel and the results you apply from the chat. An override wins over the calculation until you remove it, it expires, or you accept a change that replaces it.

## Read the badges on the map

| To see | Do this |
| --- | --- |
| How the others see a token, and its cover | Hover over the token |
| How a token sees the others | Hold **O** while you hover |
| The cover badges of a token | Hold **G** |
| The cover around a token, drawn on the map | Hold **Y** while you hover |
| Why the selected token sees the others that way (GM only) | Hold the key you chose for **Show Visibility Factors** |

![Badges on the tokens around the one under the pointer](badges.webp)

By default **Y** works only during combat. Turn off **Restrict Auto-Cover Visualization to Combat** to use it at any time.

Click a badge to open the Token Manager for that pair. If badges get in the way of your clicks, turn off **Tooltip Badges Open Token Manager**.

**Players** see the badges for what their own tokens notice. The "how others see me" side is off for them, because Hide and Sneak are secret checks; the GM shows it by turning off **Remove Target Hover Tooltips from Players**. **Allow Player Tooltips** turns all badges off for them.

**Explain Visibility on Hover** adds a small box that says why a token is hidden, concealed or undetected. Each person turns it on for themselves. For players it also needs the GM to turn on **Let Players See Hover Explanations**.

## Change a state by hand

Only the GM can change states.

### Token Manager

Open it with **Ctrl+Shift+V**, or with the button on the token's HUD. The title of its window is Sightlines Manager. It shows one token and its relation to every other one.

![The Token Manager in the Visibility tab](token-manager.webp)

- Choose the **Visibility** or the **Cover** tab.
- Choose **Observer** to change how this token sees the others, or **Target** to change how the others see it.
- Click a state icon in a row. The buttons next to **Set all** change a whole group, such as all NPCs.
- With automatic visibility on, the **AVS** choice gives a row back to the automatic calculation.
- Click **Apply Current** to save this tab in this mode, or **Apply Both** to save visibility and cover.

The filters at the top show only the tokens in the encounter, or leave out allies, tokens hidden in Foundry, and walls.

**For a limited time.** The clock in a row sets how long the override lasts: rounds, minutes or a number of your own. For rounds, you also choose if it ends at the start or the end of a creature's turn. Round durations need an active combat. Running timers are listed under **Active Timed Overrides**, where you can cancel them.

### Quick Panel

The Quick Panel is a small window for fast changes. Open it with the bolt tool in the Token Controls. Select the tokens that look, target the tokens they look at, and click a state. It also has buttons to select or target the whole party or all enemies, and to swap who looks at whom.

### Clear everything

The trash can in the Token Controls deletes what Sightlines stored for the selected tokens. With nothing selected it clears the whole scene. This cannot be undone.

## Automatic cover

Automatic cover is on when you install the module.

- A Strike gets lesser, standard or greater cover from the creatures and walls between attacker and target.
- A Reflex save against an area spell, an area weapon, an automatic weapon or a grenade gets cover from the point where the area starts.
- Aim, and everything else in the system that reduces cover, reduces the cover the module applied.
- With Commanding Height, a ranged Strike ignores lesser cover from allies.

![The cover around a token drawn on the map while the Y key is held](cover.webp)

**Change it for one roll.** When the roll dialog is open, you can pick another cover there. If you roll without the dialog, hold the key you chose for **Hold to Override Cover on Quick Rolls** while you click the Strike. The chat card shows that the cover was changed.

**Change what a token gives.** In the token's configuration, the **Vision** tab has a **Cover** choice: automatic, none, or a fixed level. The shield tool in the Token Controls goes through the same choices for the selected tokens. Tiles have the same choice in their configuration. A tile gives no cover until you pick a level.

**Change how tokens block.** **Token Ray Intersection Mode** decides when a creature in the way counts:

| Mode | A creature gives cover when |
| --- | --- |
| Any | The line touches its space. The cover is lesser, or standard if the creature is at least two sizes larger than attacker and target. |
| 10% (default) | The line crosses 10% or more of its side. |
| Side Coverage | It covers enough of the side: standard at 50%, greater at 70%. |
| Tactical | Lines from corner to corner say so. |

Other settings leave out dead, prone, undetected, allied, smaller, same-size or larger creatures. Dead creatures are left out by default.

**Walls** give standard cover when they block 50% of the target, and greater cover at 70%. You can change both numbers, or keep walls from giving greater cover.

## Automatic visibility

Turn on **Enable Auto-Visibility System**, called AVS in the module's windows. It is off when you install the module.

- Each creature's sight and special senses, the light, darkness and walls decide if a token is observed, concealed, hidden or undetected to each of the others.
- The Concealed, Invisible, Hidden and Undetected conditions count however the creature got them.
- A vague sense tells a creature that something is there, but does not locate it.
- The areas of smoke grenades, Mist, the Moisture Harvester, Veil of Ink and Vent Gas conceal who is inside from who is outside, and the other way around, until the area is deleted.

**When a change meets an override.** If a token moves or the light changes, an override that you set earlier may no longer fit. A floating button appears with the number of changes to check.

- Click it to see the list. **Accept** removes the override and lets the calculation decide. **Reject** keeps your override, and the same change is not proposed again until the situation is different.
- Shift+right-click the button to reject all. A plain right-click opens the list, like a click.
- Drag the button to move it.

**Darkness.** For lights that are darkness sources, the moon tool in the Lighting Controls chooses between plain and heightened darkness (rank 4 or higher). In heightened darkness, darkvision sees a creature as concealed and greater darkvision sees it normally. The light's own configuration has the same option.

**Where it runs.** **AVS Only Active in Combat** limits it to encounters. **Disable AVS for this Scene**, in the Basics tab of the scene configuration, turns it off for one scene. The scene configuration also has its own **Dim Lighting Threshold**.

## Seek, Hide, Sneak and the other actions

When someone rolls Seek, Hide, Sneak, Create a Diversion, Point Out or Take Cover, a panel appears under the roll in the chat.

1. The GM clicks **Open … Results**. The window has one row for each creature, with the roll, the DC, the result and the change it makes.
2. Pick another state in a row if you disagree with the result.
3. Click **Apply** in a row, or **Apply All**. **Revert** puts a row back as it was.

![The results of a Seek, with one row for each creature](seek.webp)

**Apply Changes** in the chat panel applies everything without opening the window.

**Sneak takes two steps.** Click **Start Sneak** before moving, so the module remembers where the creature was. Then move the token. The player tells the GM when the movement is done, and the GM opens the results, which check the start and the end of the path. The results start with the Stealth bonus of the cover the creature had at both ends: +2 for standard, +4 for greater. Pick another bonus in the row if the cover was not there the whole way, or was better. The increase from Take Cover does not count, because the creature is moving.

**Seek.**

- A Seek result about a creature without line of sight can wait. It is applied when there is line of sight.
- **Limit Combat Seek Range** and **Limit Exploration Seek Range** leave out targets that are too far away. The distance is 30 feet by default.
- With **Use Seek Template**, during an encounter, the player clicks **Setup Seek Template** in the chat panel and places an area. Only creatures in the area are checked.

**Attacks and other actions from hiding.** When a hidden or undetected creature attacks, the chat card offers **Open Attack Consequences**, where the GM applies how the others see it now. When it takes another action that gives it away, the card offers **Open Stealth Break**. Hide, Sneak, Step and a few others, such as Seek and Take Cover, don't give it away. You can turn that second panel off with **Reveal stealthed creatures after other actions**.

**Feats the module knows.** Swift Sneak and Legendary Sneak are taken into account. Instinctive Camouflage, Camouvisage, Natural Camouflage and Meld with Nature let a creature Hide and Sneak without cover. For abilities that have to be switched on, use the **Apply Sightlines Effect** button on their chat card. Canny Survivor, Dramatic Blocking and Chronoculus Eye keep a creature from being off-guard to hidden and undetected attackers.

**Stealth for initiative.** With **Encounter Stealth Initiative Visibility**, who rolled Stealth for initiative starts undetected by the creatures whose Perception DC they beat, and is hidden from them in the combat tracker. An enemy's Stealth roll for initiative goes to the GM only. It is off by default.

## Search while exploring

Characters who have Search as their exploration activity can look for something that is hidden without a roll from the player.

- **Creatures, loot and hazards:** open the token's HUD and click the magnifier. It appears on hidden NPCs, loot and hazards that have a Stealth DC.
- **Hidden walls:** select the wall and click the magnifier in the Wall Controls.
- **Hidden tiles:** use **Roll Search Exploration** in the tile configuration.

The module makes a secret Perception check for each character who is searching, and the GM opens the results from the chat.

## Hidden loot, hazards, walls and tiles

### Loot and hazards

Click the open box in the Token Controls to open the **Hazard/Loot Manager**. It lists every loot and hazard token in the scene. Set each one to **Observed** or **Undetected** for the player characters, change its Stealth DC, or use the DC for the party's level.

In the token's configuration, the **Vision** tab has a **Stealth DC** for loot, and the **Minimum Perception Proficiency** needed to find a hazard or loot.

### Walls

1. Open the wall's configuration and click **Open Sightlines Wall Settings**.
2. Turn on **Hidden Wall**. Give it a name in **Wall Identifier** and, if you want, its own Stealth DC. An empty DC uses **Wall Stealth DC**, which is 15.
3. In **Connected Walls**, write the names of the walls that are found together with this one.

When a character finds the wall, an indicator appears on the map for that character's player.

### Tiles

Turn on **Hidden Tile** in the tile's configuration. Players don't see the artwork until their character finds it. The GM always does.

### Prepare a scene

The crossed-out eye in the Token Controls, **Hidden Scene Visibility**, sets all loot, hazards, hidden walls and hidden tiles to hidden for the player characters, including the ones you add to the scene later. **Clear Prep** undoes it.

## Walls and ledges

**Wall Manager.** The first Sightlines tool in the Wall Controls lists all walls in the scene. You can search and filter them, and change type, name, hidden, cover and Stealth DC for many at once.

**Cover of a wall.** A wall can calculate its cover, never give any, or be limited to lesser, standard or greater. The shield tool in the Wall Controls goes through the choices for the selected walls.

**Ledge.** In a wall's Sightlines settings, **Ledge** treats the wall as the edge of a raised floor. Creatures above and below get cover from how much of them the edge hides. Write the height in **Ledge elevation (ft)**, or leave it empty to use the level the wall belongs to. A ledge without a height does nothing.

**Blocks scent** stops scent at that wall. An open door lets it through.

**Simplify Walls and Simplify Lights.** Imported maps often have more walls and lights than they need. These two tools, in the Wall Controls and the Lighting Controls, join them into fewer. You see the numbers before you confirm, and you can undo it afterwards. Doors, one-way walls and darkness sources are never changed.

## Regions

Add these behaviors to a Foundry region:

| Behavior | What it does |
| --- | --- |
| Sightlines Visibility | Sets a visibility state between who is inside and who is outside. |
| AVS Concealment | Conceals a target when the line of sight crosses the region. |
| Region Cover | Gives cover. Choose if tokens inside always have it, only when the line crosses the edge, or only when seen from outside. |
| Sense Suppression | Turns off chosen senses for who is inside, or makes who is inside impossible to notice with them. |
| Daylight Through Opening | Lets daylight into a dark interior. See [Immersive vision](#immersive-vision). |

A concealment region can have a source tag, such as `smoke`, so that a creature that sees through smoke ignores only that. [Visibility source tags](visibility-source-tags.md) explains how.

For effects on creatures instead of places, see [Rule elements](../RULE_ELEMENTS.md).

## Peek through doors and around corners

A player can look through a closed door or around a corner without moving the token. Both need a key: open **Configure Controls** and choose one for **Door Peek** and one for **Toggle Peek (Corner)**.

**Through a door**

1. The GM opens the door's configuration, clicks **Open Sightlines Wall Settings** and turns on **Allow Peeking**. To allow every door in the world, turn on **Make All Doors Peekable**.
2. The player selects one token next to the door, points at the door control and presses the key.
3. The player moves the mouse to aim, and presses the key again to stop.

With a **Peek DC** on the door, the module first makes a secret Perception check, and only a success opens the view. Each door also has its own slit angle, aim angle and range.

**Around a corner**

Select one token, move the mouse toward the corner and press the key. The view follows the mouse. Press again to stop. The GM can turn this off with **Enable Corner Peeking**.

**The GM's control.** With **Require GM Approval for Door Peek**, each request asks the GM first. A tool in the Token Controls blocks peeking for all players for a while: corners, doors or both.

## Open a door slowly

Point at a door control, hold **Shift** and scroll **up to open** or **down to close**. Each step is 1 degree. The GM can change it, from 1 to 45 degrees, in **Slow Door Opening Step (Degrees)**.

- Once you start, the same door stays selected even if the mouse moves away. Release **Shift** to finish.
- A partly open door still blocks what its wall blocks. It has an outline and shows its angle, for example **35°**. A fully open door is a normal open door.
- A normal click still opens or closes the whole door.
- Locked doors stay locked.

Players need permission to use doors, a connected GM and a game that is not paused. They must also select a creature of their own, or the party token, within reach of the door (at least 5 feet). The GM can use any door from anywhere.

### Sounds

In the door's **Open Sightlines Wall Settings** window:

1. Turn on **Slow Door Sounds**. It is off by default.
2. Choose a short clip in **Slow Door Sound File** and set the volume.

The clip plays once each time someone holds **Shift** and moves the door. It is separate from the normal door sounds.

**A sound that follows the angle.** Click **Edit angle sound timeline** and turn on **Timeline**. Give clips to ranges between 0° (closed) and 90° (open), with their own volume, trim and loop. A range without a clip is silent. Closing uses the same ranges unless you turn on **Separate closing audio**. The angle slider plays the sounds only for you, so you can try them without moving the door. Click **Save timeline** when you are done, and keep **Slow Door Sounds** on for the door.

## Share vision between tokens

In the token's configuration, the **Vision** tab has two choices for companions and summoned creatures.

- **Vision Master** shares sight with another token. The mode says who sees what: the minion sees both, both see both, the minion sees only what the master sees, or the master sees only what the minion sees.
- **Encounter Master** makes the token count as part of the encounter when another token is in it. Use it for companions that are not in the combat tracker.

A floating button shows when the selected token shares vision. Click it to go to the other token, and right-click it to stop sharing.

## See everything as the GM

Press **Ctrl+G** for the **GM Observer View**. It lightens the scene and shows hidden, undetected and unnoticed creatures with a badge for their state. The rules don't change, and players see nothing different. It is also a tool in the Lighting Controls.

While Sightlines is active, **Ctrl+G** belongs to this view and not to the system's own GM Vision. The two are not the same: GM Vision stops automatic visibility from working, and the module warns you about it.

## Immersive vision

These effects make darkness and sight feel more physical. They never change visibility states or the rules. All of them start off, except **Animater Window Light**.

**Each player** can turn on two of them, in **Configure Settings → SF2e Sightlines**:

- **Peripheral Vision** blurs, grays and darkens the edges of the screen around your token. **Peripheral Vision Strength** says how much.
- **Vision Edge Softness** softens the edges of what you see at walls.

**The GM** sets the others in **SF2e Sightlines Settings → Vision → Immersive Vision**:

- **Creature Vision Profiles** colors each player's view to match the eyes of their token.
- **Default Vision Profile** is for tokens that don't choose a profile. **Automatic (from traits)** picks Elf or Dwarf from the creature's traits, and the module's default for everyone else.
- **Dark Adaptation** makes a player's view start dark when their token walks into darkness, and adjust over time. Coming back into light is too bright for a moment. **Dark Adaptation Time** is for human eyes. Dwarves, canids, felids and owls adjust faster.
- **Night Eyes: Glimpses** draws concealed creatures blurred and gray.
- **Night Eyes: Silhouettes** draws creatures dark when there is bright light behind them, for viewers without darkvision.

Each token can choose its own profile in the **Vision** tab of its configuration.

### Night sky

**Outdoor Sky**, in the Environment tab of the scene configuration, sets the darkness and the moon color when you save. The moonlit presets count as dim light, and starlight as darkness. **Follow calendar moon** takes the phase from Calendaria or Simple Calendar Reborn.

If the scene follows the system's world clock, the clock decides the darkness. If Animater's **Darkness follows the sun** controls the scene, the preset is off and Animater takes over.

### Daylight through an opening

1. Draw a region over the cave mouth or the window and add the **Daylight Through Opening** behavior.
2. Set the direction the opening faces inward (0 is north, clockwise), how far the light reaches, its spread and its color.
3. Use Foundry's *Adjust Darkness Level* behavior to keep the interior dark.

The light counts as real light for automatic visibility. It shines only while the scene's darkness is at or below **Max Outdoor Darkness**.

### With Animater

- **Animater Window Light** makes sunlight through windows and open doors real light where it lands in a dark place. A bright moon does the same with dim light. It is on by default.
- **Follow Animater Sun**, in the Daylight Through Opening behavior, makes the light move with the clock.
- Peripheral Vision, Creature Vision Profiles and Dark Adaptation also apply to Animater's painted roofs.

## What you still do by hand

Set these with an override in the Token Manager, a [region](#regions), or an effect with a [rule element](../RULE_ELEMENTS.md).

- Cover that an ability gives or removes for a moment, such as Eclipse Strike, Go to Ground!, Coordinated Fire, Dive for Cover or Warp Terrain.
- Concealment that cannot be used to Hide or Sneak, such as Blur or Divine Firewall. The creature is concealed, but the module does not know about the exception.
- Effects that work only on some observers, such as Cloaking Field, Camera Blur and Selective Invisibility.
- Effects that reveal, such as Corona, Star Brand and Glitterbomb.
- The smoke of Fog of War, and clouds with a shape of their own, such as Synthesize Vapor, Shrouding Sphere and Wall of Plasma.
- Deleting a cloud when it ends. The system does not do it and neither does the module.
- Terrain Stalker and Voidpath's stealth without a roll, Camouflage Expert, Face in the Crowd, Squishy Cover, Slip From Sight, Ghost and Ghost Tap.
- Senses that a creature has only as text, such as techsense or smoke vision. Motion sense is treated like any other sense, so it also notices a creature standing still.
- Flat checks. The module sets the state and does not roll the check.

## Settings

Open **Game Settings → Configure Settings → SF2e Sightlines**. A few settings are in that list. The others are in the **SF2e Sightlines Settings** window, which only the GM can open.

### For each person

These are in the list, and each person has their own value.

| Setting | Default | What it does |
| --- | --- | --- |
| Explain Visibility on Hover | Off | Shows why a token is hidden, concealed or undetected. |
| Tooltip Size | Medium | Size of the badges. |
| Tooltip Badges Open Token Manager | On | Clicking a badge opens the Token Manager. |
| Shared Vision Indicator Size | Small | Size of the shared vision button. |
| Peripheral Vision | Off | Blurs and grays the edges of the screen. |
| Peripheral Vision Strength | 0.6 | How strong that effect is. |
| Vision Edge Softness | 0 | Softens the edges of what you see. |

### In the list, for the GM

| Setting | Default | What it does |
| --- | --- | --- |
| Enable Hover Tooltips | On | Shows the badges when you hover over a token. |
| Allow Player Tooltips | On | Players can see badges too. |
| Let Players See Hover Explanations | Off | Players can use Explain Visibility on Hover. |
| Remove Target Hover Tooltips from Players | On | Players don't see how others see their tokens. |
| System conditions act as Sightlines overrides | Off | The Hidden, Concealed and Undetected conditions set the state for the creature's enemies. |
| Require GM Approval for Door Peek | Off | Players ask before peeking through a door. |
| Enable Corner Peeking | On | Players can peek around corners. |
| Debug Mode | Off | Writes details to the browser console. |

### SF2e Sightlines Settings window

**General**

| Setting | Default | What it does |
| --- | --- | --- |
| Token HUD Button | On | Adds the Token Manager button to the token's HUD. When off, a floating button appears instead. |
| Search Exploration HUD Button | On | Adds the magnifier to the HUD of hidden creatures and objects. |
| Sightlines Scene Controls | On | Adds Sightlines' tools to the Token, Wall and Lighting Controls. |
| Sightlines Quick Edit Tool | On | Adds the Quick Panel to the Token Controls. |
| Hide Health Estimates on Hidden Tokens | Off | Hides health estimates from PF2e HUD and PF2e Docker on tokens that are not seen. |
| Hidden Wall Indicator Width | 10 | Width of the mark on a hidden wall, in pixels. |
| Dim Lighting Threshold | 0.25 | Light level below which a place is dim. |
| Extinguish Held Light When Swimming | Off | Turns off held lights when a token starts to swim. |
| Relight Held Light When Leaving Swimming | Off | Turns them on again afterwards. |
| Sightlines Manager Roll Comparison | Off | Adds the last roll against the DC to the Token Manager. |
| Set Default "Encounter Only" State | On | Windows start with only the tokens in the encounter. |
| Set Default "Ignore Allies" State | On | Windows start without allies. |
| Set Default "Hide Foundry Hidden" State | On | Windows start without tokens hidden in Foundry. |
| Allow Hidden/Undetected for Sneak End Position | Off | Ending a Sneak hidden or undetected is also enough. |
| Reveal stealthed creatures after other actions | On | Shows the stealth break panel in the chat. |

**Vision**

| Setting | Default | What it does |
| --- | --- | --- |
| Vision for NPCs | On | Turns on token vision for all NPCs. |
| GM Observer View | Off | The same view as **Ctrl+G**. |
| Show GM Observer View Indicator | On | Shows a button while that view is on. |
| Show Wall Highlights in GM Observer View | On | Draws the walls in that view. |
| GM Observer View Darkness Strength | 0.7 | How dark unlit places stay in that view. |
| Camera Vision Aggregation | Off | A streaming account sees what any party member sees. |
| Immersive Vision settings | | See [Immersive vision](#immersive-vision). |
| Slow Door Opening Step (Degrees) | 1 | Degrees for each step of the mouse wheel. |
| Make All Doors Peekable | Off | Ignores each door's own Allow Peeking. |
| Hidden Loot Actors | On | Loot can be hidden and found. |
| Loot Actor Stealth DC | 15 | For loot without its own DC. |
| Hidden Walls | On | Walls can be hidden and found. |
| Wall Stealth DC | 15 | For hidden walls and tiles without their own DC. |
| Hidden Tiles | On | Tiles can be hidden and found. |
| Use Seek Template | Off | Seek uses an area placed on the map. |
| Always Skip Seek Template Dialog | Off | Always uses a 15-foot burst. |
| Seek Template Max Placement Distance | 0 | How far the area can be placed. 0 means no limit. |
| Limit Combat Seek Range | Off | Uses **Combat Seek Range**, 30 feet by default. |
| Limit Exploration Seek Range | Off | Uses **Exploration Seek Range**, 30 feet by default. |

**Cover**

| Setting | Default | What it does |
| --- | --- | --- |
| Enable Auto-Cover | On | Calculates cover on rolls. |
| Compute Cover at Combat Start | Off | Calculates cover between enemies when combat starts. |
| Restrict Auto-Cover Visualization to Combat | On | The **Y** key works only in combat. |
| GM Token Auto-Cover Visualization | Off | The GM's cover drawing stops at what the token sees. |
| Token Ray Intersection Mode | 10% | See [Automatic cover](#automatic-cover). |
| Ignore Dead Tokens | On | They give no cover. |
| Ignore Prone Tokens | Off | They give no cover. |
| Ignore Undetected, Ally, Smaller, Same Size or Larger Tokens | Off | Each one leaves out that kind of creature. |
| Wall Standard Threshold | 50 | Percent of the target a wall must block for standard cover. |
| Walls Allow Greater Cover | On | Walls can give greater cover. |
| Wall Greater Threshold | 70 | Percent for greater cover. |

**A.V.S. Settings**

| Setting | Default | What it does |
| --- | --- | --- |
| Enable Auto-Visibility System | Off | Calculates visibility. |
| Suppress GM Vision warning | Off | Hides the warning about GM Vision, only for you. |
| AVS Changes Indicator Size | Medium | Size of the button that lists changes to check. |
| Auto-Visibility Debug Mode | Off | Writes details to the browser console. |
| AVS Only Active in Combat | Off | Runs only in encounters and resets when they end. |
| Encounter Stealth Initiative Visibility | Off | Hides who rolled Stealth for initiative, and sends an enemy's roll to the GM only. |
| Disable Line of Sight Raycasting | Off | Uses only distance and senses for tokens that are not selected. Walls no longer count for them. |
| Validate AVS Overrides on Turn Change | On | Checks overrides at the start of each turn. |
| Skip Timed Override Validation | On | Leaves out overrides that have a timer. |

**Advanced**

| Setting | Default | What it does |
| --- | --- | --- |
| Keybinding Opens Manager in Target Mode | Off | **Ctrl+Shift+V** opens in Target mode. |

## Shortcuts and tools

Change shortcuts in Foundry's **Configure Controls**.

| Shortcut | Default | What it does | Who |
| --- | --- | --- | --- |
| Open Sightlines Manager | Ctrl+Shift+V | Opens the Token Manager | GM |
| Toggle Observer Mode for Hover Tooltips | O (hold) | Shows how the token sees the others | Everyone |
| Show Auto-Cover Overlay | G (hold) | Shows cover badges | Everyone |
| Hold for Cover Visualization | Y (hold) | Draws cover on the map | Everyone |
| Toggle GM Observer View | Ctrl+G | Shows everything to the GM | GM |
| Open Sightlines Quick Panel | None | Opens the Quick Panel | GM |
| Hold to Override Cover on Quick Rolls | None | Asks for the cover when you roll without the dialog | Everyone |
| Toggle Peek (Corner) | None | Peeks around a corner | Everyone |
| Door Peek | None | Peeks through a door | Everyone |
| Show Wall Cover Labels | None | Shows the cover of each wall in the Wall Controls | GM |
| Open Wall Manager | None | Opens the Wall Manager | GM |
| Open Hazard/Loot Manager | None | Opens the Hazard/Loot Manager | GM |
| Show Visibility Factors | None | Shows the reason for each state | GM |

**Tools for the GM**

| Where | Tools |
| --- | --- |
| Token Controls | Block player peeking, Quick Edit, Hazard/Loot Manager, Hidden Scene Visibility, cycle token cover, purge data |
| Wall Controls | Wall Manager, Simplify Walls, cycle wall cover, hide the selected walls, roll Search |
| Lighting Controls | GM Observer View, Simplify Lights, darkness mode |

The **SF2e Sightlines Macros** compendium has two macros: one opens the Token Manager for the selected token, and one clears the scene's data.

## Troubleshooting

**Every token stays observed.**
Turn on **Enable Auto-Visibility System**. If it is on, check that the scene has token vision, that **Disable AVS for this Scene** is off, and that **AVS Only Active in Combat** is not waiting for an encounter.

**I see a warning about GM Vision.**
Automatic visibility can't work while the system's GM Vision is on. Turn GM Vision off, and use the GM Observer View (**Ctrl+G**) instead.

**A creature has cover and I don't know why.**
Hold **Y** over it to see the cover on the map. A creature or a wall between the two may be giving it. To take one of them out, set its cover to **No Cover** in its configuration.

**A state doesn't change when the token moves.**
It probably has an override. Open the Token Manager and look for **Overridden by you**. Choose **AVS** in that row to give it back to the calculation.

**There is no panel under a Hide or Seek roll.**
The result panels are for the GM. A player only sees **Start Sneak** and, with **Use Seek Template** on, the button to place the area.

**The peek key does nothing.**
Peeking has no key until you choose one in **Configure Controls**. Select exactly one token. For a door, stand next to it and point at the door control. If the GM blocked peeking, a message says so.

**A player can't move a door with Shift and the wheel.**
A GM must be connected, the game must not be paused, and the player needs a selected token within reach. Locked doors don't move.

**A message says that visibility states may be stale.**
The calculation runs in the browser of one GM, and that browser stopped answering. That GM should reload the page.

**The smoke is gone but creatures are still concealed.**
Delete the area from the map. The system leaves it there when the effect ends.

**Sightlines' tools are missing from the Token Controls.**
Turn on **Sightlines Scene Controls** in the General tab of the settings window.

**My settings from PF2e Visioner are gone.**
SF2e Sightlines is a separate module. It does not read what PF2e Visioner stored.
