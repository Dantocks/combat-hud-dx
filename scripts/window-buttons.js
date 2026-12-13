// Combat HUD dX – window buttons (v2.2.0)
// Every user chooses for each function of a window header: title bar, ⋮ menu or default (where Foundry or the module puts it).
//  · the originals stay where they are and are only hidden – a stand-in at the chosen place clicks them
//  · works for every window of the new (V13) kind; Close always stays in the title bar
//  · Pneuma's Visual Tools put the menu entries of actor sheets into the title bar themselves – their buttons count as "default"
//  · functions of other modules are added to the list once a window with them was opened
const MODULE = "pneuma-combat-hud-dx";
const CHOICES = "windowButtons", FOUND = "windowButtonsFound";
const OFF = "dx-wb-off", OWN = "dx-wb", VT_BUTTON = "pvt-actor-header-action", VT_TOGGLE = "pvt-actor-controls-promoted";
/** the usual functions – always in the list: [label, icon, default place] */
const USUAL = {
    configureSheet: ["SHEETS.ConfigureSheet", "fa-solid fa-gear", "menu"],
    showPlayers: ["JOURNAL.ActionShow", "fa-solid fa-eye", "menu"],
    dxCloseForPlayers: ["Close for players", "fa-solid fa-eye-slash", "menu"],
    configCategories: ["JOURNAL.ConfigureCategories", "fa-solid fa-chart-tree-map", "menu"],
    configureToken: ["DOCUMENT.Token", "fa-regular fa-circle-user", "menu"],
    configurePrototypeToken: ["TOKEN.TitlePrototype", "fa-solid fa-circle-user", "menu"],
    showPortraitArtwork: ["SIDEBAR.CharArt", "fa-solid fa-image", "menu"],
    showTokenArtwork: ["SIDEBAR.TokenArt", "fa-solid fa-image", "menu"],
    copyUuid: ["SHEETS.CopyUuid", "fa-solid fa-passport", "bar"],
};
const GM_ONLY = ["showPlayers", "dxCloseForPlayers"];
/** other names of the same function: "Show Players" of images and of journals; "Close for Players" of older map and NET windows */
const SAME = { shareImage: "showPlayers", closePlayers: "dxCloseForPlayers" };
const read = (key) => {
    try {
        return game.settings.get(MODULE, key) ?? {};
    }
    catch {
        return {};
    }
};
const labelOf = (element) => (element.textContent.trim() || element.dataset.tooltip || element.ariaLabel || element.title
    || element.querySelector("[title]")?.title || "").trim();
function iconOf(element) {
    const icons = (node) => [...node?.classList ?? []].filter(name => /^fa([srltbd]|-.+)?$/.test(name) && name !== "fa-fw").join(" ");
    return icons(element) || icons(element.querySelector("i")) || "fa-solid fa-circle";
}
function keyOf(element) {
    if (element.classList.contains("popout-module-button"))
        return "popout";
    const action = element.dataset.action;
    return action && action !== "undefined" ? SAME[action] ?? action : `label:${labelOf(element)}`;
}
// ---------- functions found in opened windows ----------
let found, saveTimer;
const foundNow = () => found ??= Object.fromEntries(Object.entries(read(FOUND)).filter(([key]) => !Object.hasOwn(SAME, key)));
function saveFound() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => void game.settings.set(MODULE, FOUND, found).then(() => { if (editor?.rendered)
        void editor.render(); }), 500);
}
/** takes a function off the list, with the choice made for it – it comes back with the next window that has it */
async function forget(key) {
    delete foundNow()[key];
    clearTimeout(saveTimer);
    await game.settings.set(MODULE, FOUND, found);
    const choices = { ...read(CHOICES) };
    if (key in choices) {
        delete choices[key];
        await game.settings.set(MODULE, CHOICES, choices);
    }
}
function remember(key, element, place) {
    if (Object.hasOwn(USUAL, key) || key === "label:")
        return;
    if (foundNow()[key])
        return;
    found[key] = { label: labelOf(element) || key, icon: iconOf(element), place };
    saveFound();
}
// ---------- arranging one window ----------
const observers = new WeakMap();
function arrange(app) {
    const { header, controls: toggle, controlsDropdown: menu, close } = app.window ?? {};
    if (!app.hasFrame || !header || !toggle || !menu)
        return;
    let observer = observers.get(app);
    if (!observer)
        observers.set(app, observer = new MutationObserver(() => arrange(app))); // modules add their buttons later
    observer.disconnect();
    try {
        place(header, toggle, menu, close);
    }
    finally {
        observer.observe(header, { childList: true });
        observer.observe(menu, { childList: true });
    }
}
function place(header, toggle, menu, close) {
    for (const own of [...header.querySelectorAll(`.${OWN}`), ...menu.querySelectorAll(`.${OWN}`)])
        own.remove();
    for (const off of [...header.querySelectorAll(`.${OFF}`), ...menu.querySelectorAll(`.${OFF}`)])
        off.classList.remove(OFF);
    const choices = read(CHOICES);
    const visualTools = new Map([...header.querySelectorAll(`.${VT_BUTTON}`)].map(button => [labelOf(button), button]));
    const inBar = [...header.querySelectorAll(".header-control")].filter(b => b !== toggle && b !== close && !b.classList.contains(VT_BUTTON));
    for (const entry of [...menu.children]) {
        const key = keyOf(entry), promoted = visualTools.get(labelOf(entry));
        remember(key, entry, "menu");
        if (choices[key] === "menu")
            promoted?.classList.add(OFF);
        else if (promoted)
            entry.classList.add(OFF);
        else if (choices[key] === "bar") {
            entry.classList.add(OFF);
            toggle.before(barButton(entry));
        }
    }
    for (const button of inBar) {
        const key = keyOf(button);
        remember(key, button, "bar");
        if (choices[key] === "menu") {
            button.classList.add(OFF);
            menu.append(menuEntry(button));
        }
    }
    if ([...menu.children].some(entry => !entry.classList.contains(OFF) && !entry.hidden))
        toggle.classList.remove("hidden", VT_TOGGLE);
    else
        toggle.classList.add(OFF);
}
/** a click (or right-click) on the stand-in goes to the original */
function forward(standIn, original) {
    for (const type of ["click", "contextmenu"])
        standIn.addEventListener(type, (event) => {
            event.preventDefault();
            event.stopPropagation();
            original.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: event.button, shiftKey: event.shiftKey, ctrlKey: event.ctrlKey, altKey: event.altKey }));
        });
}
function barButton(entry) {
    const original = entry.querySelector("button") ?? entry;
    const button = document.createElement("button");
    button.type = "button";
    button.className = `header-control icon ${iconOf(entry)} ${OWN}`;
    button.dataset.tooltip = button.ariaLabel = labelOf(entry);
    button.disabled = !!original.disabled;
    forward(button, original);
    return button;
}
function menuEntry(original) {
    const entry = document.createElement("li"), button = document.createElement("button");
    const icon = document.createElement("i"), label = document.createElement("span");
    entry.className = `header-control ${OWN}`;
    button.type = "button";
    button.className = "control";
    button.disabled = !!original.disabled;
    icon.className = `control-icon fa-fw ${iconOf(original)}`;
    label.className = "control-label";
    label.textContent = labelOf(original);
    button.append(icon, label);
    entry.append(button);
    forward(button, original);
    return entry;
}
const arrangeAll = () => { for (const app of foundry.applications.instances.values())
    if (app.rendered)
        arrange(app); };
