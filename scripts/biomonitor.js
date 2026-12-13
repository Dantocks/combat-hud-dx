// Combat HUD dX – Biomonitor layout (v2.0.2)
// Combat Tools' Biomonitor, moved and scaled per user:
//  · drag it at any free spot (buttons / entries stay clickable – dragging starts after a few pixels)
//  · drag a corner: 50 % – 120 %, everything scales (Biomonitor, name / messages below, Readouts)
//  · double-click a corner: back to Combat Tools' own corner and 100 %
//  · saved per client; the big fly-in animations of new messages are not scaled
//  · v2.0.2: button "Centre horizontally on the macro bar" – stays centred until it is dragged
//  · v1.0.28: no room below (Biomonitor at the bottom of the screen): name and messages go above it
//  · v1.0.24: never off the screen – the whole Biomonitor stays inside the window (while dragging, resizing and
//    when the window gets smaller); what is saved is the position inside
//  · v1.0.22: bigger corner hitbox; save / load right-aligned in the Vitals column, next to the word "Vitals"
//  · v1.0.21: corners and buttons only while the mouse is over the Biomonitor
//  · v1.0.20: like the combat bar – "Save position & size" and "Back to the saved position & size" (top left)
// Combat Tools places the Biomonitor with inline left / top – a custom layout overrides that with CSS variables.
import { macroBarCentre } from "./shared.js";
const MODULE = "pneuma-combat-hud-dx";
const MIN = 0.5, MAX = 1.2, THRESHOLD = 4;
const hud = () => document.getElementById("pneuma-eye-hud");
let frame, timer, busy = false;
const valid = (v) => v && Number.isFinite(v.x) && Number.isFinite(v.y) ? { x: v.x, y: v.y, scale: clamp(Number(v.scale) || 1), centre: !!v.centre } : null;
/** the saved layout of this user ({x, y, scale, centre}) – null: Combat Tools' own corner, 100 % */
export function bioLayout() {
    try {
        return valid(game.settings.get(MODULE, "biomonitorLayout"));
    }
    catch {
        return null;
    }
}
/** the scale the Readouts follow */
export const bioScale = () => bioLayout()?.scale ?? 1;
const clamp = (s) => Math.min(MAX, Math.max(MIN, s));
let live = null; // layout while dragging (not saved yet)
const current = () => live ?? bioLayout();
export function registerBiomonitorLayout() {
    game.settings.register(MODULE, "biomonitorLayout", { scope: "client", config: false, type: Object, default: null, onChange: () => apply() });
    game.settings.register(MODULE, "biomonitorSavedLayout", { scope: "client", config: false, type: Object, default: null, onChange: () => sync() });
    Hooks.once("ready", () => {
        apply();
        // the drag starts on the Biomonitor itself (it is re-created by Combat Tools – listen on the document)
        document.addEventListener("pointerdown", startDrag, true);
        // corners and save / load only while the mouse is over the Biomonitor (or them) – a short delay when leaving
        let leave;
        document.addEventListener("pointerover", (event) => {
            const over = !!event.target?.closest?.("#pneuma-eye-hud, #dx-bio-frame");
            if (over) {
                clearTimeout(leave);
                document.body.classList.add("dx-bio-hover");
            }
            else if (document.body.classList.contains("dx-bio-hover") && !busy) {
                clearTimeout(leave);
                leave = setTimeout(() => document.body.classList.remove("dx-bio-hover"), 300);
            }
        }, true);
        window.addEventListener("resize", () => apply());
        timer = setInterval(sync, 250);
    });
}
/** CSS variables + body class for the custom layout, then the corner frame */
function apply() {
    const layout = current(), body = document.body;
    body.classList.toggle("dx-bio-custom", !!layout);
    if (layout) {
        const h = hud();
        const w = h?.offsetWidth ?? 600, s = layout.scale;
        const { x, y } = fit(layout);
        body.style.setProperty("--dx-bio-x", x + "px");
        body.style.setProperty("--dx-bio-y", y + "px");
        body.style.setProperty("--dx-bio-scale", String(s));
        body.style.setProperty("--dx-bio-w", w + "px");
        const r = h?.getBoundingClientRect();
        body.style.setProperty("--dx-att-y", Math.round(r ? attachmentsTop(r, s) : y) + "px");
    }
    else
        for (const v of ["--dx-bio-x", "--dx-bio-y", "--dx-bio-scale", "--dx-bio-w", "--dx-att-y"])
            body.style.removeProperty(v);
    sync();
    Hooks.callAll("dxBiomonitorLayout");
}
/** name / messages of Combat Tools: below the Biomonitor – above it when there is no room below */
function attachmentsTop(r, s) {
    const att = document.getElementById("pneuma-eye-attachments");
    const height = (att?.offsetHeight ?? 0) * s;
    const above = height > 0 && r.bottom + height > window.innerHeight - 4;
    document.body.classList.toggle("dx-bio-att-above", above);
    return above ? Math.max(0, r.top - height) : r.bottom;
}
/** the corner handles follow the Biomonitor (re-created, minimized, hidden …) */
function sync() {
    const h = hud();
    const shown = !!h && h.isConnected && !h.hidden && h.getClientRects().length > 0 && !document.body.classList.contains("dx-bio-hidden");
    if (!shown) {
        frame?.remove();
        return;
    }
    // centred: follow the macro bar (window, sidebar, scale …)
    const layout = current();
    if (layout?.centre && fit(layout).x + "px" !== document.body.style.getPropertyValue("--dx-bio-x"))
        return void apply();
    if (!frame) {
        frame = document.createElement("div");
        frame.id = "dx-bio-frame";
        for (const corner of ["nw", "ne", "sw", "se"]) {
            const handle = document.createElement("div");
            handle.className = `dx-bio-corner is-${corner}`;
            handle.dataset.corner = corner;
            handle.title = "Drag to resize the Biomonitor (50–120 %) · double-click: back to its corner and 100 %";
            handle.addEventListener("pointerdown", (event) => startResize(event, corner));
            handle.addEventListener("dblclick", (event) => { event.preventDefault(); event.stopPropagation(); void reset(); });
            frame.append(handle);
        }
        // save / load – like the combat bar
        const tools = document.createElement("div");
        tools.className = "dx-bio-tools";
        const button = (action, icon, run) => {
            const b = document.createElement("button");
            b.type = "button";
            b.dataset.action = action;
            b.innerHTML = `<i class="fas ${icon}"></i>`;
            b.addEventListener("pointerdown", (event) => event.stopPropagation());
            b.addEventListener("click", (event) => { event.preventDefault(); event.stopPropagation(); void run(); });
            return b;
        };
        tools.append(button("save", "fa-floppy-disk", saveSlot), button("load", "fa-arrow-rotate-left", loadSlot), button("centre", "fa-arrows-left-right-to-line", centreOnMacros));
        frame.append(tools);
    }
    const slot = savedSlot();
    const save = frame.querySelector('[data-action="save"]'), load = frame.querySelector('[data-action="load"]');
    save.title = "Save position & size of the Biomonitor";
    load.title = slot ? `Back to the saved position & size (${Math.round(slot.scale * 100)} %)` : "No position & size saved yet";
    load.disabled = !slot;
    const centre = frame.querySelector('[data-action="centre"]');
    centre.title = "Centre horizontally on the macro bar";
    centre.setAttribute("aria-pressed", String(!!layout?.centre));
    if (!frame.isConnected)
        document.body.append(frame);
    const r = h.getBoundingClientRect();
    Object.assign(frame.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
    placeTools(h, r);
    // the name / messages below follow the scaled Biomonitor
    if (document.body.classList.contains("dx-bio-custom"))
        document.body.style.setProperty("--dx-att-y", Math.round(attachmentsTop(r, current()?.scale ?? 1)) + "px");
}
/** save / load: right-aligned in the Vitals column on the line of the word "Vitals" (scaled with the Biomonitor);
 *  no Vitals column (minimized): top left */
function placeTools(h, r) {
    const tools = frame?.querySelector(".dx-bio-tools");
    if (!tools)
        return;
    const s = bioScale();
    const column = h.querySelector(".pneuma-eye-vitals"), label = column?.querySelector(".pneuma-eye-medical-label");
    tools.style.transform = s !== 1 ? `scale(${s})` : "";
    if (column && label) {
        const c = column.getBoundingClientRect(), l = label.getBoundingClientRect();
        // the column has a border on the right and some padding – stay inside it
        const right = r.right - c.right + 10 * s;
        tools.style.right = right + "px";
        tools.style.left = "auto";
        tools.style.top = Math.max(0, l.top - r.top + (l.height - 18 * s) / 2) + "px";
    }
    else {
        tools.style.right = "auto";
        tools.style.left = "6px";
        tools.style.top = "3px";
    }
}
/** the slot of the save button ({x, y, scale}) */
function savedSlot() {
    try {
        return valid(game.settings.get(MODULE, "biomonitorSavedLayout"));
    }
    catch {
        return null;
    }
}
async function saveSlot() {
    const h = hud();
    if (!h)
        return;
    const r = h.getBoundingClientRect();
    const value = clean({ x: r.left, y: r.top, scale: bioScale(), centre: !!bioLayout()?.centre });
    await game.settings.set(MODULE, "biomonitorSavedLayout", value);
    ui.notifications.info(`Biomonitor position & size saved (${Math.round(value.scale * 100)} %).`);
}
async function loadSlot() {
    const slot = savedSlot();
    if (!slot)
        return void ui.notifications.warn("No Biomonitor position & size saved yet.");
    await save(slot);
}
async function centreOnMacros() {
    const r = hud()?.getBoundingClientRect();
    if (r)
        await save(clean({ x: r.left, y: r.top, scale: bioScale(), centre: true }));
}
async function reset() {
    live = null;
    await game.settings.set(MODULE, "biomonitorLayout", null);
    ui.notifications.info("Biomonitor back to its corner and 100 %.");
}
async function save(layout) {
    live = null;
    await game.settings.set(MODULE, "biomonitorLayout", layout);
}
/** drag at any free spot of the Biomonitor */
function startDrag(event) {
    const h = hud();
    if (busy || event.button !== 0 || !h || !h.contains(event.target))
        return;
    if (event.target.closest("button, a, input, select, textarea, label, [role=button], [data-action], .pneuma-eye-condition, .pneuma-eye-button"))
        return;
    const r = h.getBoundingClientRect(), sx = event.clientX, sy = event.clientY;
    const start = { x: r.left, y: r.top, scale: bioLayout()?.scale ?? 1 };
    let moved = false;
    const move = (e) => {
        const dx = e.clientX - sx, dy = e.clientY - sy;
        if (!moved && Math.hypot(dx, dy) < THRESHOLD)
            return;
        if (!moved) {
            moved = busy = true;
            document.body.classList.add("dx-bio-dragging");
        }
        live = fit({ x: start.x + dx, y: start.y + dy, scale: start.scale });
        apply();
    };
    const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        document.body.classList.remove("dx-bio-dragging");
        busy = false;
        if (moved && live)
            void save(clean(live));
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
}
/** drag a corner: the opposite corner stays where it is */
function startResize(event, corner) {
    const h = hud();
    if (event.button !== 0 || !h)
        return;
    event.preventDefault();
    event.stopPropagation();
    busy = true;
    const r = h.getBoundingClientRect(), base = bioLayout()?.scale ?? 1, centre = !!bioLayout()?.centre;
    const w0 = r.width / base, h0 = r.height / base; // unscaled size
    const sx = event.clientX;
    const right = r.right, bottom = r.bottom;
    const west = corner.includes("w"), north = corner.includes("n");
    document.body.classList.add("dx-bio-dragging");
    const move = (e) => {
        const dx = (e.clientX - sx) * (west ? -1 : 1);
        const scale = clamp((r.width + dx) / w0);
        const x = west ? right - w0 * scale : r.left;
        const y = north ? bottom - h0 * scale : r.top;
        live = { x, y, scale, centre };
        apply();
    };
    const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        document.body.classList.remove("dx-bio-dragging");
        busy = false;
        if (live)
            void save(clean(live));
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
}
/** the position inside the window: the whole (scaled) Biomonitor stays visible */
function fit(l) {
    const h = hud(), s = clamp(Number(l.scale) || 1);
    const w = (h?.offsetWidth ?? 600) * s, ht = (h?.offsetHeight ?? 150) * s;
    const x = l.centre ? macroBarCentre() - w / 2 : l.x;
    return {
        x: Math.round(Math.min(Math.max(0, x), Math.max(0, window.innerWidth - w))),
        y: Math.round(Math.min(Math.max(0, l.y), Math.max(0, window.innerHeight - ht))),
        scale: s, centre: !!l.centre,
    };
}
const clean = (l) => { const f = fit(l); return { x: f.x, y: f.y, scale: Math.round(f.scale * 100) / 100, centre: f.centre }; };
