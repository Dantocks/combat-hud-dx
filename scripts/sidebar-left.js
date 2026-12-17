// Combat HUD dX – how the sidebar opens (v2.6.0): "left" = Foundry's sidebar panel (chat, directories …) opens to the
// left of its tab column, the tab column stays at the right edge; "foundry" = Foundry's own way (the tab column moves).
// Only CSS on a body class, no Foundry function is replaced. Foundry's arrows fit both: ◀ opens, ▶ folds back.
const MODULE = "pneuma-combat-hud-dx";
const apply = (mode) => document.body?.classList.toggle("dx-sidebar-left", mode === "left");
export function registerSidebarLeft() {
    game.settings.register(MODULE, "sidebarOpening", {
        name: "Sidebar opening",
        hint: "How chat, directories and the other tabs open when you expand the sidebar (per user).",
        scope: "client", config: true, type: String, default: "left",
        choices: {
            left: "New: to the left of the tab column – the tab column stays at the right edge",
            foundry: "Foundry: the tab column moves to the left",
        },
        onChange: apply,
    });
    apply(game.settings.get(MODULE, "sidebarOpening"));
}
