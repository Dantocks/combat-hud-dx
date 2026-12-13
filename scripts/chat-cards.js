// Combat HUD dX – how many chat cards stay how long on screen while the chat sidebar is closed (v2.3.0, set by the GM for everyone)
// Foundry V13 takes them away after 5 seconds (ChatLog.NOTIFY_DURATION, asked again on every tick – a change works at
// once). Hovering still pauses. With the default values nothing of Foundry is touched.
const MODULE = "pneuma-combat-hud-dx";
const SECONDS = "chatCardSeconds", KEEP = "chatCardsKeep", COUNT = "chatCardsCount";
const DEFAULT = 5;
/** "keep" without a chosen number: the oldest cards go when there are more than this */
const MAX_KEPT = 10;
let foundryDuration;
const keep = () => game.settings.get(MODULE, KEEP) === true;
const seconds = () => Math.clamp(Number(game.settings.get(MODULE, SECONDS)) || DEFAULT, 2, 60);
/** 0 = as many as Foundry shows */
const limit = () => Number(game.settings.get(MODULE, COUNT)) || (keep() ? MAX_KEPT : 0);
const changed = () => keep() || seconds() !== DEFAULT || limit() > 0;
/** finished cards only – Foundry still needs the ones it is just sliding in (their _lifeSpan is undefined or NaN) */
const cards = () => Array.from(document.querySelectorAll("#chat-notifications .chat-log > .message"))
    .filter(card => Number.isFinite(card._lifeSpan) && !card.classList.contains("deleting"));
function apply() {
    const log = ui.chat?.constructor;
    if (!log)
        return;
    // set only after ui.chat exists: it starts a timer with the original value when it is created
    foundryDuration ??= log.NOTIFY_DURATION;
    log.NOTIFY_DURATION = keep() ? Infinity : changed() ? seconds() * 1000 : foundryDuration;
    document.body.classList.toggle("dx-chat-cards", changed());
    trim();
}
function trim() {
    const max = limit();
    if (!max)
        return;
    // the one being added counts, too – the oldest makes room for it
    const shown = document.querySelectorAll("#chat-notifications .chat-log > .message:not(.deleting)").length;
    if (shown > max)
        cards().filter(card => !card.matches(".hovered")).slice(0, shown - max).forEach(card => card.remove());
}
export function registerChatCards() {
    game.settings.register(MODULE, SECONDS, {
        name: "Chat popup duration (seconds)", hint: "How long a new chat message stays on screen while the chat sidebar is closed. Foundry's own value is 5 seconds. A message under the mouse pointer always stays. Applies to everyone.",
        scope: "world", config: true, type: Number, range: { min: 2, max: 60, step: 1 }, default: DEFAULT, onChange: () => apply(),
    });
    game.settings.register(MODULE, COUNT, {
        name: "Number of chat popups", hint: "How many of the latest chat messages are on screen at the same time while the chat sidebar is closed. A new one takes the place of the oldest one. Applies to everyone.",
        scope: "world", config: true, type: Number, choices: { 0: "No limit (Foundry)", 1: "1", 2: "2", 3: "3", 4: "4" }, default: 0, onChange: () => apply(),
    });
    game.settings.register(MODULE, KEEP, {
        name: "Keep chat popups until dismissed", hint: `New chat messages stay on screen until you close them (X on the message) or open the chat. Without a number above at most ${MAX_KEPT}, then the oldest one goes. The duration above is not used then. Applies to everyone.`,
        scope: "world", config: true, type: Boolean, default: false, onChange: () => apply(),
    });
    Hooks.once("ready", () => apply());
    // a card is added shortly after the message itself; messages in quick succession are still sliding in at first
    Hooks.on("createChatMessage", () => { for (const wait of [100, 600, 1500])
        setTimeout(trim, wait); });
    // the chat was opened: its messages are read, the cards need not come back when it is closed
    Hooks.on("renderChatInput", () => {
        if (changed() && document.querySelector("#chat-notifications .chat-log")?.hidden)
            cards().forEach(card => card.remove());
    });
}
