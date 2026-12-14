import { barCombat, displayedBarCombat, barEntries } from "./combat-bar-state.js";
let panel;
let revision = 0;
let ownerId;
let ownerActorUuid;
let controlsOpen = false;
export function closeBarFlyout() {
    revision++;
    panel?.remove();
    panel = undefined;
    ownerId = undefined;
    ownerActorUuid = undefined;
    controlsOpen = false;
}
/** Effect changes invalidate only the affected actor's status tooltip, not native combat controls. */
export function invalidateBarStatuses(effect) {
    if (!controlsOpen && ownerActorUuid
        && (effect.parent?.uuid === ownerActorUuid || effect.parent?.parent?.uuid === ownerActorUuid))
        closeBarFlyout();
}
function createPanel(root, row, entry) {
    closeBarFlyout();
    panel = document.createElement("div");
    panel.className = "dx-bar-flyout";
    panel.style.top = `${row.getBoundingClientRect().top - root.getBoundingClientRect().top}px`;
    ownerId = entry?.id;
    ownerActorUuid = (entry?.actor ?? entry?.combatant?.actor ?? entry?.token?.actor)?.uuid;
    // GM-Edit: centered horizontal bar – flyouts open away from the screen edge.
    panel.style.left = `${Math.max(0, Math.min(row.getBoundingClientRect().left - root.getBoundingClientRect().left, window.innerWidth - root.getBoundingClientRect().left - 270))}px`;
    const bar = root.getBoundingClientRect();
    if (bar.top + bar.height / 2 < window.innerHeight / 2) {
        panel.style.top = "calc(100% + 4px)";
        panel.style.bottom = "auto";
    }
    else {
        panel.style.top = "auto";
        panel.style.bottom = "calc(100% + 4px)";
    }
    root.append(panel);
    return panel;
}
export function showBarStatuses(root, row) {
    if (!game.user?.isGM || controlsOpen || ownerId === row.dataset.entryId)
        return;
    const entry = barEntries().find(entry => entry.id === row.dataset.entryId);
    if (!entry)
        return;
    const effects = (entry.actor ?? entry.combatant?.actor ?? entry.token?.actor)?.temporaryEffects.filter(effect => !!effect.img) ?? [];
    closeBarFlyout();
    if (!effects.length)
        return;
    const flyout = createPanel(root, row, entry);
    flyout.classList.add("dx-bar-statuses");
    flyout.setAttribute("role", "tooltip");
    flyout.setAttribute("aria-label", `${entry.name}: status effects`);
    for (const effect of effects) {
        const icon = document.createElement("img");
        icon.src = effect.img;
        icon.alt = effect.name ?? "Status";
        icon.title = game.i18n.localize(effect.name ?? "Status");
        flyout.append(icon);
    }
}
/** Players use native tracker visibility; GMs can navigate any token on the current canvas. */
export async function navigateBarEntry(id, action) {
    const entry = barEntries().find(entry => entry.id === id);
    if (!entry?.token || !canvas.ready)
        return;
    if (game.user?.isGM) {
        if (entry.token.document.parent?.id !== canvas.scene?.id)
            return;
        if (action === "pull") {
            // Foundry merges pull/style into the broadcast ping; the published types omit these options.
            const options = { pull: true, style: CONFIG.Canvas.pings.types.PULL };
            await canvas.ping(entry.token.center, options);
        }
        else if (action === "ping")
            await canvas.ping(entry.token.center);
        else
            await canvas.animatePan({ ...entry.token.center, scale: Math.max(canvas.stage.scale.x, 0.5) });
        return;
    }
    if (action === "pull" || !ui.combat)
        return;
    // Outside combat, the same native methods only need a scene ID and TokenDocument.
    const combatant = entry.combatant ?? { sceneId: entry.token.document.parent?.id ?? null, token: entry.token.document };
    const tracker = ui.combat;
    if (action === "ping")
        await tracker._onPingCombatant(combatant);
    else
        await tracker._onPanToCombatant(combatant);
}
/** v2.0.0: the rows of Foundry's own (configured) combat tracker for this encounter, drawn by a tracker of their own –
 *  the open sidebar keeps the encounter it shows */
