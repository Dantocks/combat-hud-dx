# Combat HUD dX v1.0.10

The combat bar of the **dX fork of Pneuma's Combat Tools** as a module of its own – running next to the **original [Pneuma's Combat Tools](https://github.com/GMPneuma/PneumaCombatTools)**, plus a small **Readouts** panel at its Biomonitor.

> **Based on Pneuma's Combat Tools by GMPneuma.** This module contains code taken from Pneuma's Combat Tools and changed for the dX fork. All credit for the original combat bar goes to GMPneuma.
> Created with Claude.ai.

**Requires:** Foundry VTT v12 · Cyberpunk RED Core · **Pneuma's Combat Tools** (active)

## Features

- **Combat bar** (dX fork): 9:16 portraits centered at the top or bottom, freely movable (button back to the centre), prepared encounters (tokens toggled into combat) with Begin / End Combat, initiative badges, Roll All / Roll NPCs, manual initiative, End Turn, movement modes, shared GM layout for everyone
- **Black ICE & Demons** show their **REZ** instead of HP in the portrait strip
- **Readouts** in one line right below the Biomonitor of Combat Tools (and its name / messages): **Armor** (Head · Body · Shield after ablation) and **Luck**, with an **Effects dropdown** for the GM in between: every active effect and critical injury of the character – click it to open its sheet, remove it (restorable), one by one or all at once, several in a row without the dropdown closing – the GM sets for everyone what is shown and how (**bar, number, or both**)
- Combat Tools' full-screen HUD animations (new effects like On Fire, HUD messages) follow the GM: switched off in the GM's own settings, they are off for every player – world setting, can be turned off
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
It is based on Pneuma's Combat Tools by GMPneuma (https://github.com/GMPneuma/PneumaCombatTools).
