// Combat HUD dX – Readouts panel: Armor (Head · Body · Shield after ablation) and Luck of the
// character the Biomonitor of Pneuma's Combat Tools shows. A panel of its own that sits right below (or above) the
// Biomonitor – it never changes the Biomonitor itself. What is shown and how (bar / number / both) is set by the GM.
import { bioScale } from "./biomonitor.js";
const MODULE = "pneuma-combat-hud-dx";
const PCT = "pneuma-combattools";
const STYLES = { both: "Bar and number", bar: "Bar only", number: "Number only" };
const ROWS = [
    { key: "Armor", label: "Armor", hint: "SP left after ablation – one bar per location (Head, Body, Shield)." },
    { key: "Luck", label: "Luck", hint: "Luck points left / maximum." },
];
const NOT_BODY = ["container", "blackIce", "demon"];
let panel, frame = 0, observer, watched;
const setting = (key) => game.settings.get(MODULE, key);
export function registerReadouts() {
    const redraw = () => schedule();
    game.settings.register(MODULE, "readouts", {
        name: "Readouts panel at the Biomonitor", hint: "A one-line panel right at the Biomonitor of Combat Tools with Armor and Luck. Applies to everyone.",
        scope: "world", config: true, type: Boolean, default: true, onChange: redraw,
    });
    for (const row of ROWS) {
        game.settings.register(MODULE, `readout${row.key}`, { name: `Readouts: show ${row.label}`, hint: row.hint, scope: "world", config: true, type: Boolean, default: true, onChange: redraw });
        game.settings.register(MODULE, `readout${row.key}Style`, { name: `Readouts: ${row.label} display`, hint: "Bar, number, or both.", scope: "world", config: true, type: String, choices: STYLES, default: "both", onChange: redraw });
    }
    for (const hook of ["ready", "canvasReady", "controlToken", "updateActor", "updateToken", "updateItem", "createItem", "deleteItem",
        "createActiveEffect", "updateActiveEffect", "deleteActiveEffect", "createSetting", "updateSetting", "dxBiomonitorVisibility", "dxBiomonitorLayout"])
        Hooks.on(hook, redraw);
    Hooks.on("canvasTearDown", () => { hovered = undefined; panel?.remove(); });
    // v2.4.0: the Biomonitor switches to the token under the mouse pointer – the Readouts go with it
    Hooks.on("hoverToken", (token, entered) => {
        if (entered)
            hovered = token;
        else if (hovered === token)
            hovered = undefined;
        schedule();
    });
    Hooks.once("ready", async () => {
        try {
            ({ hasBiomonitor } = await import(foundry.utils.getRoute(`modules/${PCT}/scripts/eye-hud.js`)));
        }
        catch (error) {
            console.warn(MODULE, "Readouts: the Biomonitor rule of Combat Tools was not found", error);
        }
    });
    // the dropdown closes on a click anywhere else
    window.addEventListener("pointerdown", (event) => { if (menuFor && panel && !panel.contains(event.target)) {
        menuFor = undefined;
        schedule();
    } });
    window.addEventListener("resize", redraw);
}
function schedule() {
    if (!frame)
        frame = requestAnimationFrame(() => { frame = 0; try {
            render();
        }
        catch (error) {
            console.error(MODULE, "Readouts", error);
        } });
}
let hovered; // token under the mouse pointer
let hasBiomonitor; // function of Combat Tools: which hovered characters the Biomonitor switches to
/** whom the Biomonitor shows right now: the hovered token, otherwise the character in focus (displayedActor of Combat Tools) */
function displayedActor() {
    const token = hovered;
    if (token && !token.destroyed && token.isVisible && !token.isPreview && canvas.activeLayer === canvas.tokens && token.actor && hasBiomonitor?.(token.actor))
        return token.actor.isOwner ? token.actor : undefined; // players never see Armor and Luck of somebody else
    return actorInFocus();
}
/** the character in focus (same choice as Combat Tools: one owned selected token, otherwise the own character) */
function actorInFocus() {
    const tokens = canvas.tokens?.controlled ?? [];
    if (tokens.length === 1 && tokens[0]?.actor?.isOwner)
        return NOT_BODY.includes(String(tokens[0].actor.type)) ? undefined : tokens[0].actor;
    if (game.user?.isGM)
        return;
    const assigned = game.user?.character;
    const character = NOT_BODY.includes(String(assigned?.type)) ? undefined : assigned;
    const owned = (canvas.tokens?.placeables ?? []).filter(t => t.actor?.isOwner && !NOT_BODY.includes(String(t.actor.type)));
    if (!character)
        return owned.length === 1 ? owned[0].actor ?? undefined : undefined;
    const matches = owned.filter(t => t.document.actorId === character.id || t.actor.uuid === character.uuid);
    return matches.length === 1 ? matches[0].actor ?? character : character;
}
const get = (actor, path) => foundry.utils.getProperty(actor, path);
function data(actor) {
    const armor = [];
    for (const [short, key, title] of [["H", "currentArmorHead", "Head"], ["B", "currentArmorBody", "Body"], ["S", "currentArmorShield", "Shield"]]) {
        const d = get(actor, `system.externalData.${key}`);
        const value = Number(d?.value), max = Number(d?.max);
        if (d?.id && Number.isFinite(value) && Number.isFinite(max) && max > 0)
            armor.push({ short, title, value, max });
    }
    const luck = get(actor, "system.stats.luck");
    const lv = Number(luck?.value), lm = Number(luck?.max);
    return { armor, luck: Number.isFinite(lv) && Number.isFinite(lm) && lm > 0 ? { value: lv, max: lm } : undefined };
}
let menuFor; // uuid of the actor whose dropdown is open – hovering another token in between does not close it
/** last removals (this session) – can be restored from the dropdown */
const removed = [];
function tokenOf(actor) {
    return actor.isToken ? actor.token : canvas.tokens?.controlled.find(t => t.actor === actor)?.document
        ?? canvas.tokens?.placeables.find(t => t.actor?.id === actor.id)?.document;
}
/** what the dropdown lists: the actor's own effects (status effects, temporary effects …) and its critical injuries */
function effectEntries(actor) {
    const effects = Array.from(actor.effects ?? []).filter(e => !e.disabled).map(e => ({ key: e.id, kind: "effect", name: e.name, img: e.img, imgs: [e.img], doc: e }));
    const injuries = Array.from(actor.items ?? []).filter(i => String(i.type) === "criticalInjury")
        .map(i => ({ key: "item:" + i.id, kind: "injury", name: i.name, img: i.img, imgs: Array.from(i.effects ?? []).map(e => e.img).filter(Boolean), doc: i }));
    return [...effects, ...injuries];
}
/** small icon button – does not close the dropdown, re-draws the panel afterwards */
const act = (icon, title, run, cls = "") => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "dx-readout-btn" + (cls ? " " + cls : "");
    b.title = title;
    b.setAttribute("aria-label", title);
    b.innerHTML = `<i class="fas ${icon}"></i>`;
    b.addEventListener("pointerdown", (event) => event.stopPropagation());
    b.addEventListener("click", (event) => { event.preventDefault(); event.stopPropagation(); b.disabled = true;
        void Promise.resolve(run()).catch(error => ui.notifications.error(error instanceof Error ? error.message : String(error))).finally(() => { b.disabled = false; schedule(); }); });
    return b;
};
/** the "Effects" button with its dropdown – stays open while effects are removed one after another */
function effectsMenu(actor, tokenDoc) {
    const menuOpen = menuFor === actor.uuid;
    const gm = !!game.user?.isGM;
    const entries = effectEntries(actor);
    const wrap = el("span", "dx-readout-effects");
    const toggle = act(menuOpen ? "fa-caret-up" : "fa-caret-down", `Effects and critical injuries of ${actor.name}`, () => { menuFor = menuOpen ? undefined : actor.uuid; }, "dx-readout-effects-toggle");
    toggle.innerHTML = `<i class="fas fa-bolt"></i> ${entries.length} <i class="fas ${menuOpen ? "fa-caret-up" : "fa-caret-down"}"></i>`;
    toggle.classList.toggle("is-on", menuOpen);
    wrap.append(toggle);
    if (!menuOpen)
        return wrap;
    const menu = el("div", "dx-readout-menu");
    menu.addEventListener("pointerdown", (event) => event.stopPropagation());
    const section = (title, list) => {
        if (!list.length)
            return;
        menu.append(el("div", "dx-readout-menu-head", title));
        for (const e of list) {
            const row = el("div", "dx-readout-menu-row");
            const name = el("span", "dx-readout-menu-name");
            if (e.img) {
                const img = el("img", "dx-readout-menu-icon");
                img.src = e.img;
                img.alt = "";
                name.append(img);
            }
            name.append(document.createTextNode(e.name));
            // click: open the critical injury's item sheet / the effect's sheet (the dropdown stays open)
            name.title = `${e.name} – click to open`;
            name.classList.add("is-link");
            name.setAttribute("role", "button");
            name.tabIndex = 0;
            const open = (event) => { event.preventDefault(); event.stopPropagation(); e.doc.sheet?.render(true); };
            name.addEventListener("click", open);
            name.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ")
                open(event); });
            row.append(name);
            if (gm)
                row.append(act("fa-trash", `Remove ${e.name} from ${actor.name}${e.kind === "injury" ? " (deletes the critical injury)" : ""} – can be restored below`, async () => {
                    removed.unshift({ actor: actor.uuid, kind: e.kind, name: e.name, data: e.doc.toObject() });
                    removed.length = Math.min(removed.length, 30);
                    await e.doc.delete();
                }));
            menu.append(row);
        }
    };
    // top row: all effects and injuries at once
    if (entries.length) {
        const row = el("div", "dx-readout-menu-row is-all");
        row.append(el("span", "dx-readout-menu-name", `All (${entries.length})`));
        if (gm)
            row.append(act("fa-trash", `Remove all ${entries.length} effects and critical injuries from ${actor.name} – can be restored below`, async () => {
                for (const e of entries)
                    removed.unshift({ actor: actor.uuid, kind: e.kind, name: e.name, data: e.doc.toObject() });
                removed.length = Math.min(removed.length, 30);
                const effects = entries.filter(e => e.kind === "effect").map(e => e.doc.id), items = entries.filter(e => e.kind === "injury").map(e => e.doc.id);
                if (effects.length)
                    await actor.deleteEmbeddedDocuments("ActiveEffect", effects);
                if (items.length)
                    await actor.deleteEmbeddedDocuments("Item", items);
            }));
        menu.append(row);
    }
    section("Effects", entries.filter(e => e.kind === "effect"));
    section("Critical injuries", entries.filter(e => e.kind === "injury"));
    if (!entries.length)
        menu.append(el("div", "dx-readout-menu-empty", "No active effects or critical injuries."));
    const back = removed.filter(r => r.actor === actor.uuid);
    if (gm && back.length) {
        menu.append(el("div", "dx-readout-menu-head", "Removed"));
        if (back.length > 1) {
            const row = el("div", "dx-readout-menu-row is-all");
            row.append(el("span", "dx-readout-menu-name", `Restore all (${back.length})`));
            row.append(act("fa-rotate-left", "Restore everything removed", async () => {
                const fx = back.filter(r => r.kind !== "injury").map(r => r.data), it = back.filter(r => r.kind === "injury").map(r => r.data);
                if (fx.length)
                    await actor.createEmbeddedDocuments("ActiveEffect", fx, { keepId: true });
                if (it.length)
                    await actor.createEmbeddedDocuments("Item", it, { keepId: true });
                for (const r of back)
                    removed.splice(removed.indexOf(r), 1);
            }));
            menu.append(row);
        }
        for (const r of back) {
            const row = el("div", "dx-readout-menu-row is-removed");
            row.append(el("span", "dx-readout-menu-name", r.name));
            row.append(act("fa-rotate-left", `Restore ${r.name}`, async () => {
                await actor.createEmbeddedDocuments(r.kind === "injury" ? "Item" : "ActiveEffect", [r.data], { keepId: true });
                removed.splice(removed.indexOf(r), 1);
            }));
            menu.append(row);
        }
    }
    // open upwards when the panel sits in the lower half of the screen
    const top = panel?.getBoundingClientRect?.().top ?? 0;
    menu.classList.toggle("is-up", top > window.innerHeight / 2);
    wrap.append(menu);
    return wrap;
}
const el = (tag, cls = "", text = "") => { const e = document.createElement(tag); if (cls)
    e.className = cls; if (text)
    e.textContent = text; return e; };
