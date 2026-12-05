// Combat HUD dX – scene navigation by folder (v1.0.31 · v1.0.33, GM only)
// A drop-down at the left of Foundry's scene navigation: "All scenes" or one or more folders of the Scenes tab
// (several at once, the drop-down stays open while you tick them). With folders chosen, the navigation shows the
// scenes of these folders (sub-folders too, in the order of the Scenes tab) – plus the active / viewed scene.
// The choice is kept per GM client. Players' navigation is not touched.
const MODULE = "pneuma-combat-hud-dx";
const SETTING = "sceneNavFolders";
const enabled = () => { try {
    return !!game.user?.isGM && game.settings.get(MODULE, "sceneNavByFolder") !== false;
}
catch {
    return false;
} };
const bySort = (a, b) => (a.sort ?? 0) - (b.sort ?? 0) || String(a.name).localeCompare(String(b.name), undefined, { numeric: true, sensitivity: "base" });
const sceneFolders = () => Array.from(game.folders ?? []).filter(f => f.type === "Scene");
/** the folders of the Scenes tab as a tree, in its order: [{folder, depth}] */
function folderTree() {
    const all = sceneFolders(), out = [];
    const walk = (parentId, depth) => {
        for (const f of all.filter(x => (x.folder?.id ?? null) === parentId).sort(bySort)) {
            out.push({ folder: f, depth });
            walk(f.id, depth + 1);
        }
    };
    walk(null, 0);
    return out;
}
/** the chosen folders that still exist */
function chosen() {
    if (!enabled())
        return [];
    let ids = [];
    try {
        ids = JSON.parse(game.settings.get(MODULE, SETTING) || "[]");
    }
    catch { }
    return Array.isArray(ids) ? ids.filter(id => game.folders?.get(id)) : [];
}
/** v1.0.36: "All scenes" can be ticked together with folders (on its own: Foundry's normal navigation) */
const showAll = () => { try {
    return game.settings.get(MODULE, "sceneNavAll") !== false;
}
catch {
    return true;
} };
const save = (ids) => game.settings.set(MODULE, SETTING, JSON.stringify(ids));
/** a scene inside one of the folders (sub-folders too) */
const inFolders = (doc, ids) => { for (let f = doc.folder; f; f = f.folder)
    if (ids.includes(f.id))
        return true; return false; };
