# SF2e Sightlines

A soldier behind a crate, an operative crossing a dark hangar, a smoke grenade between the two groups: who can see whom, and how much cover each target has, changes on every move.

SF2e Sightlines keeps track of it for each pair of tokens in a Starfinder 2e game. It works out cover when a Strike or an area save is rolled, works out who sees whom from light, walls and senses, and turns Seek, Hide and Sneak rolls into results the GM applies with one click. The GM can change any of it by hand.

![A token with badges on the creatures around it that show who sees it and how](docs/badges.webp)

[![Buy Me a Coffee](https://img.shields.io/badge/Buy_Me_a_Coffee-Donate-FFDD00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=black)](https://buymeacoffee.com/mestredigital) [![More Modules](https://img.shields.io/badge/Foundry%20VTT-More%20Modules-red?style=for-the-badge&logo=gamepad)](https://mestredigital.online/pages/projetos-en)

**[Read the user guide](docs/WIKI.md)**

## What it does

- A Strike or a Reflex save against an area gets lesser, standard or greater cover from the creatures and walls in the way. This is on from the start.
- Sight, special senses, light, darkness, walls and clouds of smoke decide if each creature is observed, concealed, hidden or undetected to each of the others. This is off until you turn it on.
- Seek, Hide, Sneak, Create a Diversion, Point Out and Take Cover get a panel under their roll in the chat, with the result for each creature. The GM applies or reverts it.
- The Token Manager and the Quick Panel set any state between any two tokens by hand, for good or for a few rounds.
- Loot, hazards, walls and tiles can stay hidden until a character finds them.
- Players can peek through a door or around a corner, and open a door a few degrees at a time, with sounds of your choice.
- Regions of the map can conceal, give cover, block senses or let daylight in.
- Optional effects change how dark places look to different kinds of eyes. They never change the rules.

![The Token Manager, with the visibility of each creature on the scene from the point of view of one token](docs/token-manager.webp)

Every state is shown by an icon and a name, so nobody has to tell colors apart.

The module sets the states and leaves flat checks to you. Some abilities also need to be set by hand. The guide [lists them](docs/WIKI.md#what-you-still-do-by-hand).

## Installation

In Foundry's setup screen, open **Add-on Modules**, click **Install Module** and paste this manifest link. Then enable the module in your world under **Manage Modules**.

```
https://github.com/brunocalado/sf2e-sightlines/releases/latest/download/module.json
```

It needs Foundry VTT v14 (build 14.371 or later) and the Starfinder 2e system 1.7.2 or later. It also requires the SF2e Toolkit module, which holds the look shared by the SF2e modules.

Do not run it with PF2e Visioner in the same world. Both would answer every roll. Perceptive is not supported next to it either.

## Quick start

1. Enable the module, and automatic cover already works.
2. To have visibility worked out for you too, open **Configure Settings**, go to **SF2e Sightlines**, click **SF2e Sightlines Settings** and turn on **Enable Auto-Visibility System** in the **A.V.S. Settings** tab.
3. Select a token and press **Ctrl+Shift+V** to open the Token Manager, where you see and change the visibility and cover between that token and every other one.
4. Hover over a token to see how the others see it. Hold **O** to see it from the other side, **G** for its cover badges, and **Y** to draw the cover around it on the map during combat.

The other shortcuts, such as the Quick Panel, peeking and the Wall Manager, have no key until you choose one in **Configure Controls**.

The [user guide](docs/WIKI.md) explains each part, every setting, and what to do when something goes wrong.

## Coming from PF2e Visioner

SF2e Sightlines is a separate module with its own id. It does not read the visibility, cover or settings that PF2e Visioner stored.

SF2e Visioner 0.0.1 is this module under its old name. Nothing it stored is read. Disable and uninstall it before you use SF2e Sightlines.

## For developers

- [Rule elements](RULE_ELEMENTS.md): the `SF2eSightlinesEffect` key, for effects that change visibility, cover or senses.
- [Source tags](docs/visibility-source-tags.md): how a creature ignores one kind of concealment, such as smoke, and none of the others.
- [Concealing aura](docs/examples/concealing-aura/README.md): two effects ready to import.
- [API](docs/api-definition.md): what other modules can call.
- [Changelog](CHANGELOG.md).

## License

The code is under the GNU General Public License version 3. See [LICENSE](LICENSE). The ORC License and Paizo's Community Use Policy below cover only the Paizo material the module uses: the rules it automates and the names it mentions. They do not apply to the code.

SF2e Sightlines is a modified version of [PF2e Visioner](https://github.com/roi007leaf/pf2e-visioner) by RoiLeaf, also under the GPL version 3. It was forked on 2026-12-22 from version 8.18.1 and changed since then for Starfinder 2e. The [changelog](CHANGELOG.md) lists the changes. Thanks to RoiLeaf and to the contributors and testers of the original.

The module ships no art, fonts or sounds of its own. [docs/ASSETS.md](docs/ASSETS.md) says where the ones it uses come from.

ORC Notice: This product is licensed under the ORC License located at the Library of Congress at TX 9-307-067 and available online at various locations including [paizo.com/orclicense](https://paizo.com/orclicense), [azoralaw.com/orclicense](https://azoralaw.com/orclicense), and others. All warranties are disclaimed as set forth therein.

This product is based on the following game products:

*Starfinder Player Core* © 2025 Paizo Inc. Authors: Jessica Catalan, Thurston Hillman, Jenny Jarzabski, Mike Kimmel, and Dustin Knight.

*Starfinder GM Core* © 2025 Paizo Inc. Authors: Jessica Catalan, Thurston Hillman, Jenny Jarzabski, Mike Kimmel, and Dustin Knight.

*Starfinder Tech Core* © 2026 Paizo Inc. Authors: James Abendroth, Alexander Augunas, Kate Baker, James Beck, Vishesh Bhartiya, Harry Bigle, Joseph Blomquist, Tineke Bolleman, Jessica Catalan, Brite Cheney, John Curtin, Alison Cybe, Kim Frandsen, Sasha Laranoa Harving, Dustin Knight, Derry Luttrell, Mahpiya, Randal Meyer, Solomon St. John, Tony Saunders, Abbey Schnell, Sam W Tennyson, Aras Yazgan.

*Starfinder Galactic Ancestries* © 2026 Paizo Inc. Authors: Kate Baker, Rigby Bendele, Brent Bowser, Michael Bramnik, Jessica Catalan, John Compton, John Curtin, Anthony Dollinger, Ivis K. Flanagan, John Godek III, Thurston Hillman, Jenny Jarzabski, Mike Kimmel, Dustin Knight, Derry Luttrell, Jessica Redekop, Tony Saunders, Abbey Schnell, Sam W Tennyson, and Linda Zayas-Palmer.

*Starfinder Guilt of the Grave World Adventure Path* © 2025 Paizo Inc., Author: Michael Bramnik.

*Invasion's Edge Player's Guide* © 2025, Paizo Inc., Authors: Jessica Catalan and Alex Speidel.

SF2e Sightlines uses trademarks and/or copyrights owned by Paizo Inc., used under Paizo's Community Use Policy ([paizo.com/licenses/communityuse](https://paizo.com/licenses/communityuse)). We are expressly prohibited from charging you to use or access this content. SF2e Sightlines is not published, endorsed, or specifically approved by Paizo. For more information about Paizo Inc. and Paizo products, visit [paizo.com](https://paizo.com).

## 🧰 My Starfinder 2e Modules

| Module | Description |
| :--- | :--- |
| 🧑‍🚀 [**Character Builder**](https://github.com/brunocalado/sf2e-builder) | Creates a character in one window, from ancestry to equipment, and plans levels 2 to 20. |
| ⚔️ [**Combater**](https://github.com/brunocalado/sf2e-combater) | Counts actions and reactions, suggests full turns, and records what the party knows about each enemy. |
| ☢️ [**Hazarder**](https://github.com/brunocalado/sf2e-hazarder) | Runs hazards: their turns, their actions, and the checks that disable them. |
| 📜 [**Quick Rules**](https://github.com/brunocalado/sf2e-quickrules) | One search for every rule, condition, action, trait, spell and item. |
| 🚀 [**Starship Battle**](https://github.com/brunocalado/sf2e-sbattle) | Tactical starship combat, with the crew at their stations and a sensor map. |
| 🎲 [**Stellar Rolls**](https://github.com/brunocalado/sf2e-stellar-rolls) | The GM asks for a check, and everyone watches the dice land on a 3D table made from the map. |
| 🛒 [**Store**](https://github.com/brunocalado/sf2e-store) | A shop window where players search, buy and sell the official equipment. |
| 🐾 [**Summons**](https://github.com/brunocalado/sf2e-summons) | Puts summoned creatures on the map and removes them when the spell ends. |
| 🎨 [**Toolkit**](https://github.com/brunocalado/sf2e-toolkit) | The look shared by these modules. It does nothing alone; the others require it. |
| 👁️ [**Sightlines**](https://github.com/brunocalado/sf2e-sightlines) | Tracks who can see whom, and how much cover each target has. |
