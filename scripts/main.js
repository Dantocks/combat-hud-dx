// Combat HUD dX v2.7.2
// An unofficial add-on for Pneuma's Combat Tools: a reworked combat bar, running next to the original
// Pneuma's Combat Tools (required). Combat Tools keeps the movement rules, End Turn handling, the Players list and
// its Biomonitor; this module adds the combat bar and a Readouts line at the Biomonitor (Armor, Luck).
// Based on Pneuma's Combat Tools by GMPneuma – unofficial content under the R. Talsorian Games Homebrew Content Policy.
//
// Changelog
//  v2.7.2: speech bubbles above the tokens are readable in the dark colour scheme (dark text on Foundry's cream-coloured bubble).
//  v2.7.1: setting "Search: default journal" removed – the search remembers the journal picked last (per user), at first it is the first one in the list.
//  v2.7.0: settings "Chat popup duration" and "Number of chat popups" removed – Pneuma's Visual Tools has both now. "Keep chat popups until dismissed" stays and overrules the duration set there (its maximum number still counts).
//  v2.6.3: search: ticking "Only in journal" picks just the category Journals – click others to add them again, unticking brings the choice from before back. Picking every category one by one switches "All" on.
//  v2.6.2: weather button in the Token HUD coloured like Foundry's "Toggle Combat State" next to it (white, dimmed until hovered or active) instead of Combat Tools' icon colour.
//  v2.6.1: search: "Only in journal" with a dropdown of all journals – it shows the journal you picked last (per user); picking one ticks the box. The GM's setting only gives the first preselection.
//  v2.6.0: setting "Sidebar opening" (per user): New (default) – chat, directories etc. open to the left of the tab column, which stays at the right edge – or Foundry (the tab column moves). Search: a click on a song plays it (if you may control the playlist) and opens its folders, a playlist opens its folders too.
//  v2.5.1: search: a colour per category (buttons, icons, frame of each result card), switch "All" (on: every category, off: back to the last own choice); "Only in journal" no longer ticked at first. Weather button in the Token HUD white like Combat Tools' icons (it took the theme colour of Foundry's column).
//  v2.5.0: search (magnifier in the sidebar): full text search in journals, actors, items, scenes (GM), roll tables, cards, macros and playlists / songs – categories to switch on and off, "Only in journal" (setting "Search: journal"), a click opens the hit and marks the match in the journal; hits can be dragged like sidebar entries, items also onto a token on the map.
//  v2.4.0: setting "Status icons per column on tokens" (GM, for everyone): 5 (Foundry's size), 4, 3 or 2 – the fewer, the larger.
//          "Icon Bar position" only moves the icons above or below the portraits, the combat bar stays where it is. It no
//          longer docks at the top of the screen (drag it there instead) and a freely placed bar stays free.
//          Fix: the Readouts switch to the hovered token together with the Biomonitor (players: only for their own characters).
//  v2.3.3: Readouts: Luck comes right after Armor, the effects button (GM) sits at the right end.
//  v2.3.2: setting "Icon Bar position": the names Top and Bottom were swapped – they now say where the icons sit (above or
//          below the portraits). Nothing moves, only the names changed.
//  v2.3.1: Fix: the Biomonitor no longer shows up for a moment while the world or another scene loads ("Biomonitor only
//          with a selected token").
//  v2.3.0: chat popups while the chat sidebar is closed (GM, for everyone): how long they stay, how many (1–4), or until dismissed.
//          Window buttons: functions of other modules can be removed from the list (bin); the second "Close for Players"
//          of older map and NET windows is gone – the one entry covers them too.
//          Fix: the combat bar also shows an active encounter whose tokens are all on other scenes (e.g. only NET tokens).
//  v2.2.0: "Configure window buttons" (module settings, per user): every function of a window header as a button in the
//          title bar or as an entry in the ⋮ menu. "Weather Effect" in the Token HUD (GM): the Night City Weather items
//          of the Cyberpunk RED DLC on all selected tokens, one weather at a time.
//  v2.1.0: close windows for the players (GM): "Close for players" in the header menu of images and journals, "Close all
//          for players" in the Journal sidebar; character sheets, dialogs and pages being edited stay open.
//  v2.0.3: new icon for "Centre horizontally on the macro bar" (arrows between two lines); scene navigation:
//          the folder button and the lock are in one row with Foundry's arrow.
//  v2.0.2: combat bar and Biomonitor: button "Centre horizontally on the macro bar" (stays centred until it is dragged);
//          choosing "Icon Bar position" docks a freely placed combat bar again.
//  v2.0.1: setting "Combat bar position" is now called "Icon Bar position".
//  v2.0.0: for Foundry V13 and Pneuma's Combat Tools 2.0 (Foundry V12: v1.0.39); new option "Movement colours on the token
//          ruler" – walk green, run orange, beyond red; scene navigation by folder and lock in V13's new scene list.
//  v1.0.39: right-click menu of a portrait (GM): "Remove combatant" takes it out of the combat; option "Visibility toggle
//          hides the token too" (on) – "Toggle visibility" also hides / shows the token on the map.
//  v1.0.38: combat bar designs (GM, Configure Combat Bar): Default, Biomonitor (the look of Combat Tools' Biomonitor) or
//          Custom (own colours for background, portrait frames, active combatant and end of round line); the end of
//          round line has square ends.
//  v1.0.37: fix – scene navigation: the chosen folders are shown right after starting Foundry (not only after a click).
//  v1.0.36: scene navigation – "All scenes" (Show in Navigation) can be ticked together with folders.
//  v1.0.35: scene navigation – lock (GM) below the folder button: open, the scene cards can be dragged smoothly to any place; closed, nothing moves.
//  v1.0.34: fix – scene navigation by folder: clicking a scene no longer swaps it with its neighbour.
//  v1.0.33: scene navigation by folder – the scenes keep Foundry's navigation order (scenes not in the navigation after them).
//  v1.0.32: scene navigation – the folder drop-down is a small button below the navigation toggle (takes no width from the scenes).
//  v1.0.31: GM – scene navigation: drop-down "All scenes" / folders of the Scenes tab (several at once) – shows only their scenes.
//  v1.0.30: Token HUD – buttons other modules put into Combat Tools' column a second time (e.g. Toggle Combat State) are removed there.
//  v1.0.29: defeated combatants: no damage tint – only the grey portrait.
//  v1.0.28: Biomonitor at the bottom of the screen: the actor's name and the messages sit above it (no room below).
//  v1.0.27: fix – own damage tint colours work (any colour code, also black); colour picker next to the field.
//  v1.0.26: damage tint colour as a choice – Red, Green, Blue, Purple, Turquoise, Orange (default), Pink (Black ICE / Demons:
//          Purple) or an own colour code.
//  v1.0.25: damage tint colours in the settings – one for characters, one for Black ICE / Demons.
//  v1.0.24: the Biomonitor can no longer be dragged or resized off the screen.
//  v1.0.23: combat bar portraits turn red from the bottom up as HP (REZ) go down – option "Red damage tint on portraits".
//  v1.0.22: Biomonitor: bigger corner hitbox; save / load buttons right-aligned in the Vitals column.
//  v1.0.21: Biomonitor: corners and save / load buttons only while the mouse is over it.
//  v1.0.20: Biomonitor: "Save position & size" and "Back to the saved position & size" buttons (top left), like the combat bar.
//  v1.0.19: Biomonitor of Combat Tools movable (drag any free spot) and scalable at its corners (50–120 %, name /
//          messages and Readouts scale along), per user; double-click a corner: back to its corner and 100 %.
//  v1.0.18: fix – the Biomonitor is in the right spot at once when a token is selected (hidden invisibly instead of removed
//          from the layout, so Combat Tools keeps placing it; the Readouts keep their place too).
//  v1.0.17: option "Biomonitor only with a selected token" (on): Combat Tools' Biomonitor (and the Readouts) are hidden
//          while no token is selected.
//  v1.0.16: portrait size per user – players resize the combat bar at its corners too (not part of the GM's shared layout).
//  v1.0.15: drag button removed – the combat bar moves from any free spot.
//  v1.0.14: "Back to the centre" replaced by "Save position & size" and "Back to the saved position & size".
//  v1.0.13: combat bar resizable at its corners – portraits 64–256 px (9:16); the setting is a slider now.
//  v1.0.12: README / description reworded.
//  v1.0.11: texts – an unofficial add-on for Pneuma's Combat Tools.
//  v1.0.10: Effects dropdown: click an entry to open the critical injury / effect sheet.
//  v1.0.9: Effects dropdown: hiding removed again – only remove / restore.
//  v1.0.8: hidden effects are really not drawn on the token any more (for everyone); HUD animations: the GM's own
//          setting applies to every player.
//  v1.0.7: Effects dropdown: "All" row on top (hide / remove everything at once), "Restore all"; GM only.
//  v1.0.6: Readouts: the two buttons become an Effects dropdown – every active effect and critical injury, each one
//          hidden on the token or removed (restorable); stays open while several are changed.
//  v1.0.5: Readouts: buttons between Armor and Luck – hide the status effect icons on the token (GM / owner, for
//          everyone) and remove all status effects (GM, with confirmation).
//  v1.0.4: Combat Tools' full-screen HUD animations (new effects like On Fire, HUD messages) switched off for everyone
//          (world setting, on by default).
//  v1.0.3: Readouts back to Armor and Luck only, in one line (status effects, injuries, wound state removed).
//  v1.0.2: Readouts: status effects of the token – GM buttons to hide one for everyone or remove it from the token.
//  v1.0.1: Readouts panel below the Biomonitor's name and messages (never covers them); Move removed; critical
//          injuries with their penalties.
//  v1.0.0: first release – combat bar of dX fork gmedit.111 (9:16 portraits, Top/Bottom, free position, prepared
//          encounters, initiative badges and buttons, REZ strip for Black ICE / Demons, shared GM layout), settings
//          taken over from Combat Tools, Combat Tools' own bar switched off per client; Readouts panel.
import { registerCombatBar } from "./combat-bar.js";
import { registerCombatBarSettings } from "./combat-bar-settings.js";
import { registerReadouts } from "./readouts.js";
import { registerBiomonitorLayout } from "./biomonitor.js";
import { registerHudCompat } from "./hud-compat.js";
import { registerSceneNav } from "./scene-nav.js";
import { registerCombatBarDesign } from "./combat-bar-design.js";
import { registerTokenRuler } from "./token-ruler.js";
import { registerCloseForPlayers } from "./close-for-players.js";
import { registerWindowButtons } from "./window-buttons.js";
import { registerWeather } from "./weather.js";
import { registerChatCards } from "./chat-cards.js";
import { registerStatusIcons } from "./status-icons.js";
import { registerSearch } from "./search.js";
import { registerSidebarLeft } from "./sidebar-left.js";
const MODULE = "pneuma-combat-hud-dx";
const PCT = "pneuma-combattools";
const pctActive = () => !!game.modules?.get(PCT)?.active;
Hooks.once("init", () => {
    if (!pctActive()) {
        Hooks.once("ready", () => ui.notifications.error("Combat HUD dX needs Pneuma's Combat Tools – activate it in Manage Modules.", { permanent: true }));
        return;
    }
    registerCombatBar();
    registerCombatBarSettings();
    registerCombatBarDesign();
    game.settings.register(MODULE, "hidePCTBar", {
        name: "Turn off Combat Tools' own combat bar", hint: "On every client, switch off \"Show combat bar\" of Pneuma's Combat Tools, so only this combat bar is shown. Its movement rules keep working.",
        scope: "world", config: true, type: Boolean, default: true, onChange: () => void hidePCTBar(),
    });
    game.settings.register(MODULE, "noHUDAnimations", {
        name: "Players follow the GM's HUD animation setting", hint: "\"Animate HUD messages and effect icons\" of Pneuma's Combat Tools (the full-screen animation of new effects like On Fire and of new HUD messages): whatever the GM sets for himself applies to every player too – switched off by the GM, it is off for everyone.",
        scope: "world", config: true, type: Boolean, default: true, onChange: () => void followGM(),
    });
    // the GM's own choice, published for the players
    game.settings.register(MODULE, "gmHUDAnimations", { scope: "world", config: false, type: Boolean, default: false, onChange: () => void followGM() });
    // v2.0.0: Combat Tools keeps this setting per user (a Setting document) instead of per client
    const animationsChanged = (key) => { if (key === `${PCT}.eyeHUDAnimateMessages`)
        void followGM().catch(error => console.error(MODULE, "HUD animations", error)); };
    Hooks.on("clientSettingChanged", animationsChanged);
    for (const hook of ["createSetting", "updateSetting"])
        Hooks.on(hook, (setting) => animationsChanged(setting?.key));
    game.settings.register(MODULE, "migrated", { scope: "client", config: false, type: Boolean, default: false });
    game.settings.register(MODULE, "migratedWorld", { scope: "world", config: false, type: Boolean, default: false });
    registerReadouts();
    registerBiomonitorLayout();
    registerHudCompat();
    registerSceneNav();
    registerTokenRuler();
    registerCloseForPlayers();
    registerWindowButtons();
    registerWeather();
    registerChatCards();
    registerStatusIcons();
    registerSearch();
    registerSidebarLeft();
    // Combat Tools' Biomonitor only while a token is selected (otherwise it shows the assigned character all the time)
    game.settings.register(MODULE, "biomonitorNeedsToken", {
        name: "Biomonitor only with a selected token", hint: "Hide the Biomonitor of Pneuma's Combat Tools (and the Readouts below it) while no token is selected on the map. Select a token and it is there again.",
        scope: "world", config: true, type: Boolean, default: true, onChange: () => syncBiomonitor(),
    });
    for (const hook of ["controlToken", "canvasReady", "deleteToken"])
        Hooks.on(hook, () => syncBiomonitor());
    // v2.3.1: no token can be selected while a scene loads, but Combat Tools already draws the Biomonitor together with
    // Foundry's interface ("setup" comes before that) – hide it until the scene is there
    Hooks.once("setup", hideWhileLoading);
    Hooks.on("canvasTearDown", hideWhileLoading);
});
const needsToken = () => { try {
    return game.settings.get(MODULE, "biomonitorNeedsToken") !== false;
}
catch {
    return true; // not registered
} };
function showBiomonitor(shown) {
    if (document.body.classList.contains("dx-bio-hidden") === !shown)
        return false;
    document.body.classList.toggle("dx-bio-hidden", !shown);
    Hooks.callAll("dxBiomonitorVisibility", shown);
    return true;
}
function hideWhileLoading() {
    if (needsToken())
        showBiomonitor(false);
}
/** body class "dx-bio-hidden": the CSS hides the Biomonitor, its attachments and the Readouts */
let bioTimer;
function syncBiomonitor() {
    clearTimeout(bioTimer);
    // selecting another token releases the old one first – decide after both changes
    bioTimer = setTimeout(() => {
        // let Combat Tools and the Readouts place everything for the new state right away
        if (showBiomonitor(!needsToken() || !!canvas?.tokens?.controlled?.length))
            window.dispatchEvent(new Event("resize"));
    }, 0);
}
Hooks.once("ready", () => {
    if (!pctActive())
        return;
    // each step on its own: one failing must not keep the others from running
    for (const step of [migrate, hidePCTBar, followGM])
        void step().catch(error => console.error(MODULE, step.name, error));
    syncBiomonitor();
});
/** Combat Tools' own bar off on this client (a client setting – every user has their own) */
async function hidePCTBar() {
    if (!game.settings.get(MODULE, "hidePCTBar") || !game.settings.settings.has(`${PCT}.combatBar`))
        return;
    if (game.settings.get(PCT, "combatBar"))
        await game.settings.set(PCT, "combatBar", false);
}
/** Combat Tools' full-screen effect / message animations off: per client (each user) and the world-wide "force" switch (GM) */
/** Combat Tools' full-screen effect / message animations: the GM's own setting decides for everyone.
 *  GM: publishes his choice (and switches "Force animated HUD messages for players" off with it).
 *  Player: takes the GM's choice over – also when he changes it himself. */