/** the scenes of the chosen folders in the order of the Scenes tab */
function folderScenes(ids) {
    const order = new Map(folderTree().map((e, i) => [e.folder.id, i]));
    return Array.from(game.scenes ?? []).filter(s => inFolders(s, ids))
        .sort((a, b) => (order.get(a.folder?.id) ?? 0) - (order.get(b.folder?.id) ?? 0) || bySort(a, b));
}
export function registerSceneNav() {
    game.settings.register(MODULE, "sceneNavByFolder", {
        name: "Scene navigation: folder drop-down",
        hint: "GM: a drop-down at the left of the scene navigation – \"All scenes\" or one or more folders of the Scenes tab. The navigation then shows only the scenes of these folders (sub-folders too); the active scene always stays. Players are not affected.",
        scope: "world", config: true, type: Boolean, default: true, onChange: () => ui.nav?.render(),
    });
    game.settings.register(MODULE, SETTING, { scope: "client", config: false, type: String, default: "[]", onChange: () => ui.nav?.render() });
    // v1.0.37: patched right away (init) – the first drawing of the navigation already uses the folders. A render
    // asked for while Foundry is still drawing the bar is dropped, so it is asked again once everything has loaded.
    patchScenes();
    const refresh = () => { if (enabled())
        ui.nav?.render(); };
    Hooks.once("ready", () => {
        if (!game.user?.isGM)
            return;
        document.addEventListener("pointermove", dragMove, { passive: true });
        document.addEventListener("pointerup", dragEnd, true);
        document.addEventListener("pointercancel", dragEnd, true);
        refresh();
        setTimeout(refresh, 750);
        setTimeout(refresh, 2500);
    });
    Hooks.once("canvasReady", () => setTimeout(refresh, 100));
    game.settings.register(MODULE, "sceneNavAll", { scope: "client", config: false, type: Boolean, default: true, onChange: () => ui.nav?.render() });
    game.settings.register(MODULE, "sceneNavLocked", { scope: "client", config: false, type: Boolean, default: true, onChange: () => ui.nav?.render() });
    Hooks.on("renderSceneNavigation", (_app, html) => { const root = html?.[0] ?? html; addButton(root); addLock(root); });
    for (const hook of ["createScene", "updateScene", "deleteScene", "createFolder", "updateFolder", "deleteFolder"])
        Hooks.on(hook, (doc) => {
            if (!enabled() || (hook.endsWith("Folder") && doc?.type !== "Scene"))
                return;
            if (hook.endsWith("Folder") && panel)
                fillPanel();
            if (chosen().length)
                ui.nav?.render();
        });
}
/** the navigation's scene list: with folders chosen, their scenes (+ the active / viewed one) */
function patchScenes() {
    const proto = (CONFIG.ui?.nav ?? globalThis.SceneNavigation)?.prototype;
    let desc, p = proto;
    while (p && !desc) {
        desc = Object.getOwnPropertyDescriptor(p, "scenes");
        p = Object.getPrototypeOf(p);
    }
    if (!desc?.get || proto.__dxScenes)
        return;
    proto.__dxScenes = true;
    Object.defineProperty(proto, "scenes", {
        configurable: true,
        get() {
            const original = desc.get.call(this);
            const ids = chosen();
            if (!ids.length)
                return original;
            // v1.0.33: Foundry's own navigation order (as dragged in the bar) – scenes not in the navigation after them
            // in the order of the Scenes tab; the active / viewed scene sits at its normal place
            const list = folderScenes(ids);
            // v1.0.36: "All scenes" ticked too – every scene with "Show in Navigation" plus the folders' scenes
            for (const s of original)
                if ((showAll() || s.active || s.isView) && !list.includes(s))
                    list.push(s);
            // v1.0.35: a scene not in the navigation that was moved by hand (lock open) keeps its place too
            const tab = new Map(list.map((s, i) => [s, i]));
            return list.sort((a, b) => Number(placed(b)) - Number(placed(a))
                || (placed(a) ? (a.navOrder ?? 0) - (b.navOrder ?? 0) : 0) || tab.get(a) - tab.get(b));
        },
    });
}
/** in the navigation, or moved there by hand: sorted by navOrder (v1.0.34: active / viewed don't count – fixed places) */
const placed = (s) => !!(s.navigation || s.getFlag?.(MODULE, "navPlaced"));
let panel = null, button = null;
const _label = () => {
    const ids = chosen();
    if (!ids.length)
        return "All scenes";
    return ids.length === 1 ? game.folders.get(ids[0]).name : `${ids.length} folders`;
};
function addButton(root) {
    if (!root?.querySelector || !enabled())
        return;
    root.querySelector(".dx-nav-folders")?.remove();
    button = document.createElement("button");
    button.type = "button";
    button.className = "dx-nav-folders";
    // icon only, under the navigation toggle – takes no width from the scene list
    const ids = chosen();
    button.classList.toggle("dx-active", ids.length > 0);
    button.title = ids.length ? `Scene navigation: ${showAll() ? "all scenes + " : ""}${ids.map(id => game.folders.get(id).name).join(", ")}` : "Scene navigation: all scenes – click to show only some folders of the Scenes tab";
    button.innerHTML = `<i class="fas ${ids.length ? "fa-folder-open" : "fa-folder"}"></i>${ids.length ? `<span class="dx-nav-badge">${ids.length}</span>` : ""}`;
    for (const type of ["mousedown", "pointerdown", "dragstart"])
        button.addEventListener(type, ev => ev.stopPropagation());
    button.addEventListener("click", ev => { ev.preventDefault(); ev.stopPropagation(); panel ? closePanel() : openPanel(); });
    const toggle = root.querySelector("#nav-toggle");
    if (toggle)
        toggle.after(button);
    else
        root.prepend(button);
    if (toggle) {
        button.style.left = `${toggle.offsetLeft}px`;
        button.style.top = `${toggle.offsetTop + toggle.offsetHeight + 4}px`;
        button.style.width = `${toggle.offsetWidth || 32}px`;
        button.style.height = `${toggle.offsetHeight || 32}px`;
    }
    if (panel)
        place();
}
/** the panel lives in <body>, so it stays open while the navigation re-renders */
function openPanel() {
    panel = document.createElement("div");
    panel.className = "dx-nav-folder-panel";
    for (const type of ["mousedown", "pointerdown", "click", "wheel"])
        panel.addEventListener(type, ev => ev.stopPropagation());
    document.body.append(panel);
    fillPanel();
    place();
    setTimeout(() => document.addEventListener("pointerdown", outside, true));
}
function closePanel() {
    panel?.remove();
    panel = null;
    document.removeEventListener("pointerdown", outside, true);
}
const outside = (ev) => { if (!panel?.contains(ev.target) && !button?.contains(ev.target))
    closePanel(); };
