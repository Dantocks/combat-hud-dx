// Combat HUD dX – Token HUD: "Weather Effect" (GM, v2.2.0)
// A button below "Toggle Combat State" opens the list of the Night City Weather items (Cyberpunk RED DLC); a click puts
// the chosen one on every selected token's actor. One weather at a time: another one replaces it, the same one again or
// "No weather" removes it. The system files these items as critical injuries – real injuries are never touched.
const MODULE = "pneuma-combat-hud-dx";
const PACK = "cyberpunk-red-dlc.dlc_weather-effects";
const FOLDER = "weather effects";
const BOOK = "Night City Weather";
const ACTORS = ["character", "mook"];
const injury = (item) => item?.type === "criticalInjury";
const fromPack = (item) => !!item._stats?.compendiumSource?.startsWith(`Compendium.${PACK}.`);
/** the world's weather items (folder "Weather Effects", else imported ones), else the DLC compendium */
async function weatherItems() {
    const world = game.items.filter(injury);
    let found = world.filter(item => item.folder?.name?.trim().toLowerCase() === FOLDER);
    if (!found.length)
        found = world.filter(fromPack);
    if (!found.length)
        found = (await game.packs.get(PACK)?.getDocuments() ?? []).filter(injury);
    const byName = new Map();
    for (const item of found)
        if (!byName.has(item.name))
            byName.set(item.name, item);
    return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}
const isWeather = (item) => injury(item) && (!!item.getFlag(MODULE, "weather") || fromPack(item)
    || Array.from(item.system?.sources ?? []).some(source => source?.book === BOOK));
const weatherOn = (actor) => actor.items.filter(isWeather);
const same = (item, source) => item.getFlag(MODULE, "weather") === source.uuid || item.name === source.name;
/** the actors of all selected tokens, each once (linked tokens share theirs) */
function selectedActors(hud) {
    const controlled = canvas.tokens?.controlled ?? [];
    const tokens = controlled.includes(hud.object) ? controlled : [hud.object];
    const actors = new Map();
    for (const token of tokens)
        if (ACTORS.includes(token?.actor?.type))
            actors.set(token.actor.uuid, token.actor);
    return [...actors.values()];
}
/** source = null: no weather */
async function setWeather(actors, source) {
    const failed = [];
    for (const actor of actors) {
        try {
            const old = weatherOn(actor), kept = source ? old.find(item => same(item, source)) : null;
            if (source && !kept) {
                const data = source.toObject();
                delete data._id;
                delete data.folder;
                delete data.ownership;
                data._stats = { ...data._stats, compendiumSource: source._stats?.compendiumSource ?? source.uuid };
                foundry.utils.setProperty(data, `flags.${MODULE}.weather`, source.uuid);
                await actor.createEmbeddedDocuments("Item", [data]);
            }
            const remove = old.filter(item => item !== kept).map(item => item.id);
            if (remove.length)
                await actor.deleteEmbeddedDocuments("Item", remove);
        }
        catch (error) {
            console.error(MODULE, "weather effect", actor.name, error);
            failed.push(actor.name);
        }
    }
    const done = actors.length - failed.length;
    if (failed.length)
        ui.notifications.warn(`Weather effect could not be changed for: ${failed.join(", ")}`);
    if (done)
        ui.notifications.info(`${source ? source.name : "Weather effect removed"} – ${done} ${done === 1 ? "character" : "characters"}`);
}
/** kept while the HUD redraws itself after a change */
let open = false, openFor = null, busy = false;
/** marks the list on screen – the HUD may have drawn a new one since a click */
let refresh = () => { };
function build(hud, root, sources) {
    root.querySelectorAll(".dx-weather").forEach(node => node.remove());
    const column = [...root.querySelectorAll(".col.right")].find(col => !col.matches(".pneuma-combat-column"));
    if (!column || !selectedActors(hud).length)
        return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "control-icon dx-weather dx-weather-button";
    button.dataset.tooltip = "Weather Effect";
    button.setAttribute("aria-label", "Weather Effect");
    button.innerHTML = '<i class="fa-solid fa-cloud-bolt" inert></i>';
    const list = document.createElement("div");
    list.className = "palette dx-weather dx-weather-list";
    const entries = [null, ...sources].map(source => {
        const entry = document.createElement("button");
        entry.type = "button";
        const icon = document.createElement(source ? "img" : "i");
        if (source)
            icon.src = source.img;
        else
            icon.className = "fa-solid fa-ban";
        const name = document.createElement("span");
        name.textContent = source?.name ?? "No weather";
        entry.append(icon, name);
        entry.addEventListener("click", async (event) => {
            event.preventDefault();
            event.stopPropagation();
            if (busy)
                return;
            busy = true;
            try {
                const actors = selectedActors(hud);
                const everywhere = source && actors.every(actor => weatherOn(actor).some(item => same(item, source)));
                await setWeather(actors, everywhere ? null : source);
            }
            finally {
                busy = false;
                refresh();
            }
        });
        list.append(entry);
        return [source, entry];
    });
    /** lit = on all selected tokens, half lit = on some of them */
    const mark = () => {
        const actors = selectedActors(hud);
        let any = false;
        for (const [source, entry] of entries) {
            if (!source)
                continue;
            const count = actors.filter(actor => weatherOn(actor).some(item => same(item, source))).length;
            entry.classList.toggle("on", !!count && count === actors.length);
            entry.classList.toggle("some", !!count && count < actors.length);
            any ||= count > 0;
        }
        button.classList.toggle("active", open || any);
        list.classList.toggle("active", open);
    };
    button.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        open = !open;
        if (open)
            hud.togglePalette?.(null);
        mark();
    });
    const combat = column.querySelector(':scope > [data-action="combat"]');
    if (combat)
        combat.after(button, list);
    else
        column.append(button, list);
    refresh = () => { if (button.isConnected && hud.object) mark(); };
    mark();
    // one list at a time
    for (const other of root.querySelectorAll('[data-action="togglePalette"]'))
        other.addEventListener("click", () => { open = false; mark(); });
}
export function registerWeather() {
    Hooks.on("renderTokenHUD", async (hud, root) => {
        if (!game.user.isGM || !root?.querySelector)
            return;
        if (openFor !== hud.object?.id) {
            openFor = hud.object?.id ?? null;
            open = false;
        }
        const sources = await weatherItems().catch(error => { console.error(MODULE, "weather items", error); return []; });
        if (sources.length && hud.object && root.isConnected)
            build(hud, root, sources);
    });
    for (const hook of ["createItem", "deleteItem"])
        Hooks.on(hook, (item) => { if (injury(item)) refresh(); });
    Hooks.on("controlToken", () => refresh());
    Hooks.on("closeTokenHUD", () => { open = false; });
}
