import { displayedEncounter, sceneEncounter } from "./encounter.js";
const MODULE = "pneuma-combat-hud-dx";
const PCT = "pneuma-combattools"; // Pneuma's Combat Tools: movement rules, Players list, End Turn messages
export const MOVEMENT_MODES = {
    default: "Default", none: "No Movement", combat: "Combat Move", free: "Free-Move",
};
// GM-Edit: the GM's combat bar layout is used by every user and device.
// v1.0.16: the portrait size is not shared – every user sets his own (drag a corner / Portrait size)
export const SHARED_BAR_KEYS = ["combatBar", "combatBarDock", "combatBarSize", "combatBarOrientation", "combatBarFullWidth", "combatBarResizeMacros", "combatBarNameOnly"];
export const DEFAULT_SHARED_LAYOUT = {
    combatBar: true, combatBarDock: "bottom", combatBarPortraitHeight: 196, combatBarSize: "96", combatBarOrientation: "vertical",
    combatBarFullWidth: false, combatBarResizeMacros: true, combatBarNameOnly: false,
};
export const layoutShared = () => !!game.settings.get(MODULE, "combatBarShareLayout");
/** Layout value for this client: GMs use their own settings, everybody else the GM's published layout. */
export function barSetting(key) {
    if (layoutShared() && !game.user?.isGM && SHARED_BAR_KEYS.includes(key)) {
        const layout = game.settings.get(MODULE, "combatBarSharedLayout");
        const value = layout && Object.hasOwn(layout, key) ? layout[key] : DEFAULT_SHARED_LAYOUT[key];
        return value;
    }
    return game.settings.get(MODULE, key);
}
/** GM-Edit: only two positions remain; legacy values map onto them. v2.4.0: "top" = icons below the portraits, "bottom" = above. */
export function barDock() {
    const value = String(barSetting("combatBarDock"));
    return value === "top" || value === "top-right" ? "top" : "bottom";
}
/** The GM publishes the current layout whenever one of the layout settings changes. */
export async function publishBarLayout() {
    if (!game.user?.isGM || !layoutShared())
        return;
    const layout = Object.fromEntries(SHARED_BAR_KEYS.map(key => [key, game.settings.get(MODULE, key)]));
    if (JSON.stringify(layout) !== JSON.stringify(game.settings.get(MODULE, "combatBarSharedLayout")))
        await game.settings.set(MODULE, "combatBarSharedLayout", layout);
}
export function validMode(value) {
    return typeof value === "string" && Object.hasOwn(MOVEMENT_MODES, value) ? value : "default";
}
/** Follow the scene's active encounter, not whichever encounter a GM previews in the sidebar. */
export function barCombat(sceneId = canvas.scene?.id) {
    return displayedEncounter(sceneId) ?? unlinkedBarCombat(sceneId, true);
}
const onScene = (combat, sceneId) => combat.scene?.id === sceneId || !combat.scene && combat.combatants.some(p => p.token?.parent?.id === sceneId);
/** v2.3.0: the active encounter that belongs to no scene – shown on every scene without an active encounter of its own.
 *  Foundry's server unlinks an encounter as soon as a combatant of another scene joins it, so fights with NET tokens never
 *  have a scene. Display only: the movement rules and the token ruler keep the strict lookup in encounter.js. */