/** one meter: bar and / or "value/max" */
function meter(style, value, max, { short, title, low, invert } = {}) {
    const box = el("span", "dx-readout-meter");
    if (title)
        box.title = title;
    if (short)
        box.append(el("span", "dx-readout-short", short));
    if (style !== "number") {
        const bar = el("span", "dx-readout-bar");
        const fill = el("span", "dx-readout-fill");
        const pct = max > 0 ? Math.max(0, Math.min(100, (invert ? max - value : value) / max * 100)) : 0;
        fill.style.width = pct + "%";
        bar.append(fill);
        box.append(bar);
    }
    if (style !== "bar")
        box.append(el("span", "dx-readout-num", `${value}/${max}`));
    box.classList.toggle("is-low", !!low);
    return box;
}
function render() {
    const hud = document.getElementById("pneuma-eye-hud");
    let actor;
    try {
        actor = setting("readouts") && hud && !hud.hidden && !hud.classList.contains("is-minimized") && game.settings.get(PCT, "eyeHUD") ? displayedActor() : undefined;
    }
    catch {
        actor = undefined;
    }
    if (!actor || !hud) {
        panel?.remove();
        watch(hud);
        return;
    }
    const d = data(actor);
    panel ??= el("section", "dx-readouts");
    panel.setAttribute("aria-label", `Readouts · ${actor.name}`);
    panel.replaceChildren();
    // one line: Armor (Head · Body · Shield), Luck, effects button
    const line = el("div", "dx-readout-line");
    if (setting("readoutArmor")) {
        const style = setting("readoutArmorStyle");
        const part = el("span", "dx-readout");
        part.title = "Armor SP left after ablation (Head · Body · Shield)";
        part.append(el("span", "dx-readout-label", "Armor"), ...(d.armor.length ? d.armor.map(a => meter(style, a.value, a.max, { short: a.short, title: `${a.title}: ${a.value}/${a.max} SP`, low: a.value < a.max })) : [el("span", "dx-readout-none", "—")]));
        line.append(part);
    }
    if (setting("readoutLuck")) {
        const part = el("span", "dx-readout");
        part.title = "Luck points left / maximum";
        part.append(el("span", "dx-readout-label", "Luck"), d.luck ? meter(setting("readoutLuckStyle"), d.luck.value, d.luck.max, { low: d.luck.value < d.luck.max }) : el("span", "dx-readout-none", "—"));
        line.append(part);
    }
    // at the right end (v2.3.3): the effects dropdown (status effects and critical injuries – remove / restore)
    if (game.user?.isGM) // GM only
        line.append(effectsMenu(actor, tokenOf(actor)));
    if (line.childElementCount)
        panel.append(line);
    if (!panel.childElementCount) {
        panel.remove();
        watch(hud);
        return;
    }
    if (!panel.isConnected)
        document.body.append(panel);
    place(hud);
    watch(hud);
}
/** the Biomonitor with what hangs below it (character name, private messages) – the panel never covers them */
function hudRect(hud) {
    const r = hud.getBoundingClientRect();
    const extra = document.getElementById("pneuma-eye-attachments");
    const e = extra?.isConnected && extra.getClientRects().length ? extra.getBoundingClientRect() : undefined;
    return e && e.height > 0 ? { left: r.left, width: r.width, top: Math.min(r.top, e.top), bottom: Math.max(r.bottom, e.bottom) } : r;
}
/** right below the Biomonitor (and its name / messages), same width – above it when there is no room below */
function place(hud) {
    const r = hudRect(hud);
    // v1.0.19: the Readouts scale with the Biomonitor (its own layout per user)
    const s = bioScale();
    panel.style.transformOrigin = "top left";
    panel.style.transform = s !== 1 ? `scale(${s})` : "";
    panel.style.left = r.left + "px";
    panel.style.width = r.width / s + "px";
    const h = panel.offsetHeight * s;
    const below = r.bottom + 2;
    panel.style.top = (below + h <= window.innerHeight - 4 ? below : Math.max(4, r.top - h - 2)) + "px";
}
/** follow the Biomonitor: size, position, minimize, re-creation */
function watch(hud) {
    const extra = document.getElementById("pneuma-eye-attachments");
    const key = [hud, extra];
    if (observer && watched?.[0] === hud && watched?.[1] === extra)
        return;
    observer?.disconnect();
    watched = key;
    observer = new MutationObserver(() => schedule());
    observer.observe(document.body, { childList: true }); // Biomonitor (re)created
    if (hud) {
        observer.observe(hud, { attributes: true, attributeFilter: ["class", "style", "hidden"] });
        const resize = new ResizeObserver(() => schedule());
        resize.observe(hud);
        if (extra) {
            resize.observe(extra);
            observer.observe(extra, { attributes: true, childList: true, subtree: true });
        }
        const disconnect = observer.disconnect.bind(observer);
        observer.disconnect = () => { resize.disconnect(); disconnect(); };
    }
}
