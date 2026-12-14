import { nativeSettingRows, masterSettingControls, COMBAT_BAR_SETTING_KEYS } from "./settings-ui.js";
import { SHARED_BAR_KEYS } from "./combat-bar-state.js";
import { designSettingControls, isDesignColor, validColor } from "./combat-bar-design.js";
const MODULE = "pneuma-combat-hud-dx";
export async function saveCombatBarSetting(id, value) {
    const key = id.slice(MODULE.length + 1);
    if (!id.startsWith(MODULE + ".") || !COMBAT_BAR_SETTING_KEYS.includes(key))
        throw Error("Unknown Combat Bar setting.");
    const setting = game.settings.settings.get(id);
    if (!setting || setting.scope === "world" && !game.user?.can("SETTINGS_MODIFY"))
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
const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
export class CombatBarSettings extends HandlebarsApplicationMixin(ApplicationV2) {
    static DEFAULT_OPTIONS = {
        id: "dx-combat-bar-settings", tag: "form", classes: ["dx-combat-bar-settings"],
        window: { title: "Combat Bar", icon: "fas fa-users", contentClasses: ["standard-form"] },
        position: { width: 520 },
        form: { handler: () => { }, submitOnChange: false, closeOnSubmit: false }, // every field saves on change
    };
    static PARTS = { content: { template: "modules/pneuma-combat-hud-dx/templates/combat-bar-settings.hbs", scrollable: [".dx-bar-settings-body"] } };
    async _prepareContext() { return { settings: nativeSettingRows(COMBAT_BAR_SETTING_KEYS), rootId: this.id }; }
    _attachPartListeners(partId, root, options) {
        super._attachPartListeners(partId, root, options);
        masterSettingControls(root, "combatBar");
        designSettingControls(root);
        root.querySelectorAll("input[name], select[name], range-picker[name]").forEach(input => {
            input.addEventListener("change", () => {
                const value = input instanceof HTMLInputElement && input.type === "checkbox" ? input.checked : input.value;
                input.disabled = true;
                void saveCombatBarSetting(input.name, value).catch(error => {
                    ui.notifications.error(String(error));
                    void this.render();
                }).finally(() => { input.disabled = false; });
            });
        });
        root.querySelector("[data-close]")?.addEventListener("click", () => { void this.close(); });
    }
}
let editor;
export function openCombatBarSettings() {
    editor ??= new CombatBarSettings();
    void editor.render({ force: true }).then(app => app.bringToFront());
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
    game.settings.registerMenu(MODULE, "combatBarSettings", { name: "Combat Bar", label: "Configure", hint: "Icon Bar position (Top/Bottom), portrait size, tooltip instructions and the design of the combat bar.", icon: "fas fa-users", type: CombatBarSettings, restricted: false });
}
