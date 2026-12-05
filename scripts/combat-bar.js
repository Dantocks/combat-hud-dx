import { tokenPositionOnly } from "./update-path.js";
import { openCombatBarSettings } from "./combat-bar-settings.js";
import { barCombat, barDock, barEntries, barSetting, canEndTurn, layoutShared, DEFAULT_SHARED_LAYOUT, movementMode, MOVEMENT_MODES, pendingBarCombat, publishBarLayout, registerBarMovement, validMode } from "./combat-bar-state.js";
import { requestEndTurn, registerBarTurns } from "./combat-bar-turn.js";
import { showBarStatuses, showBarControls, showBarInitiative, closeBarFlyout, invalidateBarStatuses, leaveBarFlyout, navigateBarEntry } from "./combat-bar-flyout.js";
const MODULE = "pneuma-combat-hud-dx";
const PCT = "pneuma-combattools"; // Pneuma's Combat Tools: movement rules, Players list, End Turn messages
let root;
let observer;
let players = null;
let frame = 0;
let renderKey = "";
let turnPending = false;
let modePending = false;
let hold;
let suppressClick = false;
const report = (error) => ui.notifications.error(error instanceof Error ? error.message : String(error));
// Retain native application nodes and listeners, restoring their original slots on exit.
let bottomDock;
let playersButton;
const nativeSlots = new Map();
let leftColumn;
function restoreBottomDock() {
    document.body.classList.remove("dx-dock-full-width");
    document.body.style.removeProperty("--dx-dock-space");
    for (const [element, slot] of nativeSlots) {
        const current = element.isConnected ? element : document.getElementById(element.id);
        if (current && slot.parentNode)
            slot.replaceWith(current);
        else
            slot.remove();
    }
    nativeSlots.clear();
    if (leftColumn) {
        const { element, minWidth, priority } = leftColumn;
        if (minWidth)
            element.style.setProperty("min-width", minWidth, priority);
        else
            element.style.removeProperty("min-width");
        leftColumn = undefined;
    }
    if (root && bottomDock?.contains(root))
        document.body.append(root);
    bottomDock?.remove();
    bottomDock = undefined;
    playersButton = undefined;
}
function syncBottomDock(enabled, size) {
    if (!enabled) {
        restoreBottomDock();
        return;
    }
    if (!root)
        return;
    if (!bottomDock) {
        // Players contributes to the native left column width. Preserve it before
        // relocating the panel so scene navigation cannot slide over left-side HUDs.
        const column = document.getElementById("ui-left");
        if (column) {
            leftColumn = { element: column, minWidth: column.style.getPropertyValue("min-width"), priority: column.style.getPropertyPriority("min-width") };
            const width = getComputedStyle(column).width;
            if (Number.parseFloat(width) > 0)
                column.style.setProperty("min-width", width);
        }
        bottomDock = document.createElement("div");
        bottomDock.id = "dx-bottom-dock";
        bottomDock.className = "app";
        playersButton = button("", "Players", "players");
        playersButton.setAttribute("aria-controls", "players");
        playersButton.setAttribute("aria-expanded", "false");
        const icon = document.createElement("i");
        icon.className = document.querySelector("#players h3 i")?.className ?? "fas fa-users";
        playersButton.append(icon);
        playersButton.addEventListener("click", () => {
            const open = bottomDock.classList.toggle("players-open");
            playersButton.setAttribute("aria-expanded", String(open));
            if (open) {
                // players-control derives native filtering and the heading from this saved mode.
                void game.settings.set(PCT, "playersMode", "all")
                    .then(() => { ui.players?.render(true); }).catch(report);
            }
        });
        bottomDock.append(playersButton, root);
        document.body.append(bottomDock);
    }
    bottomDock.style.setProperty("--portrait-size", `${size}px`);
    bottomDock.classList.toggle("resize-macros", barSetting("combatBarResizeMacros"));
    for (const [element, slot] of nativeSlots) {
        if (!element.isConnected) {
            nativeSlots.delete(element);
            const replacement = document.getElementById(element.id);
            if (replacement)
                nativeSlots.set(replacement, slot);
            else
                slot.remove();
        }
    }
    for (const id of ["players", "hotbar"]) {
        const element = document.getElementById(id);
        if (!element || element.parentElement === bottomDock)
            continue;
        if (!nativeSlots.has(element)) {
            const slot = document.createComment(`pneuma-${id}-slot`);
            element.before(slot);
            nativeSlots.set(element, slot);
        }
        bottomDock.append(element);
    }
    playersButton.disabled = !document.getElementById("players");
    observer?.observe(bottomDock);
}
function closeDockPlayers() {
    bottomDock?.classList.remove("players-open");
    playersButton?.setAttribute("aria-expanded", "false");
}
function cancelHold() {
    if (hold)
        window.clearTimeout(hold.timer);
    hold = undefined;
}
function position() {
    if (!root)
        return;
    const sidebar = document.getElementById("sidebar")?.getBoundingClientRect();
    const edge = sidebar?.width ? sidebar.left : window.innerWidth;
    const controls = document.getElementById("controls");
    const layers = [];
    for (let node = controls; node; node = node.parentElement) {
        const z = Number.parseInt(getComputedStyle(node).zIndex);
        if (Number.isFinite(z) && z > 0)
            layers.push(z);
    }
    root.style.zIndex = String(layers.length ? Math.max(0, Math.min(...layers) - 1) : 19);
    // GM-Edit: dragged somewhere by this user – stays there (clamped into the window) until "back to the centre"
    const free = freePosition();
    if (free && (root.dataset.dock === "top" || root.dataset.dock === "bottom")) {
        placeFree(free.x, free.y);
        return;
    }
    // GM-Edit: the bar is always centered on the visible canvas, docked at the top or the bottom.
    if (root.dataset.dock === "top" || root.dataset.dock === "bottom") {
        const center = edge / 2;
        const width = Math.min(root.offsetWidth, Math.max(150, edge - 24));
        const left = center - width / 2, right = center + width / 2;
        root.style.maxWidth = Math.max(150, edge - 24) + "px";
        root.style.left = center + "px";
        root.style.right = "auto";
        root.style.transform = "translateX(-50%)";
        const overlaps = (element) => {
            const bounds = element?.getBoundingClientRect();
            if (!element || !bounds || bounds.width <= 0 || bounds.height <= 0 || getComputedStyle(element).visibility === "hidden")
                return;
            return bounds.left < right && bounds.right > left ? bounds : undefined;
        };
        if (root.dataset.dock === "top") {
            let top = 8;
            for (const id of ["navigation", "loading"]) {
                const bounds = overlaps(document.getElementById(id));
                if (bounds && bounds.bottom + 6 > top && bounds.top < window.innerHeight / 2)
                    top = bounds.bottom + 6;
            }
            root.style.top = top + "px";
            root.style.bottom = "auto";
            root.style.maxHeight = Math.max(100, window.innerHeight - top - 8) + "px";
        }
        else {
            let bottom = window.innerHeight - 8;
            for (const element of [document.getElementById("hotbar"), players]) {
                const bounds = overlaps(element);
                if (bounds && bounds.top - 6 < bottom && bounds.top > window.innerHeight / 2)
                    bottom = bounds.top - 6;
            }
            root.style.top = "auto";
            root.style.bottom = (window.innerHeight - bottom) + "px";
            root.style.maxHeight = Math.max(100, bottom - 8) + "px";
        }
        return;
    }
    root.style.removeProperty("transform");
    if (root.dataset.dock === "bottom-docked" && bottomDock) {
        const fullWidth = barSetting("combatBarFullWidth");
        document.body.classList.toggle("dx-dock-full-width", fullWidth);
        bottomDock.style.zIndex = root.style.zIndex;
        bottomDock.style.right = (fullWidth ? 8 : Math.max(8, window.innerWidth - edge + 8)) + "px";
        if (fullWidth)
            document.body.style.setProperty("--dx-dock-space", `${Math.ceil(bottomDock.getBoundingClientRect().height) + 16}px`);
        else
            document.body.style.removeProperty("--dx-dock-space");
        for (const property of ["left", "right", "top", "bottom", "max-height", "max-width"])
            root.style.removeProperty(property);
        positionEndTurn();
        return;
    }
    if (root.dataset.dock === "top-right") {
        root.style.left = "auto";
        root.style.bottom = "auto";
        root.style.top = "8px";
        root.style.right = Math.max(8, window.innerWidth - edge + 8) + "px";
        root.style.maxHeight = Math.max(100, window.innerHeight - 24) + "px";
        root.style.maxWidth = Math.max(150, edge - 24) + "px";
        positionEndTurn();
        return;
    }
    root.style.top = "auto";
    root.style.right = "auto";
    const anchor = players?.getBoundingClientRect();
    const visible = anchor && anchor.width > 0 && anchor.height > 0;
    let top = visible ? anchor.top : window.innerHeight - 12;
    // Horizontal portraits extend over the macro area when Players is collapsed.
    const hotbar = document.getElementById("hotbar");
    const macros = hotbar?.getBoundingClientRect();
    if (root.dataset.orientation === "horizontal" && macros && macros.width > 0 && macros.height > 0
        && getComputedStyle(hotbar).visibility !== "hidden"
        && 15 + root.offsetWidth > macros.left && 15 < macros.right) {
        top = Math.min(top, macros.top);
    }
    root.style.left = "15px";
    root.style.bottom = String(window.innerHeight - top + 6) + "px";
    const mainControls = Array.from(controls?.querySelectorAll(":scope > ol.main-controls > li, :scope > ol > li.scene-control") ?? [])
        .map(button => button.getBoundingClientRect()).filter(bounds => bounds.width > 0 && bounds.height > 0);
    const controlsBottom = mainControls.length ? Math.max(...mainControls.map(bounds => bounds.bottom)) : controls?.getBoundingClientRect().bottom ?? 8;
    root.style.maxHeight = root.dataset.orientation === "vertical"
        ? Math.max(0, top - 6 - controlsBottom - 8) + "px"
        : Math.max(100, top - 16) + "px";
    root.style.maxWidth = `${Math.max(150, (sidebar?.width ? sidebar.left : window.innerWidth) - 30)}px`;
    positionEndTurn();
}
// ---------- GM-Edit: free position (drag like the NET window, button back to the centre) ----------
function freePosition() {
    const value = game.settings.get(MODULE, "combatBarFreePosition");
    return value && Number.isFinite(value.x) && Number.isFinite(value.y) ? { x: value.x, y: value.y } : undefined;
}
function placeFree(x, y) {
    if (!root)
        return { x, y };
    const width = root.offsetWidth, height = root.offsetHeight;
    const left = Math.min(Math.max(0, x), Math.max(0, window.innerWidth - Math.min(width, window.innerWidth)));
    const top = Math.min(Math.max(0, y), Math.max(0, window.innerHeight - Math.min(height, 60)));
    root.style.transform = "none";
    root.style.right = "auto";
    root.style.bottom = "auto";
    root.style.left = left + "px";
    root.style.top = top + "px";
    root.style.maxWidth = Math.max(150, window.innerWidth - 16) + "px";
    root.style.maxHeight = Math.max(100, window.innerHeight - top - 8) + "px";
    return { x: left, y: top };
}
// ---------- resize at the corners: portrait height 64 – 256 px (always 9:16) ----------
const SIZE_MIN = 64, SIZE_MAX = 256;
function portraitHeight() {
    const value = Number(barSetting("combatBarPortraitHeight"));
    return Number.isFinite(value) && value > 0 ? Math.min(SIZE_MAX, Math.max(SIZE_MIN, Math.round(value))) : 196;
}
/** the position & size saved with the floppy button (per user) */
function savedLayout() {
    const v = game.settings.get(MODULE, "combatBarSavedLayout");
    return v && Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.size) ? v : undefined;
}
/** who may resize: everybody, each on his own client (the portrait size is never part of the GM's shared layout) */
const canResize = () => true;
function addResizeHandles() {
    if (!root || !canResize())
        return;
    for (const corner of ["nw", "ne", "sw", "se"]) {
        const handle = document.createElement("div");
        handle.className = `dx-bar-resize is-${corner}`;
        handle.dataset.corner = corner;
        handle.title = `Drag to resize the portraits (${SIZE_MIN}–${SIZE_MAX} px)`;
        handle.addEventListener("pointerdown", (event) => startBarResize(event, corner));
        root.append(handle);
    }
}
function startBarResize(event, corner) {
    if (!root || event.button !== 0)
        return;
    event.preventDefault();
    event.stopPropagation();
    const start = portraitHeight(), sx = event.clientX, sy = event.clientY;
    // dragging away from the bar makes it bigger: down at the bottom corners, up at the top ones (and outwards sideways)
    const vy = corner.startsWith("s") ? 1 : -1, vx = corner.endsWith("e") ? 1 : -1;
    let size = start;
    root.classList.add("is-resizing");
    const move = (e) => {
        const dy = (e.clientY - sy) * vy, dx = (e.clientX - sx) * vx * 16 / 9 / Math.max(1, root.querySelectorAll("li[data-entry-id]").length);
        size = Math.min(SIZE_MAX, Math.max(SIZE_MIN, Math.round(start + (Math.abs(dy) >= Math.abs(dx) ? dy : dx))));
        root.style.setProperty("--bar-h", `${size}px`);
        root.style.setProperty("--bar-w", `${Math.round(size * 9 / 16)}px`);
        root.dataset.size = String(size);
    };
    const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
        root?.classList.remove("is-resizing");
        delete root?.dataset.size;
        if (size !== start)
            void game.settings.set(MODULE, "combatBarPortraitHeight", size).catch(report);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
}
/** drag from the move handle (or an empty spot of the controls row) – saved per user when released */
function startBarDrag(event) {
    if (!root || event.button !== 0)
        return false;
    const target = event.target;
    // any free spot of the bar moves it – not buttons, portraits, flyouts or the resize corners
    if (target.closest("button, a, input, select, textarea, .dx-bar-entry, [data-entry-id], .dx-bar-flyout, .dx-bar-resize, [data-action]") || !root.contains(target))
        return false;
    event.preventDefault();
    const bounds = root.getBoundingClientRect(), dx = event.clientX - bounds.left, dy = event.clientY - bounds.top;
    let moved = false, last = { x: bounds.left, y: bounds.top };
    root.classList.add("is-dragging");
    const move = (e) => {
        if (!moved && Math.hypot(e.clientX - event.clientX, e.clientY - event.clientY) < 3)
            return;
        moved = true;
        last = placeFree(e.clientX - dx, e.clientY - dy);
    };
    const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
        root?.classList.remove("is-dragging");
        if (moved)
            void game.settings.set(MODULE, "combatBarFreePosition", { x: Math.round(last.x), y: Math.round(last.y) }).catch(report);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return true;
}
function positionEndTurn() {
    const end = root?.querySelector(".dx-bar-end");
    const active = root?.querySelector("li.active");
    const list = root?.querySelector("ol");
    if (!end || !active || !list || !root)
        return;
    if (end.closest(".dx-bar-row"))
        return; // GM-Edit: End Turn sits in the controls row.
    const row = active.getBoundingClientRect(), bounds = list.getBoundingClientRect();
    const horizontal = root.dataset.orientation === "horizontal";
    // Only the list's scrolling axis determines visibility. Themes and scrollbars can
    // make the portrait slightly wider/taller than the list on the other axis.
    end.hidden = horizontal ? row.right <= bounds.left || row.left >= bounds.right
        : row.bottom <= bounds.top || row.top >= bounds.bottom;
    const bar = root.getBoundingClientRect();
    const topRight = root.dataset.dock === "top-right";
    const x = horizontal ? row.left + (row.width - 56) / 2 : topRight ? bar.left - 60 : bar.right + 4;
    const y = horizontal ? topRight ? bar.bottom + 4 : bar.top - 28 : row.top + (row.height - 24) / 2;
    // Viewport coordinates keep the control out of app/scroll clipping in themed HUDs.
    end.style.position = "fixed";
    end.style.left = Math.max(4, Math.min(window.innerWidth - 60, x)) + "px";
    end.style.top = Math.max(4, Math.min(window.innerHeight - 28, y)) + "px";
    end.style.right = end.style.bottom = "auto";
}
/** GM-Edit: Roll All / Roll NPCs as icon buttons (Foundry's own tracker icons). */
function rollButtons() {
    return [["roll-all", "Roll All", "fa-users"], ["roll-npcs", "Roll NPCs", "fa-users-cog"]].map(([action, title, icon]) => {
        const control = button("", title, action);
        control.className = "dx-bar-rollicon";
        control.setAttribute("aria-label", title);
        const glyph = document.createElement("i");
        glyph.className = `fas ${icon}`;
        glyph.setAttribute("aria-hidden", "true");
        control.append(glyph);
        return control;
    });
}
function button(text, title, action) {
    const control = document.createElement("button");
    control.type = "button";
    control.textContent = text;
    control.title = title;
    control.setAttribute("aria-label", title);
    control.dataset.action = action;
    return control;
}
function barHealth(entry) {
    const actor = entry.token?.actor ?? entry.combatant?.actor ?? entry.actor;
    if (!actor || !game.user || (!game.user.isGM && !actor.testUserPermission(game.user, "OWNER")))
        return;
    // GM-Edit: Black ICE / Demons show their REZ instead of HP
    if (["blackIce", "demon"].includes(String(actor.type))) {
        const get = (path) => foundry.utils.getProperty(actor, path);
        const rez = get("system.stats.rez") ?? get("system.rez");
        const value = Number(typeof rez === "object" && rez !== null ? rez.value : rez);
        const max = Number(typeof rez === "object" && rez !== null ? (rez.max ?? rez.value) : rez);
        if (Number.isFinite(value) && Number.isFinite(max) && max > 0)
            return { hp: value, max, unit: "REZ" };
        return;
    }
    const hp = Number(foundry.utils.getProperty(actor, "system.derivedStats.hp.value")), max = Number(foundry.utils.getProperty(actor, "system.derivedStats.hp.max"));
    if (Number.isFinite(hp) && Number.isFinite(max) && max > 0)
        return { hp, max, unit: "HP" };
}
/** v1.0.23: the portrait turns red from the bottom up as HP (REZ) go down – same visibility as the health strip
 *  (GM: everybody, players: their own); option "Red damage tint on portraits" */
