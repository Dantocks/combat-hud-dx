# Combat HUD dX v2.7.2

An **unofficial add-on** for **[Pneuma's Combat Tools](https://github.com/GMPneuma/PneumaCombatTools)** (required): a combat bar and a Readouts line at the Biomonitor of Combat Tools.

> Uses code from Pneuma's Combat Tools by GMPneuma. Not made or endorsed by GMPneuma – all credit for Combat Tools goes to him.
> Created with Claude.ai.

**Requires:** Foundry VTT v13 · Cyberpunk RED Core · **Pneuma's Combat Tools** 2.0 or newer (active)  
**Optional:** Pneuma's Visual Tools 2.0 (the combat bar sits above its bottom dock)

> **Foundry VTT v12:** use [v1.0.39](https://github.com/Dantocks/combat-hud-dx/releases/tag/v1.0.39), the last version for v12.

## How the combat bar works

The combat bar stays **inactive until you toggle tokens into combat** on the map (Token HUD → Toggle Combat State). As soon as there are combatants, the bar appears with their portraits; **Begin Combat** starts the encounter, **End Combat** ends it. Tokens on other scenes count too: an active encounter that belongs to no scene (e.g. only tokens of a NET scene) is shown on every scene without an active encounter of its own.

## Features

- **Combat bar**: 9:16 portraits above the macro bar, icons above or below the portraits ("Icon Bar position"), **movable by dragging any free spot**, **resizable at its corners by every user for himself** (portraits 64–256 px), **save position & size** and jump back to them with one click, initiative badges, Roll All / Roll NPCs, manual initiative, End Turn, movement modes, one shared layout set by the GM
- **Right-click a portrait** (GM): besides Foundry's own controls and "Enter initiative", **Remove combatant** takes it out of the combat (like switching "Toggle Combat State" off); **Toggle visibility** also hides / shows the token on the map (option in "Configure Combat Bar", on by default)
- **Combat bar designs** (GM, in "Configure Combat Bar"): **Default**, **Biomonitor** (the look of Combat Tools' Biomonitor) or **Custom** – own colours for the background, the portrait frames, the active combatant and the end of round line, plus the width of the active frame and of the line
- **Red damage tint** (option): portraits fill with colour from the bottom up as HP / REZ go down (colour for characters and for Black ICE / Demons in the settings: Red, Green, Blue, Purple, Turquoise, Orange, Pink or an own colour code) – the GM sees it for everybody, players for their own characters
- **Movement colours on the token ruler** (option per user, on by default): dragging a token, Foundry's own ruler turns green (walk), orange (run) and red (beyond that), based on the character's MOVE; movement Combat Tools has already counted this turn is included. Only colours – it never blocks a movement. Shown to the GM and to players who may see the character
- **Black ICE & Demons** show their **REZ** instead of HP in the portrait strip
- **Readouts** in one line right below the Biomonitor of Combat Tools: **Armor** (Head · Body · Shield after ablation) and **Luck** – the GM sets for everyone what is shown and how (**bar, number, or both**)
- **Biomonitor movable and scalable**: drag Combat Tools' Biomonitor at any free spot, resize it at its corners (50–120 %, everything scales), per user – **save position & size** and jump back to them with one click, double-click a corner to put it back
- **Centre on the macro bar**: a button on the combat bar and on the Biomonitor centres each of them horizontally on Foundry's macro bar, per user – it stays centred (new combatants, resizing, window size) until you drag it
- **Biomonitor only with a selected token** (option, on by default): Combat Tools' Biomonitor and the Readouts disappear while no token is selected
- **Effects dropdown** (GM) in the Readouts: every active effect and critical injury of the character – click to open its sheet, remove one or all at once (restorable), the dropdown stays open while you work
- Combat Tools' full-screen HUD animations (new effects like On Fire, HUD messages) follow the GM: switched off in the GM's own settings, they are off for every player (world setting, can be turned off)
- Works together with Combat Tools: its movement rules, End Turn handling, Players list and Biomonitor keep working unchanged
- Takes over your combat bar settings from Combat Tools on the first start and switches Combat Tools' own combat bar off on every client (world setting, can be turned off)
- **Close windows for the players** (GM): the counterpart to Foundry's "Show Players" – **Close for players** in the header menu (⋮) of an image or journal window closes just this one for every connected player, **Close all for players** in the Journal sidebar closes all their images and journals. Character sheets, dialogs and journal pages being edited stay open. Players need this version loaded
- **Weather Effect** (GM, Token HUD): put one of the Night City Weather items on **all selected tokens**, switch to another or remove it again. Uses the items in your world folder "Weather Effects", else the compendium of the Cyberpunk RED DLC module (optional; without it the button is not shown)
- **Keep chat popups until dismissed** (set by the GM for everyone, off by default): new chat messages stay on screen while the chat sidebar is closed until you close them or open the chat. Overrules the notification duration of Pneuma's Visual Tools – how long and how many popups are shown otherwise is set there
- **Readable speech bubbles**: the speech bubbles above the tokens have dark text again in Foundry's dark colour scheme
- **Status icons per column on tokens** (set by the GM for everyone): 5 (Foundry's own size), 4, 3 or 2 status effect icons below each other on a normal token – the fewer, the larger
- **Sidebar opening** (setting per user): **New** (default) – chat, directories and the other tabs open to the left of Foundry's tab column, which stays at the right edge of the screen – or **Foundry** (the tab column moves to the left, as before)
- **Search** (magnifier in the sidebar, for everybody): full text search while you type in **journals, actors, items, scenes (GM), roll tables, cards, macros and playlists / songs** – a colour per category, every result card framed in the colour of its category; the switch **All** searches everywhere (on at first), click categories to search only in them (none chosen: all again; switching All off brings back your last choice); "Only in journal" plus a dropdown of all journals limits the journals to one and picks just the category Journals (click others to add them again) – the dropdown keeps the journal you picked last (per user). A click opens the hit (sheet, item, journal page …) – in a journal it jumps to the match and marks it, a song is played (if you may control its playlist) and shown in the Playlists tab with its folders opened. **Drag a hit** like an entry of the sidebar: items onto a character sheet or onto a token on the map (the item goes to its character), actors onto the map as tokens, journals as map notes, macros onto the macro bar. Everybody finds only what they may open
- **Window buttons** (per user, "Configure window buttons" in the module settings): choose for every function of a window (Configure Sheet, Show Players, Close for players, Copy UUID, PopOut …) whether it is a button in the **title bar** or an entry in the **⋮ menu**. Applies to all windows of the new V13 kind; Close always stays in the title bar. Functions of other modules can be removed from the list again (bin)
- **Scene navigation by folder** (GM, option): a small folder button next to Foundry's scene list, to the right of its toggle – "All scenes" (Show in Navigation) and / or one or more folders of the Scenes tab (ticked in a list that stays open); the navigation then shows only their scenes (sub-folders too); active and viewed scenes stay in Foundry's upper list
- **Scene card lock** (GM): a lock next to the folder button – open, drag the cards of the lower scene list up and down to any place (also scenes from the folders that are not in the navigation); closed, nothing moves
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
