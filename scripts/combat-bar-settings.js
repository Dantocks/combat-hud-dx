import { nativeSettingRows, masterSettingControls, COMBAT_BAR_SETTING_KEYS } from "./settings-ui.js";
import { SHARED_BAR_KEYS } from "./combat-bar-state.js";
import { designSettingControls, isDesignColor, validColor } from "./combat-bar-design.js";
const MODULE = "pneuma-combat-hud-dx";
const PCT = "pneuma-combattools"; // Pneuma's Combat Tools: movement rules, Players list, End Turn messages
/** Read the same permission-filtered, localized rows as the native Module Settings window. */
export async function combatBarSettingsHTML() {
    const data = await new SettingsConfig().getData();
    const rows = data.categories.flatMap(category => category.settings);
    const missing = COMBAT_BAR_SETTING_KEYS.filter(key => !rows.some(row => row.id === MODULE + "." + key));
    rows.push(...nativeSettingRows(missing));
    const settings = COMBAT_BAR_SETTING_KEYS.flatMap(key => rows.filter(row => row.id === MODULE + "." + key));
    return renderTemplate("templates/sidebar/apps/settings-config-category.html", {
        id: MODULE, title: "Combat Bar", menus: [], settings, count: settings.length,
    });
}
export async function saveCombatBarSetting(id, value) {
    const key = id.slice(MODULE.length + 1);
    if (!id.startsWith(MODULE + ".") || !COMBAT_BAR_SETTING_KEYS.includes(key))
        throw Error("Unknown Combat Bar setting.");
    const setting = game.settings.settings.get(id);
    if (!setting || setting.scope !== "client" && !game.user?.can("SETTINGS_MODIFY"))
        throw Error("You cannot change this setting.");
    // GM-Edit: with a shared layout only the GM's layout counts.
    if (!game.user?.isGM && game.settings.get(MODULE, "combatBarShareLayout") && SHARED_BAR_KEYS.includes(key))
        throw Error("The GM's combat bar layout is used for everyone.");
    if (setting.type === Boolean) {
        if (typeof value !== "boolean")
            throw Error("Invalid checkbox value.");
    }
    else if (setting.choices && !Object.hasOwn(setting.choices, String(value)))
        throw Error("Invalid setting choice.");
    else if (setting.type === Number) {
        value = Number(value);
        if (!Number.isFinite(value))
            throw Error("Invalid number.");
        if (setting.range)
            value = Math.min(setting.range.max, Math.max(setting.range.min, value));
    }
    else if (isDesignColor(key)) {
        value = String(value).trim().toLowerCase();
        if (!validColor(value))
            throw Error("Enter a colour code like #ff6400.");
    }
    if (game.settings.get(MODULE, key) !== value)
        await game.settings.set(MODULE, key, value);
}
export class CombatBarSettings extends FormApplication {
    constructor() { super({}); }
    static get defaultOptions() {
        return foundry.utils.mergeObject(super.defaultOptions, {
            title: "Combat Bar", id: "dx-combat-bar-settings", width: 460, height: "auto",
            classes: ["dx-combat-bar-settings"], resizable: false, closeOnSubmit: false,
            submitOnChange: false, submitOnClose: false,
            template: "modules/pneuma-combat-hud-dx/templates/combat-bar-settings.hbs",
        });
    }
    async getData() { return { settingsHTML: await combatBarSettingsHTML() }; }
    activateListeners(html) {
        super.activateListeners(html);
        const root = html[0];
        if (!root)
            return;
        masterSettingControls(root, "combatBar");
        designSettingControls(root);
        root.querySelectorAll("input[name], select[name]").forEach(input => {
            input.addEventListener("change", () => {
                const value = input instanceof HTMLInputElement && input.type === "checkbox" ? input.checked : input.value;
                input.disabled = true;
                void saveCombatBarSetting(input.name, value).catch(error => {
                    ui.notifications.error(String(error));
                    void this.render(false);
                }).finally(() => { input.disabled = false; });
            });
        });
        root.querySelector("[data-close]")?.addEventListener("click", () => { void this.close(); });
    }
    async _updateObject(_event, _data) { }
}
let editor;
export function openCombatBarSettings() {
    editor ??= new CombatBarSettings();
    // Foundry focuses after the asynchronous render has created the window element.
    editor.render(true, { focus: true });
}
export function registerCombatBarSettings() {
    for (const key of ["combatBarDock", "combatBarPortraitHeight", "combatBarFullWidth", "combatBarResizeMacros", "combatBarSize", "combatBarOrientation", "combatBarNameOnly"]) {
        const setting = game.settings.settings.get(MODULE + "." + key);
        if (setting)
            setting.config = false;
    }
    // v1.0.39: the visibility toggle in the right-click menu hides / shows the token on the map too
    game.settings.register(MODULE, "combatBarHideToken", {
        name: "Visibility toggle hides the token too", hint: "\"Toggle visibility\" in a portrait's right-click menu also hides (or shows) the combatant's token on the map.",
        scope: "world", config: false, type: Boolean, default: true,
    });
    game.settings.registerMenu(MODULE, "combatBarSettings", { name: "Combat Bar", label: "Configure", hint: "Position (Top/Bottom), portrait size, tooltip instructions and the design of the combat bar.", icon: "fas fa-users", type: CombatBarSettings, restricted: false });
}
