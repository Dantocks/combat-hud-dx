// Combat HUD dX – the rows of the "Configure Combat Bar" window (Foundry's own settings markup)
import { DESIGN_KEYS } from "./combat-bar-design.js";
const MODULE = "pneuma-combat-hud-dx";
export const COMBAT_BAR_SETTING_KEYS = ["combatBar", "combatBarDock", "combatBarPortraitHeight", "combatBarNameOnly", "combatBarHideToken", ...DESIGN_KEYS];
/** {field, value} rows for Foundry's formGroup helper – the same fields as Foundry's own settings window */
export function nativeSettingRows(keys) {
    const fields = foundry.data.fields;
    return keys.flatMap(key => {
        const id = `${MODULE}.${key}`, setting = game.settings.settings.get(id);
        if (!setting || (setting.scope === "world" && !game.user?.can("SETTINGS_MODIFY")))
            return [];
        const field = setting.type === Boolean ? new fields.BooleanField()
            : setting.type === Number ? new fields.NumberField({ required: true, choices: setting.choices, ...setting.range })
                : new fields.StringField({ required: true, choices: setting.choices });
        field.name = id;
        field.label = game.i18n.localize(String(setting.name ?? ""));
        field.hint = game.i18n.localize(String(setting.hint ?? ""));
        return [{ field, value: game.settings.get(MODULE, key) }];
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
