// Combat HUD dX – "Keep chat popups until dismissed" while the chat sidebar is closed (v2.3.0, set by the GM for everyone)
// Duration and number of the popups are up to Pneuma's Visual Tools since v2.7.0 ("Chat notification duration",
// "Maximum chat notification cards"). Switched on, this setting overrules their duration; their maximum still counts.
const MODULE = "pneuma-combat-hud-dx", PVT = "pneuma-visualtools";
const KEEP = "chatCardsKeep";
/** without a maximum in Visual Tools the oldest cards go when there are more than this */
const MAX_KEPT = 10;
const keep = () => game.settings.get(MODULE, KEEP) === true;
/** Visual Tools limits the cards itself */
const limitedByPVT = () => !!game.modules.get(PVT)?.active && game.settings.settings.has(`${PVT}.notificationLimit`)
    && Number(game.settings.get(PVT, "notificationLimit")) > 0;
/** finished cards only – Foundry still needs the ones it is just sliding in (their _lifeSpan is undefined or NaN) */
const cards = () => Array.from(document.querySelectorAll("#chat-notifications .chat-log > .message"))
    .filter(card => Number.isFinite(card._lifeSpan) && !card.classList.contains("deleting"));
let overruled = false;
function apply() {
    const log = ui.chat?.constructor;
    if (!log)
        return;
    const on = keep();
    document.body.classList.toggle("dx-chat-cards", on);
    if (on !== overruled) {
        // Foundry asks for NOTIFY_DURATION on every tick. While kept it always reads as endless; a value set meanwhile
        // (Visual Tools, no matter whether before or after us) is remembered and counts again when this is switched off.
        let duration = overruled ? log.dxNotifyDuration : log.NOTIFY_DURATION;
        Object.defineProperty(log, "NOTIFY_DURATION", on
            ? { configurable: true, enumerable: true, get: () => Infinity, set: (value) => { duration = value; } }
            : { configurable: true, enumerable: true, writable: true, value: duration });
        if (on)
            Object.defineProperty(log, "dxNotifyDuration", { configurable: true, get: () => duration });
        else
            delete log.dxNotifyDuration;
        overruled = on;
    }
    trim();
}
function trim() {
    if (!keep() || limitedByPVT())
        return;
    // the one being added counts, too – the oldest makes room for it
    const shown = document.querySelectorAll("#chat-notifications .chat-log > .message:not(.deleting)").length;
    if (shown > MAX_KEPT)
        cards().filter(card => !card.matches(".hovered")).slice(0, shown - MAX_KEPT).forEach(card => card.remove());
}
export function registerChatCards() {
    game.settings.register(MODULE, KEEP, {
        name: "Keep chat popups until dismissed", hint: `While the chat sidebar is closed, new chat messages stay on screen until you close them (X on the message) or open the chat. Overrules "Chat notification duration" of Pneuma's Visual Tools; its "Maximum chat notification cards" still counts. Without a maximum there at most ${MAX_KEPT}, then the oldest one goes. Applies to everyone.`,
        scope: "world", config: true, type: Boolean, default: false, onChange: () => apply(),
    });
    // only after ui.chat exists: it starts a timer with the original value when it is created
    Hooks.once("ready", () => apply());
    // a card is added shortly after the message itself; messages in quick succession are still sliding in at first
    Hooks.on("createChatMessage", () => { for (const wait of [100, 600, 1500])
        setTimeout(trim, wait); });
    // the chat was opened: its messages are read, the cards need not come back when it is closed
    Hooks.on("renderChatInput", () => {
        if (keep() && document.querySelector("#chat-notifications .chat-log")?.hidden)
            cards().forEach(card => card.remove());
    });
}