function place() {
    if (!panel || !button?.isConnected)
        return;
    const r = button.getBoundingClientRect();
    panel.style.left = `${Math.round(r.left)}px`;
    panel.style.top = `${Math.round(r.bottom + 4)}px`;
    panel.style.maxHeight = `${Math.max(120, window.innerHeight - r.bottom - 24)}px`;
}
function fillPanel() {
    if (!panel)
        return;
    const ids = chosen(), tree = folderTree();
    const scroll = panel.scrollTop;
    const esc = (s) => foundry.utils.escapeHTML?.(s) ?? s;
    const count = (id) => Array.from(game.scenes ?? []).filter(s => inFolders(s, [id])).length;
    panel.innerHTML = `<label class="dx-nav-all"><input type="checkbox" data-all${!ids.length || showAll() ? " checked" : ""}> All scenes <span class="dx-nav-count">Show in Navigation</span></label>`
        + (tree.length ? tree.map(({ folder, depth }) => `<label style="padding-left:${8 + depth * 16}px"${folder.color ? ` data-color` : ""}>`
            + `<input type="checkbox" data-folder="${folder.id}"${ids.includes(folder.id) ? " checked" : ""}>`
            + `<i class="fas fa-folder"${folder.color ? ` style="color:${folder.color}"` : ""}></i> ${esc(folder.name)} <span class="dx-nav-count">${count(folder.id)}</span></label>`).join("")
            : `<div class="dx-nav-empty">No folders in the Scenes tab</div>`);
    panel.scrollTop = scroll;
    // without a folder "All scenes" stays ticked (nothing to show otherwise)
    panel.querySelector("[data-all]").addEventListener("change", (ev) => void game.settings.set(MODULE, "sceneNavAll", ev.target.checked).then(fillPanel));
    for (const box of panel.querySelectorAll("[data-folder]"))
        box.addEventListener("change", () => {
            const next = new Set(chosen());
            box.checked ? next.add(box.dataset.folder) : next.delete(box.dataset.folder);
            // the last folder unticked: back to "All scenes"
            void (next.size ? Promise.resolve() : game.settings.set(MODULE, "sceneNavAll", true)).then(() => save([...next])).then(fillPanel);
        });
}

