// Combat HUD dX – the rows of the "Configure Combat Bar" window (Foundry's own settings markup)
import { DESIGN_KEYS } from "./combat-bar-design.js";
const MODULE = "pneuma-combat-hud-dx";
export const COMBAT_BAR_SETTING_KEYS = ["combatBar", "combatBarDock", "combatBarPortraitHeight", "combatBarNameOnly", "combatBarHideToken", ...DESIGN_KEYS];
/** Match Foundry v12 SettingsConfig row data, including native DataField inputs. */
export function nativeSettingRows(keys) {
    return keys.flatMap(key => {
        const setting = game.settings.settings.get(`${MODULE}.${key}`);
        if (!setting || (setting.scope !== "client" && !game.user?.can("SETTINGS_MODIFY")))
            return [];
        return [{ ...setting, id: `${MODULE}.${key}`, key, name: game.i18n.localize(String(setting.name ?? "")), hint: game.i18n.localize(String(setting.hint ?? "")), value: game.settings.get(MODULE, key), type: setting.type instanceof Function ? setting.type.name : "String", isCheckbox: setting.type === Boolean, isSelect: setting.choices !== undefined, isRange: setting.type === Number && setting.range, isNumber: setting.type === Number, dataField: setting.type instanceof foundry.data.fields.DataField ? setting.type : null }];
    });
}
/** Inert rows preserve native submission values while preventing edits and menu activation. */
export function masterSettingControls(root, key) {
    const master = root.querySelector(`[name="${MODULE}.${key}"]`);
    if (!master)
        return;
    const masterRow = master.closest(".form-group");
    const sync = () => root.querySelectorAll(".form-group").forEach(row => {
        if (row === masterRow)
            return;
        row.inert = !master.checked;
        row.classList.toggle("dx-setting-disabled", !master.checked);
        row.setAttribute("aria-disabled", String(!master.checked));
    });
    root.onchange = sync;
    sync();
}