function updateTint(element, health) {
    const portrait = element.querySelector(".dx-bar-token");
    if (!portrait)
        return;
    let on = true;
    try {
        on = game.settings.get(MODULE, "combatBarDamageTint") !== false;
    }
    catch { /* not registered yet */ }
    const lost = on && health ? Math.max(0, Math.min(100, (1 - Math.max(0, health.hp) / health.max) * 100)) : 0;
    portrait.classList.toggle("dx-damage-tint", lost > 0);
    portrait.style.setProperty("--dx-damage", lost.toFixed(1) + "%");
    // v1.0.25: own colours for characters and for Black ICE / Demons (REZ)
    portrait.style.setProperty("--dx-tint", health?.unit === "REZ" ? tintOf("combatBarTintPresetIce", "combatBarTintColorIce") : tintOf("combatBarTintPreset", "combatBarTintColor"));
}
// v1.0.26: colour presets (or an own colour code)
const TINT_PRESETS = { red: ["Red", "#c00000"], green: ["Green", "#00b050"], blue: ["Blue", "#1e6bff"], purple: ["Purple", "#a020f0"],
    turquoise: ["Turquoise", "#00c8c8"], orange: ["Orange", "#ff7a00"], pink: ["Pink", "#ff4fb4"], custom: ["Own colour code (below)", ""] };