// v1.0.35: lock below the navigation toggle – open: drag the scene cards freely (smooth, live), closed: nothing moves
const locked = () => { try {
    return game.settings.get(MODULE, "sceneNavLocked") !== false;
}
catch {
    return true;
} };
function addLock(root) {
    if (!root?.querySelector || !game.user?.isGM)
        return;
    root.querySelector(".dx-nav-lock")?.remove();
    const toggle = root.querySelector("#nav-toggle"), above = root.querySelector(".dx-nav-folders") ?? toggle;
    const lock = document.createElement("button");
    lock.type = "button";
    lock.className = `dx-nav-lock${locked() ? "" : " dx-open"}`;
    lock.title = locked() ? "Scene cards locked – click to unlock and arrange them by dragging" : "Scene cards unlocked – drag them to arrange them, click to lock";
    lock.innerHTML = `<i class="fas ${locked() ? "fa-lock" : "fa-lock-open"}"></i>`;
    for (const type of ["mousedown", "pointerdown", "dragstart"])
        lock.addEventListener(type, ev => ev.stopPropagation());
    lock.addEventListener("click", ev => { ev.preventDefault(); ev.stopPropagation(); void game.settings.set(MODULE, "sceneNavLocked", !locked()); });
    (above ?? root.firstChild)?.after?.(lock) ?? root.prepend(lock);
    if (above) {
        lock.style.left = `${above.offsetLeft}px`;
        lock.style.top = `${above.offsetTop + above.offsetHeight + 4}px`;
        lock.style.width = `${toggle?.offsetWidth || 32}px`;
        lock.style.height = `${toggle?.offsetHeight || 32}px`;
    }
    // Foundry's own (HTML) dragging of the cards is off – ours replaces it
    for (const li of root.querySelectorAll("li.scene")) {
        li.draggable = false;
        li.classList.toggle("dx-movable", !locked());
        li.addEventListener("pointerdown", ev => dragStart(ev, li));
        li.addEventListener("dragstart", ev => { ev.preventDefault(); ev.stopPropagation(); }, true);
    }
}
let drag = null;
function dragStart(ev, li) {
    if (locked() || ev.button !== 0 || drag)
        return;
    drag = { li, list: li.parentElement, x: ev.clientX, y: ev.clientY, started: false, id: ev.pointerId };
}
/** FLIP: the other cards glide to their new places */
function animateMove(list, change) {
    const cards = Array.from(list.querySelectorAll("li.scene")).filter(c => c !== drag.li);
    const before = new Map(cards.map(c => [c, c.getBoundingClientRect()]));
    change();
    for (const c of cards) {
        const a = before.get(c), b = c.getBoundingClientRect();
        const dx = a.left - b.left, dy = a.top - b.top;
        if (!dx && !dy)
            continue;
        c.style.transition = "none";
        c.style.transform = `translate(${dx}px, ${dy}px)`;
        requestAnimationFrame(() => { c.style.transition = "transform 140ms ease-out"; c.style.transform = ""; });
    }
}
function follow(ev) {
    // the dragged card sits on the pointer: its layout place minus the offset
    const li = drag.li;
    li.style.transform = "";
    const r = li.getBoundingClientRect();
    li.style.transform = `translate(${ev.clientX - drag.grabX - r.left}px, ${ev.clientY - drag.grabY - r.top}px)`;
}
function dragMove(ev) {
    if (!drag || ev.pointerId !== drag.id)
        return;
    if (!drag.started) {
        if (Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) < 5)
            return;
        const r = drag.li.getBoundingClientRect();
        drag.started = true;
        drag.grabX = drag.x - r.left;
        drag.grabY = drag.y - r.top;
        drag.li.classList.add("dx-dragging");
        document.body.classList.add("dx-nav-dragging");
    }
    // the card under the pointer: the dragged one goes before / after it
    const others = Array.from(drag.list.querySelectorAll("li.scene")).filter(c => c !== drag.li);
    const over = others.find(c => { const r = c.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom; });
    if (over) {
        const r = over.getBoundingClientRect(), after = ev.clientX > r.left + r.width / 2;
        const target = after ? over.nextElementSibling : over;
        if (target !== drag.li && (after ? over.nextElementSibling !== drag.li : over.previousElementSibling !== drag.li))
            animateMove(drag.list, () => drag.list.insertBefore(drag.li, target));
    }
    follow(ev);
}
function dragEnd(ev) {
    if (!drag || (ev.pointerId !== undefined && ev.pointerId !== drag.id))
        return;
    const { li, list, started } = drag;
    drag = null;
    if (!started)
        return;
    // no click (= view the scene) after a drag
    const eat = (e) => { e.stopPropagation(); e.preventDefault(); };
    window.addEventListener("click", eat, { capture: true, once: true });
    setTimeout(() => window.removeEventListener("click", eat, true), 50);
    document.body.classList.remove("dx-nav-dragging");
    // glide into the new place
    const r = li.getBoundingClientRect();
    li.style.transition = "transform 120ms ease-out";
    li.style.transform = "";
    li.classList.remove("dx-dragging");
    void r;
    const ids = Array.from(list.querySelectorAll("li.scene")).map(c => c.dataset.sceneId).filter(Boolean);
    setTimeout(() => void saveOrder(ids).catch(error => console.error(MODULE, "scene order", error)), 130);
}
/** the new order: navOrder rising from left to right (only the scenes that need it are changed) */
async function saveOrder(ids) {
    const updates = [];
    let prev = -Infinity;
    for (const id of ids) {
        const s = game.scenes.get(id);
        if (!s)
            continue;
        let val = placed(s) ? (s.navOrder ?? 0) : undefined;
        const update = { _id: id };
        if (val === undefined || val <= prev) {
            val = (prev === -Infinity ? 0 : prev) + 1000;
            update.navOrder = val;
        }
        if (!s.navigation && !s.getFlag(MODULE, "navPlaced"))
            update[`flags.${MODULE}.navPlaced`] = true;
        if (Object.keys(update).length > 1)
            updates.push(update);
        prev = val;
    }
    if (updates.length)
        await Scene.updateDocuments(updates);
    else
        ui.nav?.render();
}
