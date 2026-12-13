// Combat HUD dX – close windows for the players (v2.1.0, GM)
// Foundry can open an image or a journal for the players ("Show Players"), but not close it again:
//  · "Close for players" in the header menu of an image / journal window closes just this one for every player
//  · a button in the Journal sidebar closes all images and journals of every player
// Only images and journals – character sheets, dialogs and journal pages being edited stay open.
// Uses Foundry's user queries (CONFIG.queries), so the module needs no socket of its own.
const MODULE = "pneuma-combat-hud-dx";
const QUERY = `${MODULE}.closeWindows`;
const LABEL = "Close for players", ICON = "fa-solid fa-eye-slash", TIMEOUT = 5000;
const isImage = (app) => app instanceof foundry.applications.apps.ImagePopout;
/** the journal entry a window shows ("" – none, or a page that is being edited) */
function journalOf(app) {
    const doc = app.document;
    if (doc instanceof foundry.documents.JournalEntry)
        return doc.uuid;
    if (!(doc instanceof foundry.documents.JournalEntryPage) || app.options?.window?.frame === false)
        return "";
    const editing = "isView" in app ? !app.isView : app.options?.editable !== false && app.isEditable;
    return editing ? "" : doc.parent?.uuid ?? "";
}
/** what "Close for players" of this window closes */
function targetOf(app) {
    if (isImage(app))
        return app.options.src ? { image: app.options.src } : undefined;
    const journal = journalOf(app);
    return journal ? { journal } : undefined;
}
/** on the player's side: close the matching windows, returns how many */
async function closeWindows({ all = false, image, journal } = {}) {
    if (game.user?.isGM)
        return 0;
    const open = [...foundry.applications.instances.values(), ...Object.values(ui.windows)];
    const matching = open.filter(app => {
        const target = targetOf(app);
        return !!target && (all || (!!image && target.image === image) || (!!journal && target.journal === journal));
    });
    await Promise.allSettled(matching.map(app => app.close()));
    return matching.length;
}
/** on the GM's side: ask every connected player */
async function closeForPlayers(target) {
    if (!game.user.hasPermission("QUERY_USER"))
        return void ui.notifications.warn("Closing windows for players needs the permission \"Query Users\" (Configure Settings → Open Permission Configuration).");
    const players = game.users.filter(user => user.active && !user.isGM);
    if (!players.length)
        return void ui.notifications.warn("No players are connected.");
    const results = await Promise.allSettled(players.map(user => user.query(QUERY, target, { timeout: TIMEOUT })));
    const closed = players.filter((_user, i) => results[i].status === "fulfilled" && results[i].value > 0);
    const silent = players.filter((_user, i) => results[i].status === "rejected");
    if (closed.length)
        ui.notifications.info(`Closed for ${closed.map(user => user.name).join(", ")}.`);
    else if (!silent.length)
        ui.notifications.info("No player has it open.");
    if (silent.length)
        ui.notifications.warn(`No answer from ${silent.map(user => user.name).join(", ")} – they may need to reload Foundry.`);
}
export function registerCloseForPlayers() {
    CONFIG.queries[QUERY] = closeWindows;
    // header menu of images, journals and single journal pages
    const addControl = (app, controls) => {
        if (!game.user?.isGM || !targetOf(app) || controls.some(control => control.action === "dxCloseForPlayers"))
            return;
        const entry = { icon: ICON, label: LABEL, action: "dxCloseForPlayers", onClick: () => void closeForPlayers(targetOf(app)) };
        const show = controls.findIndex(control => ["shareImage", "showPlayers"].includes(control.action));
        controls.splice(show < 0 ? controls.length : show + 1, 0, entry);
    };
    for (const name of ["ImagePopout", "JournalEntrySheet", "JournalEntryPageSheet"])
        Hooks.on(`getHeaderControls${name}`, addControl);
    // journal sheets of modules that still use the old application class
    Hooks.on("getJournalSheetHeaderButtons", (app, buttons) => {
        if (game.user?.isGM && targetOf(app))
            buttons.unshift({ label: LABEL, class: "dx-close-for-players", icon: ICON, onclick: () => void closeForPlayers(targetOf(app)) });
    });
    Hooks.on("renderJournalDirectory", (_app, element) => {
        const header = element.querySelector(".directory-header");
        if (!game.user?.isGM || !header || header.querySelector(".dx-close-all"))
            return;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "dx-close-all";
        button.title = "Closes every image and journal window the players have open (character sheets and dialogs stay open)";
        button.innerHTML = `<i class="${ICON}" inert></i><span>Close all for players</span>`;
        button.addEventListener("click", () => void closeForPlayers({ all: true }));
        const row = document.createElement("div");
        row.className = "header-actions action-buttons flexrow";
        row.append(button);
        const actions = header.querySelector(".header-actions");
        if (actions)
            actions.after(row);
        else
            header.prepend(row);
    });
}
