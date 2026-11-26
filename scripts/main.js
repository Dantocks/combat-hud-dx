// Combat HUD dX v1.0.12
// An unofficial add-on for Pneuma's Combat Tools: a reworked combat bar, running next to the original
// Pneuma's Combat Tools (required). Combat Tools keeps the movement rules, End Turn handling, the Players list and
// its Biomonitor; this module adds the combat bar and a Readouts line at the Biomonitor (Armor, Luck).
// Based on Pneuma's Combat Tools by GMPneuma – unofficial content under the R. Talsorian Games Homebrew Content Policy.
//
// Changelog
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
    Hooks.on("clientSettingChanged", (key) => { if (key === `${PCT}.eyeHUDAnimateMessages`)
        void followGM().catch(error => console.error(MODULE, "HUD animations", error)); });
    game.settings.register(MODULE, "migrated", { scope: "client", config: false, type: Boolean, default: false });
    game.settings.register(MODULE, "migratedWorld", { scope: "world", config: false, type: Boolean, default: false });
    registerReadouts();
});
Hooks.once("ready", () => {
    if (!pctActive())
        return;
    // each step on its own: one failing must not keep the others from running
    for (const step of [migrate, hidePCTBar, followGM])
        void step().catch(error => console.error(MODULE, step.name, error));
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
        return doc ? JSON.parse(doc.value) : undefined;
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
        await take("combatBarPortraitHeight", (v) => ["196", "128", "96", "64"].includes(String(v)) ? String(v) : "196");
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