async function trackerRows(combat) {
    const Tracker = ui.combat.constructor;
    const tracker = new Tracker();
    tracker.viewed = combat;
    const options = { isFirstRender: true, parts: ["tracker"] };
    const context = await tracker._preparePartContext("tracker", await tracker._prepareContext(options), options);
    const template = document.createElement("template");
    template.innerHTML = await foundry.applications.handlebars.renderTemplate(Tracker.PARTS.tracker.template, context);
    return { tracker, content: template.content };
}
export async function showBarControls(root, row) {
    const combat = displayedBarCombat(), entry = barEntries(combat).find(entry => entry.id === row.dataset.entryId); // GM-Edit: also prepared encounters
    if (!combat || !entry?.combatant || !ui.combat)
        return;
    if (controlsOpen && ownerId === entry.id) {
        closeBarFlyout();
        return;
    }
    const flyout = createPanel(root, row, entry);
    controlsOpen = true;
    // GM-Edit: right-click controls sit on top of the portrait itself.
    const portrait = row.getBoundingClientRect(), bar = root.getBoundingClientRect();
    Object.assign(flyout.style, { left: `${portrait.left - bar.left}px`, top: `${portrait.top - bar.top}px`, bottom: "auto", width: `${portrait.width}px`, height: `${portrait.height}px` });
    flyout.classList.add("dx-bar-on-portrait");
    flyout.classList.add("combatant", "dx-bar-controls");
    flyout.dataset.combatantId = entry.id;
    flyout.setAttribute("aria-label", `${entry.name}: combat controls`);
    const current = revision;
    const { tracker, content } = await trackerRows(combat);
    if (current !== revision || !root.isConnected)
        return;
    const nativeRow = Array.from(content.querySelectorAll("[data-combatant-id]")).find(row => row.dataset.combatantId === entry.id);
    for (const control of Array.from(nativeRow?.querySelectorAll(".combatant-control[data-action]") ?? [])) {
        // Native initiative artwork can be black; use the bar's inherited foreground color.
        if (control.dataset.action === "rollInitiative") {
            const icon = document.createElement("i");
            icon.className = "fas fa-dice-d20";
            icon.setAttribute("aria-hidden", "true");
            control.removeAttribute("style");
            control.replaceChildren(icon);
        }
        control.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();
            if (!barEntries().some(row => row.id === entry.id) || displayedBarCombat()?.id !== combat.id)
                return;
            const action = control.dataset.action;
            const result = game.user?.isGM && (action === "pingCombatant" || action === "panToCombatant")
                ? navigateBarEntry(entry.id, action === "pingCombatant" ? "ping" : "pan")
                : tracker._onCombatantControl(event, control);
            // v1.0.39: the visibility toggle hides / shows the token on the map too (option)
            const done = action === "toggleHidden" ? Promise.resolve(result).then(() => syncTokenHidden(entry.combatant)) : result;
            void Promise.resolve(done).catch(error => ui.notifications.error(String(error)));
            closeBarFlyout();
        });
        flyout.append(control);
    }
    // GM-Edit: type the initiative value by hand
    if (game.user?.isGM || entry.combatant.isOwner) {
        const manual = document.createElement("button");
        manual.type = "button";
        manual.className = "combatant-control";
        manual.dataset.action = "pneumaSetInitiative";
        manual.title = "Enter initiative";
        manual.setAttribute("aria-label", manual.title);
        const icon = document.createElement("i");
        icon.className = "fas fa-keyboard";
        icon.setAttribute("aria-hidden", "true");
        manual.append(icon);
        manual.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();
            const combatant = entry.combatant;
            closeBarFlyout();
            void enterInitiative(combatant).catch(error => ui.notifications.error(String(error)));
        });
        flyout.append(manual);
    }
    // v1.0.39: take the combatant out of the combat (like switching "Toggle Combat State" off) – GM only
    if (game.user?.isGM) {
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "combatant-control";
        remove.dataset.action = "dxRemoveCombatant";
        remove.title = "Remove combatant";
        remove.setAttribute("aria-label", remove.title);
        const icon = document.createElement("i");
        icon.className = "fas fa-user-minus";
        icon.setAttribute("aria-hidden", "true");
        remove.append(icon);
        remove.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();
            const combatant = entry.combatant;
            closeBarFlyout();
            if (!combatant?.parent?.combatants?.has(combatant.id))
                return;
            void combatant.delete().catch(error => ui.notifications.error(String(error)));
        });
        flyout.append(remove);
    }
    if (!flyout.children.length)
        closeBarFlyout();
}
/** v1.0.39: option "Visibility toggle hides the token too" – the token on the map takes the combatant's state */
async function syncTokenHidden(combatant) {
    let on = true;
    try {
        on = game.settings.get("pneuma-combat-hud-dx", "combatBarHideToken") !== false;
    }
    catch { /* not registered */ }
    const token = combatant?.token;
    if (!on || !game.user?.isGM || !token || token.hidden === !!combatant.hidden)
        return;
    await token.update({ hidden: !!combatant.hidden });
}
/** GM-Edit: dialog to set a combatant's initiative manually */
async function enterInitiative(combatant) {
    const current = combatant.initiative;
    const value = await foundry.applications.api.DialogV2.prompt({
        window: { title: `Initiative — ${combatant.name}` },
        content: `<div class="form-group"><label>Initiative</label><div class="form-fields"><input type="number" name="initiative" step="any" value="${current ?? ""}" autofocus></div></div>`,
        ok: { label: "Set", icon: "fas fa-check", callback: (_event, button) => {
                const raw = button.form.elements.initiative.value.trim();
                return raw === "" ? "clear" : Number(raw);
            } },
        buttons: [{ action: "cancel", label: "Cancel", icon: "fas fa-times" }],
        rejectClose: false,
        render: (_event, dialog) => { const input = (dialog.element ?? dialog).querySelector("[name=initiative]"); input?.focus(); input?.select(); },
    });
    if (value === null || value === undefined || value === "cancel")
        return;
    if (value !== "clear" && !Number.isFinite(value))
        return void ui.notifications.warn("Please enter a number.");
    await combatant.update({ initiative: value === "clear" ? null : value });
}
export function leaveBarFlyout() { if (!controlsOpen)
    closeBarFlyout(); }
