// Combat HUD dX – walk / run colours on Foundry's token ruler (v2.0.0)
// Foundry V13 draws the path while a token is dragged (distance, waypoints, spaces, the way already gone in combat),
// in the player's colour. This option colours it by the character's MOVE instead: green up to the walk distance,
// orange up to the run distance, red beyond. Colours only – it never blocks a movement.
// Counted like the MOVE counter of Pneuma's Combat Tools: walk = MOVE × 2, run = twice of that, in whole spaces, and
// what the token already spent this turn counts too.
import { displayedEncounter } from "./encounter.js";
const MODULE = "pneuma-combat-hud-dx";
const COLORS = { walk: 0x00ff00, run: 0xff8000, over: 0xff0000 };
const NO_MOVE = ["container", "blackIce", "demon"];
const get = (doc, path) => foundry.utils.getProperty(doc, path);
const enabled = () => { try {
    return game.settings.get(MODULE, "tokenRulerColors") !== false;
}
catch {
    return false;
} };
/** metres per grid space (scenes in feet are converted, everything else counts as metres like in Cyberpunk RED) */
const spaceMeters = (grid) => grid.distance * (["ft", "feet", "foot"].includes(String(grid.units ?? "").toLowerCase()) ? 0.3048 : 1);
/** walk distance in metres */
function walkMeters(actor) {
    const walk = get(actor, "system.derivedStats.walk.value");
    return Math.max(0, walk !== null && walk !== undefined && Number.isFinite(Number(walk)) ? Number(walk) : Number(get(actor, "system.stats.move.value")) * 2 || 0);
}
/** metres Combat Tools has counted for this token this turn (undefined: not counted) */
function countedMeters(doc) {
    const combat = displayedEncounter(doc.parent?.id), saved = get(doc, "flags.pneuma-combattools.movement");
    const index = combat?.turns.findIndex(c => c.tokenId === doc.id) ?? -1;
    if (index < 0 || !saved?.start || saved.combat !== combat.id || !Number.isFinite(saved.onFoot))
        return;
    // a participant whose turn is still ahead spends the MOVE of the previous round
    const round = Number(combat.round) - (Number(combat.turn) < index ? 1 : 0);
    return saved.turn === `${combat.turns[index].id}:${round}` ? saved.onFoot : undefined;
}
/** what the colours of one ruler need – undefined: keep Foundry's colours */
function budget(token) {
    const doc = token?.document, actor = token?.actor, grid = doc?.parent?.grid;
    if (!enabled() || !actor || !grid?.distance || NO_MOVE.includes(String(actor.type)))
        return;
    // the colours would tell a player the MOVE of other characters
    if (!game.user?.isGM && !actor.testUserPermission(game.user, "OBSERVER"))
        return;
    if (get(doc, "flags.pneuma-scenetools.vehicleSeat"))
        return;
    const meters = spaceMeters(grid), walk = Math.ceil(walkMeters(actor) / meters);
    if (!walk)
        return;
    const counted = countedMeters(doc);
    // Foundry's ruler starts with its own history; with a counted value only the new part is added to it
    const offset = counted === undefined ? 0
        : counted / meters - (doc.movementHistory ?? []).reduce((sum, w) => sum + (w.cost ?? 0), 0) / grid.distance;
    return { walk, run: walk * 2, offset, distance: grid.distance };
}
function colorFor(limits, waypoint) {
    const cost = waypoint.measurement?.cost;
    if (cost === undefined || Number.isNaN(cost))
        return;
    const spaces = Math.floor(cost / limits.distance + limits.offset + 1e-9);
    return spaces <= limits.walk ? COLORS.walk : spaces <= limits.run ? COLORS.run : COLORS.over;
}
export function registerTokenRuler() {
    game.settings.register(MODULE, "tokenRulerColors", {
        name: "Movement colours on the token ruler", hint: "While you drag a token, the path is green up to the walk distance, orange up to the run distance and red beyond it (instead of your player colour). What the token already moved this turn counts too. Only for characters you may see the stats of; it never blocks a movement.",
        scope: "user", config: true, type: Boolean, default: true,
    });
    // Combat Tools extends the same class – whoever comes second builds on the other one
    Hooks.once("setup", () => {
        CONFIG.Token.rulerClass = class MovementColorRuler extends CONFIG.Token.rulerClass {
            #limits;
            refresh(data) {
                try {
                    this.#limits = budget(this.token?._original ?? this.token);
                }
                catch (error) {
                    this.#limits = undefined;
                    console.error(MODULE, "token ruler", error);
                }
                super.refresh(data);
            }
            /** the spaces of the path */
            _getGridHighlightStyle(waypoint, offset) {
                const style = super._getGridHighlightStyle(waypoint, offset);
                const color = this.#limits && style.alpha !== 0 ? colorFor(this.#limits, waypoint) : undefined;
                return color === undefined ? style : { ...style, color };
            }
            /** gridless scenes have no spaces – the line shows the colour */
            _getSegmentStyle(waypoint) {
                const style = super._getSegmentStyle(waypoint);
                const color = this.#limits && style.width && canvas.grid.isGridless ? colorFor(this.#limits, waypoint) : undefined;
                return color === undefined ? style : { ...style, color };
            }
        };
    });
}
