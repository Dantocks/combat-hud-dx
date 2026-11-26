# Combat HUD dX v1.0.12

An **unofficial add-on** for **[Pneuma's Combat Tools](https://github.com/GMPneuma/PneumaCombatTools)** (required): a combat bar and a Readouts line at the Biomonitor of Combat Tools.

> Uses code from Pneuma's Combat Tools by GMPneuma. Not made or endorsed by GMPneuma – all credit for Combat Tools goes to him.
> Created with Claude.ai.

**Requires:** Foundry VTT v12 · Cyberpunk RED Core · **Pneuma's Combat Tools** (active)

## How the combat bar works

The combat bar stays **inactive until you toggle tokens into combat** on the map (Token HUD → Toggle Combat State). As soon as there are combatants, the bar appears with their portraits; **Begin Combat** starts the encounter, **End Combat** ends it.

## Features

- **Combat bar**: 9:16 portraits at the top or bottom of the screen, freely movable (button back to the centre), initiative badges, Roll All / Roll NPCs, manual initiative, End Turn, movement modes, one shared layout set by the GM
- **Black ICE & Demons** show their **REZ** instead of HP in the portrait strip
- **Readouts** in one line right below the Biomonitor of Combat Tools: **Armor** (Head · Body · Shield after ablation) and **Luck** – the GM sets for everyone what is shown and how (**bar, number, or both**)
- **Effects dropdown** (GM) in the Readouts: every active effect and critical injury of the character – click to open its sheet, remove one or all at once (restorable), the dropdown stays open while you work
- Combat Tools' full-screen HUD animations (new effects like On Fire, HUD messages) follow the GM: switched off in the GM's own settings, they are off for every player (world setting, can be turned off)
- Works together with Combat Tools: its movement rules, End Turn handling, Players list and Biomonitor keep working unchanged
- Takes over your combat bar settings from Combat Tools on the first start and switches Combat Tools' own combat bar off on every client (world setting, can be turned off)
- NET Architecture (≥ v1.5.6): "Toggle Combat State" in the NET window opens this combat bar

## Installation

Foundry → Add-on Modules → Install Module → Manifest URL:

```
https://github.com/Dantocks/combat-hud-dx/releases/latest/download/module.json
```

Then activate **Pneuma's Combat Tools** and **Combat HUD dX** in your world.

## Legal

Combat HUD dX is unofficial content provided under the Homebrew Content Policy of R. Talsorian Games and is not approved or endorsed by RTG. This content references materials that are the property of R. Talsorian Games and its licensees.
It uses code from Pneuma's Combat Tools by GMPneuma (https://github.com/GMPneuma/PneumaCombatTools).
