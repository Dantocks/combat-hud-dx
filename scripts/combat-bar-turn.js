import { primaryGM as gm } from "./shared.js";
import { requireCombatSocket } from "./socket-health.js";
const channel = "module.pneuma-combattools";
const pending = new Map();
let queue = Promise.resolve();
/** Recheck the exact turn inside the GM queue so two requests cannot skip a participant. */
export async function advanceBarTurn(request) {
    const combat = game.combats?.get(request.combat), user = game.users?.get(request.user);
    if (!game.user?.isGM || !combat?.active || !combat.started || !user?.active)
        throw Error("Combat or requesting player is no longer active.");
    if (combat.round !== request.round || combat.turn !== request.turn || combat.combatant?.id !== request.combatant)
        throw Error("The turn has already changed.");
    if (!user.isGM && !combat.combatant.actor?.testUserPermission(user, "OWNER"))
        throw Error("Only the current character's owner can end this turn.");
    await combat.nextTurn();
}
export async function requestEndTurn(combat) {
    const request = { barTurn: "request", id: foundry.utils.randomID(), user: game.user.id, combat: combat.id, round: combat.round, turn: combat.turn, combatant: combat.combatant.id };
    if (game.user?.isGM)
        return advanceBarTurn(request);
    requireCombatSocket();
    const authority = gm();
    if (!authority)
        throw Error("This function does not work without an active GM logged in.");
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => { pending.delete(request.id); reject(Error("GM response timed out. Check the current turn before retrying.")); }, 15000);
        pending.set(request.id, { gm: authority.id, resolve, reject, timer });
        game.socket.emit(channel, request);
    });
}
export function registerBarTurns() {
    Hooks.once("ready", () => {
        game.socket.on(channel, (packet) => {
            if (!packet || !["request", "result"].includes(packet.barTurn))
                return;
            if (packet.barTurn === "result") {
                const wait = pending.get(packet.id);
                if (!wait || packet.user !== game.user?.id || packet.gm !== wait.gm)
                    return;
                clearTimeout(wait.timer);
                pending.delete(packet.id);
                if (packet.error)
                    wait.reject(Error(packet.error));
                else
                    wait.resolve();
                return;
            }
            // requests are answered by Combat Tools on the GM's side (it listens even with its own bar hidden)
        });
    });
}
