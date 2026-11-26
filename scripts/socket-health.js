const MODULE = "pneuma-combat-hud-dx";
const PCT = "pneuma-combattools"; // Pneuma's Combat Tools: movement rules, Players list, End Turn messages
/** File copies do not refresh the package metadata held by a running Foundry server. */
export function requireCombatSocket() {
    const module = game.modules?.get(PCT);
    if (module?.socket === false)
        throw new Error("Combat Tools messaging is disabled in Foundry's loaded module metadata. Restart the Foundry server, then reconnect all clients. Refreshing browser tabs alone is not enough.");
    if (game.socket?.connected === false)
        throw new Error("Combat Tools is disconnected from Foundry. Reconnect before trying this action.");
}
export function registerSocketHealth() {
    Hooks.once("ready", () => {
        try {
            requireCombatSocket();
        }
        catch (error) {
            ui.notifications.error(error.message, { permanent: true });
        }
    });
}
