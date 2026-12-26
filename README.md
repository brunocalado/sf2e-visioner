# SF2e Visioner

A soldier behind a crate, an operative crossing a dark hangar, a smoke grenade between the two groups: who can see whom, and how much cover each target has, changes on every move.

SF2e Visioner keeps track of it for each pair of tokens in a Starfinder 2e game. It works out cover when a Strike or an area save is rolled, works out who sees whom from light, walls and senses, and turns Seek, Hide and Sneak rolls into results the GM applies with one click. The GM can change any of it by hand.

[![Buy Me a Coffee](https://img.shields.io/badge/Buy_Me_a_Coffee-Donate-FFDD00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=black)](https://buymeacoffee.com/mestredigital) [![More Modules](https://img.shields.io/badge/Foundry%20VTT-More%20Modules-red?style=for-the-badge&logo=gamepad)](https://mestredigital.online/pages/projetos-en)

**[Read the user guide](docs/WIKI.md)**

## What it does

- **Automatic cover.** A Strike or a Reflex save against an area gets lesser, standard or greater cover from the creatures and walls in the way. It is on from the start.
- **Automatic visibility.** Sight, special senses, light, darkness, walls and clouds of smoke decide if each creature is observed, concealed, hidden or undetected to each of the others. It is off until you turn it on.
- **Stealth and Perception.** Seek, Hide, Sneak, Create a Diversion, Point Out and Take Cover get a panel under their roll in the chat, with the result for each creature. The GM applies or reverts it.
- **Changes by hand.** The Token Manager and the Quick Panel set any state between any two tokens, for good or for a few rounds.
- **Hidden things.** Loot, hazards, walls and tiles can stay hidden until a character finds them.
- **Doors and corners.** Players can peek through a door or around a corner, and open a door a few degrees at a time, with sounds of your choice.
- **Regions.** Areas that conceal, give cover, block senses or let daylight in.
- **Immersive vision.** Optional effects for dark places and different kinds of eyes. They never change the rules.

Every state is shown by an icon and a name, not only by a color.

The module sets the states and leaves flat checks to you. Some abilities also need to be set by hand. The guide [lists them](docs/WIKI.md#what-you-still-do-by-hand).

## Installation

Install it from the Foundry VTT module browser, then enable it in your world under **Manage Modules**.

It needs Foundry VTT v14 (build 14.371 or later) and the Starfinder 2e system 1.7.2 or later. It also requires the SF2e Toolkit module, which holds the look shared by the SF2e modules.

**Do not run it with PF2e Visioner in the same world.** Both would answer every roll. Perceptive is not supported next to it either.

## Quick start

1. Enable the module. Automatic cover already works.
2. To have visibility worked out for you too, open **Game Settings → Configure Settings → SF2e Visioner → SF2e Visioner Settings** and turn on **Enable Auto-Visibility System** in the **A.V.S. Settings** tab.
3. Select a token and press **Ctrl+Shift+V** to open the Token Manager, where you see and change the visibility and cover between that token and every other one.
4. Hover over a token to see how the others see it. Hold **O** to see it from the other side, **G** for its cover badges, and **Y** to draw the cover around it on the map during combat.

The other shortcuts, such as the Quick Panel, peeking and the Wall Manager, have no key until you choose one in **Configure Controls**.

The [user guide](docs/WIKI.md) explains each part, every setting, and what to do when something goes wrong.

## Coming from PF2e Visioner

SF2e Visioner is a separate module with its own id. It does not read the visibility, cover or settings that PF2e Visioner stored.

## For developers

- [Rule elements](RULE_ELEMENTS.md): the `SF2eVisionerEffect` key, for effects that change visibility, cover or senses.
- [Source tags](docs/visibility-source-tags.md): how a creature ignores one kind of concealment, such as smoke, and none of the others.
- [Concealing aura](docs/examples/concealing-aura/README.md): two effects ready to import.
- [API](docs/api-definition.md): what other modules can call.
- [Changelog](CHANGELOG.md).
- Unit tests and lint: `npm test` and `npm run lint`.

### Local automated tests

From a source checkout, run `npm ci` and `npx playwright install chromium`, then
`npm run test:live:full`. First launch a disposable Foundry 14 / Starfinder 2e
world, whose id must start with `claude-`, with Visioner enabled. The runner
prompts for GM and player accounts, offers saved defaults, and restores test
state during cleanup. The full suite also requires a second GM account for
handover testing.

Use `npm run test:live` for smoke tests and `npm run test:live:cleanup` after an
interrupted run. Reports and screenshots are saved under `artifacts/live/`.
See the [test setup and recovery guide](tests/live/README.md)
for prerequisites and commands. Live tests run locally only; they are excluded
from GitHub workflows and release ZIPs.

## License and credits

- GPL-3.0 license. See [LICENSE](LICENSE).
- SF2e Visioner is a modified fork of [PF2e Visioner](https://github.com/roi007leaf/pf2e-visioner) by roileaf (GPL-3.0), forked on 2026-12-22 from version 8.18.1.
- Starfinder 2e system: community-maintained; see their repository for credits.
- The bundled fonts (Space Grotesk, Inter and JetBrains Mono) are under the SIL Open Font License 1.1; the licenses are in [fonts/](fonts/).
- Special thanks to contributors and testers.
