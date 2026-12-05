// Combat HUD dX – designs of the combat bar (v1.0.38)
// Default (the look up to v1.0.37), Biomonitor (the look of Combat Tools' Biomonitor) or Custom (own colours).
// The GM picks the design for everyone. It is set as data-dx-bar-design on <body> together with CSS variables, so
// the combat bar, the bottom dock and the round-end line follow it without a redraw.
const MODULE = "pneuma-combat-hud-dx";
export const DESIGNS = { default: "Default", biomonitor: "Biomonitor", custom: "Custom (own colours below)" };
const COLORS = {
    combatBarDesignBackground: "#000000",
    combatBarDesignFrame: "#555555",
    combatBarDesignActive: "#ff6400",
    combatBarDesignRoundEnd: "#ffffff",
};
export const DESIGN_CUSTOM_KEYS = ["combatBarDesignBackground", "combatBarDesignOpacity", "combatBarDesignFrame", "combatBarDesignActive", "combatBarDesignActiveWidth", "combatBarDesignRoundEnd", "combatBarDesignRoundEndWidth"];
export const DESIGN_KEYS = ["combatBarDesign", ...DESIGN_CUSTOM_KEYS];
export const isDesignColor = (key) => Object.hasOwn(COLORS, key);
export const validColor = (value) => /^#[0-9a-f]{6}$/i.test(String(value ?? "").trim());
function get(key, fallback) {
    try {
        const value = game.settings.get(MODULE, key);
        return value ?? fallback;
    }
    catch {
        return fallback;
    }
}
function color(key) {
    const value = String(get(key, COLORS[key])).trim();
    return validColor(value) ? value.toLowerCase() : COLORS[key];
}
function number(key, min, max, fallback) {
    const value = Number(get(key, fallback));
    return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}
/** body attribute and CSS variables for the chosen design */
export function applyDesign() {
    const body = document.body;
    if (!body)
        return;
    const design = String(get("combatBarDesign", "default"));
    body.dataset.dxBarDesign = Object.hasOwn(DESIGNS, design) ? design : "default";
    const opacity = number("combatBarDesignOpacity", 0, 100, 50);
    body.style.setProperty("--dx-bar-bg", `color-mix(in srgb, ${color("combatBarDesignBackground")} ${opacity}%, transparent)`);
    body.style.setProperty("--dx-bar-frame", color("combatBarDesignFrame"));
    body.style.setProperty("--dx-bar-active", color("combatBarDesignActive"));
    body.style.setProperty("--dx-bar-active-w", `${number("combatBarDesignActiveWidth", 1, 4, 2)}px`);
    body.style.setProperty("--dx-bar-roundend", color("combatBarDesignRoundEnd"));
    body.style.setProperty("--dx-bar-roundend-w", `${number("combatBarDesignRoundEndWidth", 2, 8, 6)}px`);
}
/** "Configure Combat Bar" window: colour pickers next to the colour code fields, custom rows only for "Custom" */
export function designSettingControls(root) {
    for (const key of Object.keys(COLORS)) {
        const input = root.querySelector(`input[name="${MODULE}.${key}"]`);
        if (!input || input.dataset.dxPicker)
            continue;
        input.dataset.dxPicker = "1";
        input.placeholder = "#rrggbb";
        const picker = document.createElement("input");
        picker.type = "color";
        picker.className = "dx-color-picker";
        picker.value = validColor(input.value) ? input.value.trim() : COLORS[key];
        picker.addEventListener("change", () => {
            input.value = picker.value;
            input.dispatchEvent(new Event("change", { bubbles: true }));
        });
        input.addEventListener("input", () => { if (validColor(input.value))
            picker.value = input.value.trim(); });
        input.after(picker);
    }
    const select = root.querySelector(`select[name="${MODULE}.combatBarDesign"]`);
    const rows = DESIGN_CUSTOM_KEYS.map(key => root.querySelector(`[name="${MODULE}.${key}"]`)?.closest(".form-group")).filter(Boolean);
    const sync = () => rows.forEach(row => { row.hidden = select?.value !== "custom"; });
    select?.addEventListener("change", sync);
    sync();
}
export function registerCombatBarDesign() {
    const onChange = () => applyDesign();
    game.settings.register(MODULE, "combatBarDesign", {
        name: "Combat bar design", hint: "Look of the combat bar for everyone: portrait frames, the frame of the active combatant and the line at the end of the round. Default is the look up to v1.0.37, Biomonitor follows Combat Tools' Biomonitor, Custom uses the colours below.",
        scope: "world", config: false, type: String, choices: DESIGNS, default: "default", onChange,
    });
    game.settings.register(MODULE, "combatBarDesignBackground", {
        name: "Custom design: background", hint: "Colour code (#rrggbb) of the combat bar's background.",
        scope: "world", config: false, type: String, default: COLORS.combatBarDesignBackground, onChange,
    });
    game.settings.register(MODULE, "combatBarDesignOpacity", {
        name: "Custom design: background opacity", hint: "0 = see-through, 100 = solid.",
        scope: "world", config: false, type: Number, default: 50, range: { min: 0, max: 100, step: 5 }, onChange,
    });
    game.settings.register(MODULE, "combatBarDesignFrame", {
        name: "Custom design: portrait frame", hint: "Colour code (#rrggbb) of the frame around every portrait and of the bar's border.",
        scope: "world", config: false, type: String, default: COLORS.combatBarDesignFrame, onChange,
    });
    game.settings.register(MODULE, "combatBarDesignActive", {
        name: "Custom design: active combatant", hint: "Colour code (#rrggbb) of the frame around the active combatant, of the initiative badges and of highlighted buttons.",
        scope: "world", config: false, type: String, default: COLORS.combatBarDesignActive, onChange,
    });
    game.settings.register(MODULE, "combatBarDesignActiveWidth", {
        name: "Custom design: width of the active frame", hint: "In pixels.",
        scope: "world", config: false, type: Number, default: 2, range: { min: 1, max: 4, step: 1 }, onChange,
    });
    game.settings.register(MODULE, "combatBarDesignRoundEnd", {
        name: "Custom design: end of round line", hint: "Colour code (#rrggbb) of the line between this round and the next.",
        scope: "world", config: false, type: String, default: COLORS.combatBarDesignRoundEnd, onChange,
    });
    game.settings.register(MODULE, "combatBarDesignRoundEndWidth", {
        name: "Custom design: width of the end of round line", hint: "In pixels.",
        scope: "world", config: false, type: Number, default: 6, range: { min: 2, max: 8, step: 1 }, onChange,
    });
    Hooks.once("ready", applyDesign);
}