const TINT_DEFAULTS = { combatBarTintColor: "#ff7a00", combatBarTintColorIce: "#a020f0" };
/** settings window: a colour picker next to the two colour code fields (both stay in step) */
function addTintPickers(root) {
    for (const key of ["combatBarTintColor", "combatBarTintColorIce"]) {
        const input = root?.querySelector?.(`input[name="${MODULE}.${key}"]`);
        if (!input || input.dataset.dxPicker)
            continue;
        input.dataset.dxPicker = "1";
        input.placeholder = "#rrggbb";
        const picker = document.createElement("input");
        picker.type = "color";
        picker.style.cssText = "flex:0 0 32px;width:32px;height:28px;padding:0;margin-left:6px;border:1px solid #666;cursor:pointer";
        const valid = (v) => /^#[0-9a-f]{6}$/i.test(String(v).trim());
        picker.value = valid(input.value) ? input.value.trim() : TINT_DEFAULTS[key];
        picker.addEventListener("input", () => { input.value = picker.value; });
        input.addEventListener("input", () => { if (valid(input.value))
            picker.value = input.value.trim(); });
        input.after(picker);
    }
}
function tintOf(presetKey, colorKey) {
    let preset;
    try {
        preset = String(game.settings.get(MODULE, presetKey));
    }
    catch { /* not registered */ }
    return preset && preset !== "custom" && TINT_PRESETS[preset] ? TINT_PRESETS[preset][1] : tintColor(colorKey);
}
/** a colour setting as "#rrggbb" (a ColorField may hand back a Color object) */
function tintColor(key) {
    try {
        const value = game.settings.get(MODULE, key);
        let css = typeof value === "string" ? value.trim() : value?.css ?? (value !== null && value !== undefined ? String(value) : "");
        if (/^[0-9a-f]{6}$/i.test(css))
            css = "#" + css;
        if (/^#[0-9a-f]{3}$/i.test(css))
            css = "#" + css.slice(1).split("").map(c => c + c).join("");
        return /^#[0-9a-f]{6}$/i.test(css) ? css.toLowerCase() : TINT_DEFAULTS[key];
    }
    catch {
        return TINT_DEFAULTS[key];
    }
}
function updateHealth(element, entry) {
    const health = barHealth(entry);
    updateTint(element, health);
    let strip = element.querySelector(".dx-bar-health");
    if (!health) {
        strip?.remove();
        return;
    }
    if (!strip) {
        strip = document.createElement("div");
        strip.className = "dx-bar-health";
        strip.append(document.createElement("span"));
        element.append(strip);
    }
    const { hp, max, unit } = health;
    strip.style.setProperty("--health-fill", Math.max(0, Math.min(100, hp / max * 100)) + "%");
    strip.dataset.state = hp <= 0 ? "zero" : hp < max / 2 ? "serious" : hp < max ? "wounded" : "normal";
    strip.title = hp + " / " + max + " " + unit;
    strip.dataset.unit = unit;
    strip.setAttribute("role", "meter");
    strip.setAttribute("aria-label", unit === "REZ" ? "REZ" : "Hit points");
    strip.setAttribute("aria-valuemin", "0");
    strip.setAttribute("aria-valuemax", String(max));
    strip.setAttribute("aria-valuenow", String(Math.max(0, Math.min(max, hp))));
    strip.setAttribute("aria-valuetext", strip.title);
}
function row(entry) {
    const element = document.createElement("li");
    element.className = "combatant";
    element.dataset.entryId = entry.id;
    element.classList.toggle("active", entry.active);
    element.classList.toggle("is-hidden", entry.hidden);
    element.classList.toggle("defeated", entry.defeated);
    element.classList.toggle("controlled", !!entry.token?.controlled);
    if (entry.active)
        element.setAttribute("aria-current", "step");
    const title = barSetting("combatBarNameOnly") ? entry.name
        : `${entry.name} — click to select; hold to ping; Shift-click to pan; double-click for sheet${game.user?.isGM ? "; Shift-hold to pan players" : ""}`;
    const portrait = button("", title, "token");
    portrait.className = "dx-bar-token";
    portrait.disabled = !entry.token && !entry.combatant?.actor && !entry.actor;
    const img = document.createElement("img");
    img.src = entry.img;
    img.alt = "";
    img.draggable = false;
    img.width = img.height = 40;
    portrait.append(img);
    element.append(portrait);
    // GM-Edit: initiative value in the top right corner of every portrait.
    if (entry.combatant) {
        const value = entry.combatant.initiative;
        const rolled = value !== null && value !== undefined && Number.isFinite(Number(value));
        const ini = document.createElement("span");
        ini.className = "dx-bar-ini" + (rolled ? "" : " is-unrolled");
        ini.textContent = rolled ? String(Number(value)) : "–";
        ini.title = rolled ? `Initiative ${Number(value)}` : "No initiative rolled";
        element.append(ini);
    }
    updateHealth(element, entry);
    if (entry.hidden) {
        const hidden = document.createElement("i");
        hidden.className = "fas fa-eye-slash";
        hidden.title = "Hidden from players";
        hidden.setAttribute("aria-label", hidden.title);
        element.append(hidden);
    }
    return element;
}
async function action(event) {
    const target = event.target.closest("button[data-action]");
    if (!target || target.disabled)
        return;
    event.preventDefault();
    event.stopPropagation();
    if (suppressClick && target.dataset.action === "token") {
        suppressClick = false;
        return;
    }
    if (target.dataset.action === "minimize") {
        await game.settings.set(MODULE, "combatBarMinimized", !game.settings.get(MODULE, "combatBarMinimized"));
        return;
    }
    if (target.dataset.action === "settings") {
        openCombatBarSettings();
        return;
    }
    if (target.dataset.action === "drag-bar")
        return;
    if (target.dataset.action === "save-layout") {
        const b = root?.getBoundingClientRect();
        const free = freePosition();
        const value = { x: Math.round(free?.x ?? b?.left ?? 0), y: Math.round(free?.y ?? b?.top ?? 0), size: portraitHeight() };
        await game.settings.set(MODULE, "combatBarSavedLayout", value);
        ui.notifications.info(`Combat bar position & size saved (${value.size} px).`);
        return;
    }
    if (target.dataset.action === "load-layout") {
        const saved = savedLayout();
        if (!saved)
            return;
        if (canResize() && saved.size !== portraitHeight())
            await game.settings.set(MODULE, "combatBarPortraitHeight", saved.size);
        await game.settings.set(MODULE, "combatBarFreePosition", { x: saved.x, y: saved.y });
        return;
    }
    const combat = barCombat();
    if (target.dataset.action === "token") {
        const id = target.closest("[data-entry-id]")?.dataset.entryId ?? "";
        if (event.shiftKey) {
            await navigateBarEntry(id, "pan");
            return;
        }
        const token = barEntries().find(entry => entry.id === id)?.token;
        if (!canvas.ready || !token?.visible)
            return;
        if (token.isOwner) {
            canvas.tokens.activate();
            token.control({ releaseOthers: true });
        }
        return;
    }
    if (target.dataset.action === "mode") {
        if (!game.user?.isGM || modePending)
            return;
        const mode = validMode(target.dataset.mode);
        if (mode === "combat" && !combat)
            return;
        modePending = true;
        refresh();
        try {
            await game.settings.set(PCT, "combatBarMovement", mode);
        }
        finally {
            modePending = false;
            refresh();
        }
        return;
    }
    if (target.dataset.action === "end-combat") {
        // GM-Edit: end the running or prepared encounter (Foundry asks for confirmation).
        const shown = combat ?? pendingBarCombat();
        if (!game.user?.isGM || !shown)
            return;
        await shown.endCombat();
        return;
    }
    if (target.dataset.action === "roll-all" || target.dataset.action === "roll-npcs") {
        // GM-Edit: initiative rolls straight from the bar, also before the combat has begun.
        const rollCombat = barCombat() ?? pendingBarCombat();
        if (!game.user?.isGM || !rollCombat)
            return;
        if (target.dataset.action === "roll-all")
            await rollCombat.rollAll();
        else
            await rollCombat.rollNPC();
        return;
    }
    if (target.dataset.action === "begin-combat") {
        // GM-Edit: start the prepared encounter straight from the bar.
        const pending = pendingBarCombat();
        if (!game.user?.isGM || !pending || combat || turnPending)
            return;
        turnPending = true;
        refresh();
        try {
            if (!pending.active)
                await pending.activate();
            await pending.startCombat();
        }
        finally {
            turnPending = false;
            refresh();
        }
        return;
    }
    if (!combat || turnPending)
        return;
    // A stale click must never advance a different turn or encounter after a rerender is queued.
    if (root?.dataset.turnKey !== `${combat.id}:${combat.round}:${combat.turn}`)
        return;
    if (target.dataset.action === "end-turn" ? !canEndTurn(combat) : !game.user?.isGM)
        return;
    turnPending = true;
    refresh();
    try {
        if (target.dataset.action === "previous-turn")
            await combat.previousTurn();
        else if (target.dataset.action === "end-turn")
            await requestEndTurn(combat);
        else
            await combat.nextTurn();
    }
    finally {
        turnPending = false;
        refresh();
    }
}
function bind(root) {
    root.addEventListener("click", event => { void action(event).catch(report); });
    root.addEventListener("dblclick", event => {
        const target = event.target.closest("[data-action=token]");
        if (!target)
            return;
        event.preventDefault();
        event.stopPropagation();
        cancelHold();
        const id = target.closest("[data-entry-id]")?.dataset.entryId;
        const entry = barEntries().find(entry => entry.id === id);
        const actor = entry?.actor ?? entry?.combatant?.actor ?? entry?.token?.actor;
        // Same sheet-view permission used by Foundry v12's combat tracker.
        if (actor?.testUserPermission(game.user, "OBSERVER")) {
            closeBarFlyout();
            try {
                actor.sheet?.render(true);
            }
            catch (error) {
                report(error);
            }
        }
    });
    root.addEventListener("pointerdown", event => {
        event.stopPropagation();
        cancelHold();
        suppressClick = false;
        if (startBarDrag(event))
            return; // GM-Edit: move the bar
        const target = event.target.closest("[data-action=token]");
        if (!target || target.disabled || event.button !== 0 || (event.shiftKey && !game.user?.isGM))
            return;
        const pull = event.shiftKey;
        const id = target.closest("[data-entry-id]").dataset.entryId;
        hold = { pointer: event.pointerId, x: event.clientX, y: event.clientY, timer: window.setTimeout(() => {
                hold = undefined;
                suppressClick = true;
                if (game.user?.isGM || game.user?.hasPermission("PING_CANVAS"))
                    void navigateBarEntry(id, pull ? "pull" : "ping").catch(report);
            }, MouseInteractionManager.LONG_PRESS_DURATION_MS) };
    });
    root.addEventListener("pointermove", event => {
        if (hold && Math.hypot(event.clientX - hold.x, event.clientY - hold.y) > 8) {
            cancelHold();
            suppressClick = true;
        }
    });
    root.addEventListener("pointerover", event => {
        const row = event.target.closest("li[data-entry-id]");
        if (row)
            showBarStatuses(root, row);
    });
    root.addEventListener("pointerleave", () => { cancelHold(); leaveBarFlyout(); });
    root.addEventListener("contextmenu", event => {
        event.preventDefault();
        event.stopPropagation();
        cancelHold();
        const row = event.target.closest("li[data-entry-id]");
        if (row)
            void showBarControls(root, row).catch(report);
    });
    root.addEventListener("dragstart", event => event.preventDefault());
}
function render() {
    frame = 0;
    if (!canvas.ready || !barSetting("combatBar")) {
        remove();
        return;
    }
    if (!root) {
        root = document.createElement("nav");
        root.id = "dx-combat-bar";
        root.className = "app";
        root.setAttribute("aria-label", "Combat bar");
        bind(root);
        document.body.append(root);
        observer = new ResizeObserver(position);
        observer.observe(root);
    }
    const anchor = document.getElementById("players");
    if (players !== anchor) {
        observer.disconnect();
        observer.observe(root);
        players = anchor;
        if (players)
            observer.observe(players);
        const left = document.getElementById("ui-left");
        if (left)
            observer.observe(left);
    }
    for (const id of ["sidebar", "hotbar", "controls"]) {
        const element = document.getElementById(id);
        if (element)
            observer.observe(element);
    }
    position();
    const combat = barCombat();
    // GM-Edit: without a running encounter, show a prepared one (tokens toggled into combat).
    const pending = combat ? undefined : pendingBarCombat();
    const entries = barEntries(combat ?? pending);
    const mode = movementMode();
    const endTurn = canEndTurn(combat);
    // GM-Edit: fixed layout – horizontal, centered, 9:16 portraits (110 × 196 px), Top or Bottom.
    // GM-Edit: portrait height 196 / 128 / 96 / 64 px, always 9:16
    const size = portraitHeight();
    const dock = barDock();
    const docked = false;
    const orientation = "horizontal";
    const minimized = game.settings.get(MODULE, "combatBarMinimized");
    syncBottomDock(false, size);
    position();
    const key = JSON.stringify([!!freePosition(), JSON.stringify(savedLayout() ?? null), size, orientation, dock, minimized, barSetting("combatBarNameOnly"), combat?.id, combat?.round, combat?.turn, pending?.id, game.user?.isGM, mode, endTurn, turnPending, modePending,
        entries.map(entry => [entry.id, entry.name, entry.img, entry.active, entry.hidden, entry.defeated, !!entry.token, entry.combatant?.initiative ?? null])]);
    if (key === renderKey) {
        const byId = new Map(entries.map(entry => [entry.id, entry]));
        root.querySelectorAll("li[data-entry-id]").forEach(element => { const entry = byId.get(element.dataset.entryId); if (entry)
            updateHealth(element, entry); });
        return;
    }
    renderKey = key;
    cancelHold();
    closeBarFlyout();
    const scroll = root.querySelector("ol")?.scrollTop ?? 0;
    const scrollLeft = root.querySelector("ol")?.scrollLeft ?? 0;
    const turnKey = combat ? `${combat.id}:${combat.round}:${combat.turn}` : "";
    const revealActive = root.dataset.turnKey !== turnKey || root.classList.contains("is-minimized") && !minimized || root.dataset.orientation !== orientation || root.dataset.dock !== dock;
    root.replaceChildren();
    root.dataset.orientation = orientation;
    root.dataset.dock = dock;
    root.classList.toggle("is-minimized", minimized);
    root.classList.toggle("is-gm", !!game.user?.isGM);
    root.classList.add("dx-bar-centered");
    root.style.setProperty("--bar-h", `${size}px`);
    root.style.setProperty("--bar-w", `${Math.round(size * 9 / 16)}px`);
    root.dataset.portrait = size >= 196 ? "xl" : size >= 128 ? "l" : size >= 96 ? "m" : "s";
    root.style.removeProperty("--portrait-size");
    root.dataset.turnKey = turnKey;
    // GM-Edit: the bar is only visible while tokens are in a (running or prepared) combat.
    root.hidden = !(combat || pending) || !entries.length;
    addResizeHandles();
    const toolbar = document.createElement("div");
    toolbar.className = "dx-bar-display";
    const collapse = button(minimized ? "+" : "−", minimized ? "Restore combat bar" : "Minimize combat bar", "minimize");
    collapse.setAttribute("aria-expanded", String(!minimized));
    if (!docked)
        toolbar.append(collapse);
    // GM-Edit: move handle – and "back to the centre" while the bar is placed freely
    const icon = (b, name) => { const i = document.createElement("i"); i.className = `fas ${name}`; i.setAttribute("aria-hidden", "true"); b.append(i); return b; };
    if (dock === "top" || dock === "bottom") {
        // save the current position & portrait size – and go back to them
        toolbar.append(icon(button("", "Save position & size of the combat bar", "save-layout"), "fa-floppy-disk"));
        const saved = savedLayout();
        const load = icon(button("", saved ? `Back to the saved position & size (${saved.size} px)` : "No position & size saved yet", "load-layout"), "fa-arrow-rotate-left");
        load.disabled = !saved;
        toolbar.append(load);
    }
    const settings = button("", "Combat Bar settings", "settings");
    const gear = document.createElement("i");
    gear.className = "fas fa-cog";
    gear.setAttribute("aria-hidden", "true");
    settings.append(gear);
    toolbar.append(settings);
    // GM-Edit: every control sits in one horizontal row – above the portraits (Bottom) or below them (Top).
    const controlsRow = document.createElement("div");
    controlsRow.className = "dx-bar-row";
    controlsRow.append(toolbar);
    root.append(controlsRow);
    if (minimized && combat) {
        // GM-Edit: minimized bar still shows the turn arrows and the current round.
        const header = document.createElement("header");
        if (game.user?.isGM) {
            const previous = button("←", "Previous turn", "previous-turn");
            const next = button("→", "Next turn", "next-turn");
            previous.disabled = next.disabled = turnPending;
            header.append(previous, next);
        }
        const round = document.createElement("span");
        round.textContent = `R ${combat.round}`;
        round.title = `Round ${combat.round}`;
        header.append(round);
        controlsRow.append(header);
    }
    if (!minimized) {
        if (combat) {
            const header = document.createElement("header");
            if (game.user?.isGM) {
                const previous = button("←", "Previous turn", "previous-turn");
                const next = button("→", "Next turn", "next-turn");
                previous.disabled = next.disabled = turnPending;
                header.append(previous, next);
            }
            const round = document.createElement("span");
            round.textContent = `R ${combat.round}`;
            round.title = `Round ${combat.round}`;
            if (game.user?.isGM) {
                round.tabIndex = 0;
                round.setAttribute("aria-label", `Round ${combat.round}: initiative controls`);
                round.addEventListener("pointerenter", () => void showBarInitiative(root, round).catch(report));
                round.addEventListener("focus", () => void showBarInitiative(root, round).catch(report));
            }
            header.append(round);
            if (game.user?.isGM) {
                const end = button("End Combat", "End Combat", "end-combat");
                end.className = "dx-bar-endcombat";
                header.append(end);
            }
            controlsRow.append(header);
        }
        else if (pending) {
            // GM-Edit: prepared encounter – combatants are visible, the GM can begin the fight here.
            const header = document.createElement("header");
            if (game.user?.isGM) {
                const begin = button("Begin Combat", "Begin Combat", "begin-combat");
                begin.className = "dx-bar-begin";
                begin.disabled = turnPending;
                const end = button("End Combat", "End Combat", "end-combat");
                end.className = "dx-bar-endcombat";
                header.append(...rollButtons(), begin, end);
            }
            else {
                const waiting = document.createElement("span");
                waiting.textContent = "Not started";
                waiting.title = "The GM has not started this combat yet";
                header.append(waiting);
            }
            controlsRow.append(header);
        }
        const list = document.createElement("ol");
        list.setAttribute("aria-label", combat || pending ? "Combatants" : "Player characters");
        // GM-Edit: portraits in turn order from the active combatant on; a thick white line marks the end
        // of the round – left of it acts in this round, right of it only in the next round.
        let shown = entries, split = -1;
        if (combat?.started && Number.isInteger(combat.turn)) {
            const turnIndex = entry => combat.turns.findIndex(c => c.id === entry.id);
            const now = entries.filter(entry => turnIndex(entry) >= combat.turn);
            const next = entries.filter(entry => turnIndex(entry) < combat.turn);
            shown = [...now, ...next];
            split = now.length;
        }
        const roundEnd = () => {
            const line = document.createElement("li");
            line.className = "dx-bar-roundend";
            line.setAttribute("aria-hidden", "true");
            line.title = `End of round ${combat.round} – right of this line: round ${combat.round + 1}`;
            return line;
        };
        shown.forEach((entry, index) => {
            if (index === split)
                list.append(roundEnd());
            list.append(row(entry));
        });
        if (split === shown.length && split > 0)
            list.append(roundEnd());
        list.addEventListener("wheel", event => {
            if (root?.dataset.orientation === "horizontal" && list.scrollWidth > list.clientWidth && event.deltaY && !event.ctrlKey) {
                event.preventDefault();
                list.scrollLeft += event.deltaY;
            }
        }, { passive: false });
        list.addEventListener("scroll", () => { positionEndTurn(); closeBarFlyout(); });
        root.append(list);
        list.scrollTop = scroll;
        list.scrollLeft = scrollLeft;
        root.hidden = !(combat || pending) || !entries.length;
        if (endTurn && entries.some(entry => entry.active)) {
            const end = button("End Turn", "End Turn", "end-turn");
            end.className = "dx-bar-end";
            end.disabled = turnPending;
            // GM-Edit: End Turn next to End Combat, in the controls row.
            const endCombat = controlsRow.querySelector(".dx-bar-endcombat");
            if (endCombat)
                endCombat.before(end);
            else
                controlsRow.append(end);
        }
    }
    if (game.user?.isGM) {
        const footer = document.createElement("footer");
        footer.setAttribute("aria-label", "Player movement");
        for (const [value, label] of Object.entries(MOVEMENT_MODES)) {
            const control = button("", label, "mode");
            const icon = document.createElement("i");
            icon.className = `fas ${{ default: "fa-person-walking", none: "fa-hand", combat: "fa-hourglass-half", free: "fa-person-running" }[value]}`;
            icon.setAttribute("aria-hidden", "true");
            control.append(icon);
            control.dataset.mode = value;
            control.setAttribute("aria-pressed", String(value === mode));
            control.disabled = modePending || (value === "combat" && !combat);
            footer.append(control);
        }
        controlsRow.append(footer);
    }
    position();
    if (revealActive && !minimized) {
        const list = root.querySelector("ol"), active = list?.querySelector("li.active");
        if (list && active) {
            const bounds = list.getBoundingClientRect(), row = active.getBoundingClientRect();
            if (orientation === "horizontal") {
                if (row.left < bounds.left || row.right > bounds.right)
                    list.scrollLeft += row.left - bounds.left - (bounds.width - row.width) / 2;
            }
            else if (row.top < bounds.top || row.bottom > bounds.bottom)
                list.scrollTop += row.top - bounds.top - (bounds.height - row.height) / 2;
        }
    }
    position();
}
function refresh() { if (!frame)
    frame = requestAnimationFrame(render); }
function remove() {
    cancelHold();
    closeBarFlyout();
    observer?.disconnect();
    observer = undefined;
    restoreBottomDock();
    root?.remove();
    root = undefined;
    players = null;
    renderKey = "";
}
/** GM-Edit: when a combat starts, the combatant with the highest initiative acts first and its token is selected. */
async function onCombatStarted(combat) {
    // Only one GM corrects the turn; fall back to the first active GM if Foundry reports none.
    const gm = game.users?.activeGM ?? game.users?.find(user => user.active && user.isGM);
    const primary = !!game.user?.isGM && gm?.id === game.user?.id;
    const rolled = combat.turns.filter(c => c.initiative !== null && c.initiative !== undefined && Number.isFinite(Number(c.initiative)));
    if (rolled.length < combat.combatants.size)
        awaitingRolls.add(combat.id);
    if (primary && rolled.length) {
        const best = rolled.reduce((a, b) => Number(b.initiative) > Number(a.initiative) ? b : a);
        const index = combat.turns.findIndex(c => c.id === best.id);
        if (index >= 0 && index !== combat.turn)
            await combat.update({ turn: index });
    }
    // Give the GM's turn correction time to arrive on every client before selecting.
    window.setTimeout(() => {
        const token = combat.combatant?.token?.object;
        if (!canvas.ready || !token || token.document.parent?.id !== canvas.scene?.id || !token.isOwner)
            return;
        canvas.tokens.activate();
        token.control({ releaseOthers: true });
        refresh();
    }, 400);
}
/** GM-Edit: combats started before everybody had rolled – the first turn still follows the rolls. */
const awaitingRolls = new Set();
const rolledCombatants = (combat) => combat.combatants.filter(c => c.initiative !== null && c.initiative !== undefined && Number.isFinite(Number(c.initiative)));
function highestInitiative(combat) {
    const rolled = rolledCombatants(combat);
    if (!rolled.length)
        return;
    // Ties follow the tracker order (Foundry sorts the turns with its own tie breakers).
    const order = combat.turns.map(c => c.id);
    return rolled.reduce((a, b) => Number(b.initiative) > Number(a.initiative)
        || Number(b.initiative) === Number(a.initiative) && order.indexOf(b.id) >= 0 && order.indexOf(b.id) < order.indexOf(a.id) ? b : a);
}
function primaryGM() {
    const gm = game.users?.activeGM ?? game.users?.find(user => user.active && user.isGM);
    return !!game.user?.isGM && gm?.id === game.user?.id;
}
function selectCombatant(combatant) {
    const token = combatant?.token?.object;
    if (!canvas.ready || !token || token.document.parent?.id !== canvas.scene?.id || !token.isOwner)
        return;
    canvas.tokens.activate();
    token.control({ releaseOthers: true });
    refresh();
}
/** GM-Edit: after every initiative roll, the token with the highest initiative is selected. */
async function onInitiativeRolled(combat) {
    if (!game.combats?.has(combat.id))
        return;
    if (combat.started && !awaitingRolls.has(combat.id))
        return; // running fight: the active turn stays in charge
    const best = highestInitiative(combat);
    if (!best)
        return;
    if (combat.started) {
        if (combat.round !== 1) {
            awaitingRolls.delete(combat.id);
            return;
        }
        const index = combat.turns.findIndex(c => c.id === best.id);
        if (primaryGM() && index >= 0 && index !== combat.turn)
            await combat.update({ turn: index });
        if (rolledCombatants(combat).length >= combat.combatants.size)
            awaitingRolls.delete(combat.id);
        window.setTimeout(() => selectCombatant(best), 400);
        return;
    }
    selectCombatant(best);
}
export function registerCombatBar() {
    registerBarMovement(refresh);
    registerBarTurns();
    const layoutChanged = () => { refresh(); void publishBarLayout().catch(report); };
    game.settings.register(MODULE, "combatBarShareLayout", {
        name: "Use the GM's combat bar layout for everyone",
        hint: "Position, layout and tooltips of the combat bar follow the GM's own Combat Bar settings on every user and device. Portrait size and minimizing stay per user.",
        scope: "world", config: true, type: Boolean, default: true, onChange: () => { refresh(); void publishBarLayout().catch(report); },
    });
    game.settings.register(MODULE, "combatBarSharedLayout", {
        scope: "world", config: false, type: Object, default: { ...DEFAULT_SHARED_LAYOUT }, onChange: () => { refresh(); Hooks.callAll("pneumaCombatBarDockChanged"); },
    });
    Hooks.once("ready", () => {
        // GM-Edit: map old positions (bottom-left, top-right, bottom-docked) to Bottom/Top.
        const stored = String(game.settings.get(MODULE, "combatBarDock"));
        const migrate = stored === "top" || stored === "bottom" ? Promise.resolve() : game.settings.set(MODULE, "combatBarDock", stored === "top-right" ? "top" : "bottom").then(() => undefined);
        void migrate.then(() => { if (game.users?.activeGM?.id === game.user?.id)
            return publishBarLayout(); }).catch(report);
    });
    // GM-Edit: after every initiative roll the token with the highest initiative is selected.
    const initiativeTimers = new Map();
    Hooks.on("updateCombatant", (combatant, changes) => {
        const combat = combatant?.parent;
        if (!combat?.id || !("initiative" in (changes ?? {})))
            return;
        window.clearTimeout(initiativeTimers.get(combat.id));
        initiativeTimers.set(combat.id, window.setTimeout(() => { initiativeTimers.delete(combat.id); void onInitiativeRolled(combat).catch(report); }, 300));
    });
    const startedCombats = new Set();
    Hooks.once("ready", () => { for (const combat of game.combats ?? [])
        if (combat.started)
            startedCombats.add(combat.id); });
    Hooks.on("updateCombat", (combat, changes) => {
        if (!combat?.id)
            return;
        if (awaitingRolls.has(combat.id) && changes && ("turn" in changes || "round" in changes)
            && (combat.round !== 1 || (highestInitiative(combat) && combat.combatant?.id !== highestInitiative(combat)?.id)))
            awaitingRolls.delete(combat.id);
        if (!combat.started) {
            startedCombats.delete(combat.id);
            return;
        }
        if (startedCombats.has(combat.id))
            return;
        startedCombats.add(combat.id);
        void onCombatStarted(combat).catch(report);
    });
    game.settings.register(MODULE, "combatBar", {
        name: "Show combat bar", hint: "Square actor portraits at the selected dock, with token selection, ping and pan. Movement rules still apply when this display is hidden.",
        scope: "client", config: true, type: Boolean, default: true, onChange: layoutChanged,
    });
    game.settings.register(MODULE, "combatBarDock", {
        name: "Combat bar position", hint: "Choose where the combat bar appears.",
        scope: "client", config: true, type: String, default: "bottom", choices: { "bottom": "Bottom", "top": "Top" },
        onChange: () => { layoutChanged(); Hooks.callAll("pneumaCombatBarDockChanged"); },
    });
    game.settings.register(MODULE, "combatBarResizeMacros", {
        name: "Resize Macro Bar to match Combat Bar", hint: "Bottom-Docked only: match native macro slots to the combat portraits. Disable to retain native macro sizing.",
        scope: "client", config: false, type: Boolean, default: true, onChange: layoutChanged,
    });
    game.settings.register(MODULE, "combatBarFullWidth", {
        name: "Use full screen width", hint: "Bottom-Docked only: extend beneath the sidebar and shorten it to leave room for the dock.",
        scope: "client", config: false, type: Boolean, default: false, onChange: layoutChanged,
    });
    game.settings.register(MODULE, "combatBarSize", {
        name: "Combat bar portrait size", hint: "Square actor portrait size on this client. Bottom-Docked also sizes the Players button and native macro slots.",
        scope: "client", config: false, type: String, default: "40",
        choices: { 32: "Small (32 px)", 40: "Medium (40 px)", 48: "Large (48 px)", 64: "Extra large (64 px)", 80: "Huge (80 px)", 96: "Maximum (96 px)" }, onChange: layoutChanged,
    });
    game.settings.register(MODULE, "combatBarOrientation", {
        name: "Combat bar layout", hint: "Display actors vertically or horizontally from the selected dock.",
        scope: "client", config: false, type: String, default: "vertical",
        choices: { vertical: "Vertical", horizontal: "Horizontal" }, onChange: layoutChanged,
    });
    game.settings.register(MODULE, "combatBarFreePosition", {
        name: "Combat bar position", scope: "client", config: false, type: Object, default: {}, onChange: () => { refresh(); position(); },
    });
    game.settings.register(MODULE, "combatBarSavedLayout", {
        name: "Combat bar saved position & size", scope: "client", config: false, type: Object, default: {}, onChange: refresh,
    });
    game.settings.register(MODULE, "combatBarMinimized", {
        name: "Combat bar minimized", scope: "client", config: false, type: Boolean, default: false, onChange: refresh,
    });
    game.settings.register(MODULE, "combatBarPortraitHeight", {
        name: "Portrait size", hint: "Height of the combat bar portraits in px (64–256, always 9:16) – or drag a corner of the combat bar. The active combatant is shown 30 % larger.",
        scope: "client", config: true, type: Number, default: 196, range: { min: 64, max: 256, step: 4 }, onChange: layoutChanged,
    });
    game.settings.register(MODULE, "combatBarDamageTint", {
        name: "Red damage tint on portraits", hint: "Combat bar portraits turn red from the bottom up as the character loses HP (Black ICE / Demons: REZ). Shown to whoever sees the health strip: the GM for everybody, players for their own characters.",
        scope: "world", config: true, type: Boolean, default: true, onChange: () => refresh(),
    });
    // v1.0.27: plain text settings ("#rrggbb") with a colour picker added in the settings window – the ColorField lost
    // some colours (black came back as the default)
    const colorType = String;
    Hooks.on("renderSettingsConfig", (_app, html) => addTintPickers(html?.[0] ?? html));
    const presets = Object.fromEntries(Object.entries(TINT_PRESETS).map(([key, [label]]) => [key, label]));
    game.settings.register(MODULE, "combatBarTintPreset", {
        name: "Damage tint colour", hint: "Colour of the damage tint on the portraits of characters (HP) – or \"Own colour code\" and pick it below.",
        scope: "world", config: true, type: String, choices: presets, default: "orange", onChange: () => refresh(),
    });
    game.settings.register(MODULE, "combatBarTintPresetIce", {
        name: "Damage tint colour: Black ICE / Demons", hint: "Colour of the damage tint on the portraits of Black ICE and Demons (REZ) – or \"Own colour code\" and pick it below.",
        scope: "world", config: true, type: String, choices: presets, default: "purple", onChange: () => refresh(),
    });
    game.settings.register(MODULE, "combatBarTintColor", {
        name: "Damage tint: own colour code", hint: "Used for characters when \"Own colour code\" is chosen above.",
        scope: "world", config: true, type: colorType, default: TINT_DEFAULTS.combatBarTintColor, onChange: () => refresh(),
    });
    game.settings.register(MODULE, "combatBarTintColorIce", {
        name: "Damage tint: own colour code for Black ICE / Demons", hint: "Used for Black ICE and Demons when \"Own colour code\" is chosen above.",
        scope: "world", config: true, type: colorType, default: TINT_DEFAULTS.combatBarTintColorIce, onChange: () => refresh(),
    });
    game.settings.register(MODULE, "combatBarNameOnly", {
        name: "Hide combat bar tooltip instructions", hint: "Show only the actor's name in combat bar portrait tooltips, without click instructions.",
        scope: "client", config: true, type: Boolean, default: false, onChange: layoutChanged,
    });
    // Keep portrait nodes stable between the two clicks; a selection rerender would swallow dblclick.
    Hooks.on("controlToken", () => {
        const entries = barEntries();
        root?.querySelectorAll("li[data-entry-id]").forEach(row => {
            row.classList.toggle("controlled", !!entries.find(entry => entry.id === row.dataset.entryId)?.token?.controlled);
        });
    });
    for (const hook of ["ready", "canvasReady", "renderPlayerList", "renderSceneNavigation", "renderSceneControls", "collapseSidebar", "renderSidebar", "renderCombatTracker", "createToken", "deleteToken",
        "updateActor", "updateUser", "userConnected", "createCombat", "updateCombat", "deleteCombat", "createCombatant", "updateCombatant", "deleteCombatant"])
        Hooks.on(hook, refresh);
    const visibility = new WeakMap();
    Hooks.on("refreshToken", (token) => {
        const before = visibility.get(token);
        visibility.set(token, token.isVisible);
        if (before !== token.isVisible)
            refresh();
    });
    Hooks.on("updateToken", (_token, changes) => {
        if (!tokenPositionOnly(changes))
            refresh();
    });
    Hooks.on("canvasTearDown", () => { cancelAnimationFrame(frame); frame = 0; remove(); });
    Hooks.on("renderHotbar", refresh);
    window.addEventListener("resize", position);
    window.addEventListener("pointerup", cancelHold);
    window.addEventListener("pointercancel", cancelHold);
    window.addEventListener("blur", cancelHold);
    window.addEventListener("pointerdown", event => { if (root && !root.contains(event.target)) {
        closeBarFlyout();
    } if (bottomDock && !bottomDock.contains(event.target))
        closeDockPlayers(); });
    window.addEventListener("keydown", event => { if (event.key === "Escape") {
        closeBarFlyout();
        closeDockPlayers();
    } });
    for (const hook of ["createActiveEffect", "updateActiveEffect", "deleteActiveEffect"])
        Hooks.on(hook, invalidateBarStatuses);
}