/** Encounter-wide initiative actions (the GM's buttons of Foundry's tracker) at the round counter. */
export function showBarInitiative(root, round) {
    const combat = barCombat();
    if (!game.user?.isGM || !combat || panel?.classList.contains("dx-bar-initiative"))
        return;
    const flyout = createPanel(root, round);
    controlsOpen = true;
    flyout.classList.add("dx-bar-initiative");
    flyout.setAttribute("aria-label", "Initiative controls");
    for (const [label, icon, run] of [
        ["Roll Initiative All", "fa-users", () => combat.rollAll()],
        ["Roll Initiative NPC", "fa-users-cog", () => combat.rollNPC()],
        ["Reset Initiative", "fa-undo", () => combat.resetAll()],
    ]) {
        const control = document.createElement("button");
        control.type = "button";
        control.className = "combat-control";
        control.title = label;
        control.setAttribute("aria-label", label);
        control.innerHTML = `<i class="fas ${icon}" aria-hidden="true"></i>`;
        control.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();
            if (!game.user?.isGM || barCombat()?.id !== combat.id)
                return;
            closeBarFlyout();
            void run().catch(error => ui.notifications.error(String(error)));
        });
        flyout.append(control);
    }
    flyout.addEventListener("pointerleave", () => closeBarFlyout());
}