let following = false;
async function followGM() {
    if (following || !game.settings.get(MODULE, "noHUDAnimations") || !game.settings.settings.has(`${PCT}.eyeHUDAnimateMessages`))
        return;
    following = true;
    try {
        if (game.user?.isGM) {
            const mine = !!game.settings.get(PCT, "eyeHUDAnimateMessages");
            if (game.settings.get(MODULE, "gmHUDAnimations") !== mine)
                await game.settings.set(MODULE, "gmHUDAnimations", mine);
            if (!mine && game.settings.settings.has(`${PCT}.forcePlayerHUDAnimations`) && game.settings.get(PCT, "forcePlayerHUDAnimations"))
                await game.settings.set(PCT, "forcePlayerHUDAnimations", false);
        }
        else {
            const gm = !!game.settings.get(MODULE, "gmHUDAnimations");
            if (!!game.settings.get(PCT, "eyeHUDAnimateMessages") !== gm)
                await game.settings.set(PCT, "eyeHUDAnimateMessages", gm);
        }
    }
    finally {
        following = false;
    }
}
/** stored value of a Combat Tools setting – also of settings only the dX fork had (not registered by the original) */
function stored(key, scope) {
    try {
        if (scope === "client") {
            const raw = localStorage.getItem(`${PCT}.${key}`);
            return raw === null ? undefined : JSON.parse(raw);
        }
        const doc = game.settings.storage.get("world")?.getSetting?.(`${PCT}.${key}`);
        return doc?._source ? JSON.parse(doc._source.value) : undefined;
    }
    catch {
        return undefined;
    }
}
const DOCK = (value) => ["top", "top-right", "top-center"].includes(String(value)) ? "top" : "bottom";
/** first start: take over the layout this user had in Combat Tools (fork or original) */
async function migrate() {
    if (!game.settings.get(MODULE, "migrated")) {
        const take = async (key, map = (v) => v) => {
            const value = stored(key, "client");
            if (value === undefined)
                return;
            try {
                await game.settings.set(MODULE, key, map(value));
            }
            catch (error) {
                console.warn(MODULE, "migrate", key, error);
            }
        };
        await take("combatBarDock", DOCK);
        await take("combatBarPortraitHeight", (v) => Math.min(256, Math.max(64, Number(v) || 196)));
        await take("combatBarNameOnly");
        await take("combatBarMinimized");
        await take("combatBarFreePosition");
        await game.settings.set(MODULE, "migrated", true);
    }
    if (game.user?.isGM && !game.settings.get(MODULE, "migratedWorld")) {
        const share = stored("combatBarShareLayout", "world");
        if (share !== undefined)
            await game.settings.set(MODULE, "combatBarShareLayout", !!share);
        const layout = stored("combatBarSharedLayout", "world");
        if (layout && typeof layout === "object")
            await game.settings.set(MODULE, "combatBarSharedLayout", { ...layout, combatBarDock: DOCK(layout.combatBarDock) });
        await game.settings.set(MODULE, "migratedWorld", true);
    }
}