// ---------- settings window ----------
const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
let editor;
class WindowButtonSettings extends HandlebarsApplicationMixin(ApplicationV2) {
    constructor(options) {
        super(options);
        editor = this;
    }
    static DEFAULT_OPTIONS = {
        id: "dx-window-buttons", tag: "form", classes: ["dx-window-buttons"],
        window: { title: "Window buttons", icon: "fa-solid fa-window-maximize", contentClasses: ["standard-form"] },
        position: { width: 480 },
        form: { handler: () => { }, submitOnChange: false, closeOnSubmit: false }, // every field saves on change
    };
    static PARTS = { content: { template: `modules/${MODULE}/templates/window-buttons.hbs`, scrollable: [".dx-wb-list"] } };
    async _prepareContext() {
        const choices = read(CHOICES);
        const rows = Object.entries(USUAL).filter(([key]) => game.user.isGM || !GM_ONLY.includes(key))
            .map(([key, [label, icon, place]]) => ({ key, label: game.i18n.localize(label), icon, place }));
        for (const [key, entry] of Object.entries(foundNow()))
            rows.push({ key, ...entry, removable: true });
        return { visualTools: !!game.modules.get("pneuma-visualtools")?.active, rows: rows.map(row => ({ ...row, options: [
                    { value: "", label: `Default (${row.place === "bar" ? "title bar" : "⋮ menu"})` },
                    { value: "bar", label: "Title bar" },
                    { value: "menu", label: "⋮ menu" },
                ].map(option => ({ ...option, selected: option.value === (choices[row.key] ?? "") })) })) };
    }
    _attachPartListeners(partId, root, options) {
        super._attachPartListeners(partId, root, options);
        root.querySelectorAll("select[data-key]").forEach(select => select.addEventListener("change", () => {
            const choices = { ...read(CHOICES) };
            if (select.value)
                choices[select.dataset.key] = select.value;
            else
                delete choices[select.dataset.key];
            void game.settings.set(MODULE, CHOICES, choices).catch(error => ui.notifications.error(String(error)));
        }));
        root.querySelectorAll("[data-forget]").forEach(button => button.addEventListener("click", () => {
            void forget(button.dataset.forget).then(() => this.render()).catch(error => ui.notifications.error(String(error)));
        }));
        root.querySelector("[data-reset]")?.addEventListener("click", () => {
            void game.settings.set(MODULE, CHOICES, {}).then(() => this.render()).catch(error => ui.notifications.error(String(error)));
        });
        root.querySelector("[data-done]")?.addEventListener("click", () => { void this.close(); });
    }
}
export function registerWindowButtons() {
    game.settings.register(MODULE, CHOICES, { scope: "user", config: false, type: Object, default: {}, onChange: () => arrangeAll() });
    game.settings.register(MODULE, FOUND, { scope: "client", config: false, type: Object, default: {} });
    game.settings.registerMenu(MODULE, "windowButtonSettings", {
        name: "Window buttons", label: "Configure window buttons", icon: "fa-solid fa-window-maximize",
        hint: "Choose for every function of a window (Configure Sheet, Show Players, Copy UUID …) whether it is a button in the title bar or an entry in the ⋮ menu. Only for you.",
        type: WindowButtonSettings, restricted: false,
    });
    Hooks.on("renderApplicationV2", (app) => arrange(app));
}
