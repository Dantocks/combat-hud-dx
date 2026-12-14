// Combat HUD dX – size of the status effect icons on the tokens of the map (v2.4.0, set by the GM for everyone)
// Foundry draws them with a fixed size (Token#_refreshEffects: 20 px on a 100 px grid). Nothing of Foundry is replaced:
// after Foundry has placed the icons they are placed once more, larger. With 5 per column (Foundry's own size) nothing is touched.
const MODULE = "pneuma-combat-hud-dx";
const KEY = "statusIconsPerColumn";
const STANDARD = 5;
const CHOICES = { 5: "5 (Standard)", 4: "4", 3: "3", 2: "2" };
/** how many icons fit below each other on a token of one grid space */
const perColumn = () => Number(game.settings.get(MODULE, KEY)) || STANDARD;
function enlarge(token) {
    const count = perColumn(), effects = token.effects;
    if (count >= STANDARD || !effects?.bg || effects.children.length < 2)
        return;
    const s = canvas.dimensions.uiScale;
    const { width, height } = token.document.getSize();
    // never more than half of the token, never smaller than Foundry's own size
    const size = Math.max(20 * s, Math.min(100 * s / count, Math.min(width, height) / 2));
    const rows = Math.max(1, Math.floor(height / size + 1e-6));
    // performance modules keep the icons as one picture – it has to be made again
    const cached = effects.cacheAsBitmap;
    if (cached)
        effects.cacheAsBitmap = false;
    const bg = effects.bg.clear().beginFill(0x000000, 0.40).lineStyle(s, 0x000000);
    let i = 0;
    for (const icon of effects.children) {
        if (icon === bg || icon === effects.overlay)
            continue; // the large symbol in the middle (e.g. defeated) stays as it is
        icon.width = icon.height = size;
        icon.x = Math.floor(i / rows) * size;
        icon.y = (i % rows) * size;
        bg.drawRoundedRect(icon.x + s, icon.y + s, size - 2 * s, size - 2 * s, 2 * s);
        i++;
    }
    if (cached)
        effects.cacheAsBitmap = true;
}
export function registerStatusIcons() {
    game.settings.register(MODULE, KEY, {
        name: "Status icons per column on tokens", hint: "How many status effect icons fit below each other on a token of normal size – the fewer, the larger. 5 is Foundry's own size. Further effects start a new column. Applies to everyone.",
        scope: "world", config: true, type: Number, choices: CHOICES, default: STANDARD,
        // Foundry places the icons again, the hook below follows
        onChange: () => canvas.tokens?.placeables.forEach(token => token.renderFlags.set({ refreshEffects: true })),
    });
    Hooks.on("refreshToken", (token, flags) => { if (flags.refreshEffects)
        enlarge(token); });
}