function unlinkedBarCombat(sceneId, started) {
    if (!sceneId)
        return;
    const active = Array.from(game.combats?.values() ?? []).filter(c => c.active && c.combatants.size > 0);
    if (active.some(c => onScene(c, sceneId)))
        return;
    const unlinked = active.filter(c => !c.scene);
    return unlinked.length === 1 && unlinked[0].started === started ? unlinked[0] : undefined;
}
/** GM-Edit: an encounter that has combatants (e.g. via "Toggle Combat State") but has not been started yet. */
export function pendingBarCombat(sceneId = canvas.scene?.id) {
    if (!sceneId)
        return;
    const matches = Array.from(game.combats?.values() ?? []).filter(c => !c.started && c.combatants.size > 0 && onScene(c, sceneId));
    return matches.find(c => c.active) ?? unlinkedBarCombat(sceneId, false) ?? matches[0];
}
/** GM-Edit: what the bar shows – the running encounter, otherwise a prepared one. */
export function displayedBarCombat(sceneId = canvas.scene?.id) {
    return barCombat(sceneId) ?? pendingBarCombat(sceneId);
}
export function movementMode() {
    const mode = validMode(game.settings.get(PCT, "combatBarMovement"));
    // Combat Move has no restriction once all active encounters have ended.
    return mode === "combat" && !game.combats?.some(combat => combat.active && combat.started) ? "default" : mode;
}
export function barEntries(combat = displayedBarCombat()) {
    const user = game.user;
    if (!user || !canvas.ready)
        return [];
    // GM-Edit: Black ICE / Demons (often on a hidden NET scene token) are shown to everybody – a hidden token
    // does not hide them, but the combatant's own visibility toggle (eye in the controls) does (GM-Edit 106)
    const iceType = (combatant) => ["blackIce", "demon"].includes(String((combatant.actor ?? combatant.token?.actor)?.type));
    if (combat)
        return combat.turns.filter(combatant => (combatant.visible || iceType(combatant) && (user.isGM || !combatant.hidden)) && String((combatant.actor ?? combatant.token?.actor)?.type) !== "container").map(combatant => ({
            id: combatant.id, name: combatant.name ?? combatant.actor?.name ?? "Combatant",
            img: combatant.actor?.img || "icons/svg/mystery-man.svg",
            token: combatant.sceneId === canvas.scene?.id ? combatant.token?.object ?? undefined : undefined,
            combatant, active: combatant.id === combat.combatant?.id,
            hidden: iceType(combatant) ? !!combatant.hidden : (combatant.hidden || !!combatant.token?.hidden), defeated: combatant.isDefeated,
        }));
    const actors = new Map();
    const users = user.isGM ? Array.from(game.users?.values() ?? []).filter(player => player.active && !player.isGM) : [user];
    for (const player of users) {
        const actor = player.character;
        if (actor && String(actor.type) !== "container" && (user.isGM || actor.testUserPermission(user, "OBSERVER")))
            actors.set(actor.id, actor);
    }
    return [...actors.values()].map(actor => ({
        id: `actor:${actor.id}`, name: actor.name, img: actor.img || "icons/svg/mystery-man.svg", actor,
        token: canvas.tokens?.placeables.find(token => token.actor?.id === actor.id && !token.isPreview && (user.isGM || !token.document.hidden && token.isVisible)),
        active: false, hidden: false, defeated: false,
    }));
}
export function canEndTurn(combat) {
    if (!combat?.started || !game.user)
        return false;
    if (game.user.isGM)
        return true;
    return !!combat.combatant?.actor?.testUserPermission(game.user, "OWNER");
}
export function movementBlocked(doc, changes, userId) {
    if (game.users?.get(userId)?.isGM)
        return false;
    if (!["x", "y", "elevation"].some(key => key in changes && changes[key] !== foundry.utils.getProperty(doc._source, key)))
        return false;
    let combat;
    try {
        combat = sceneEncounter(doc.parent?.id);
    }
    catch (error) {
        ui.notifications.warn(error.message);
        return true;
    }
    const mode = movementMode();
    if (mode === "none")
        return true;
    if (mode !== "combat")
        return false;
    // Compare token UUIDs, not actors: a second token of the same actor has a separate turn.
    return combat?.combatant?.token?.uuid !== doc.uuid;
}
/** Movement rules (No Movement / Combat Move, new-combat default) are registered and enforced by Combat Tools itself –
 *  even with its own bar hidden. This bar only reads and sets the shared mode, and redraws when it changes. */
export function registerBarMovement(refresh) {
    for (const hook of ["createSetting", "updateSetting"]) // the first change of a setting creates its document
        Hooks.on(hook, (setting) => { if (String(setting?.key ?? "").startsWith(PCT + ".combatBar")) refresh(); });
}
