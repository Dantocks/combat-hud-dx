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
    if (root.dataset.dock === "top") {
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
            // V12 merges pull/style into the broadcast ping; the published types omit these options.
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
    // V12's tracker uses this.viewed in both its template data and per-combatant handler.
    // A view context reuses that configured tracker without changing the open sidebar encounter.
    const tracker = Object.assign(Object.create(ui.combat), { viewed: combat });
    const current = revision;
    const html = await renderTemplate(tracker.template, await tracker.getData());
    if (current !== revision || !root.isConnected)
        return;
    const template = document.createElement("template");
    template.innerHTML = html;
    const nativeRow = Array.from(template.content.querySelectorAll("[data-combatant-id]")).find(row => row.dataset.combatantId === entry.id);
    for (const control of Array.from(nativeRow?.querySelectorAll(".combatant-control") ?? [])) {
        // Native initiative artwork can be black; use the bar's inherited foreground color.
        if (control.dataset.control === "rollInitiative") {
            const icon = document.createElement("i");
            icon.className = "fas fa-dice-d20";
            icon.setAttribute("aria-hidden", "true");
            control.replaceChildren(icon);
        }
        control.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();
            if (!barEntries().some(row => row.id === entry.id) || displayedBarCombat()?.id !== combat.id)
                return;
            const action = control.dataset.control;
            const result = game.user?.isGM && (action === "pingCombatant" || action === "panToCombatant")
                ? navigateBarEntry(entry.id, action === "pingCombatant" ? "ping" : "pan")
                : tracker._onCombatantControl(event);
            // v1.0.39: the visibility toggle hides / shows the token on the map too (option)
            const done = action === "toggleHidden" ? Promise.resolve(result).then(() => syncTokenHidden(entry.combatant)) : result;
            void Promise.resolve(done).catch(error => ui.notifications.error(String(error)));
            closeBarFlyout();
        });
        flyout.append(control);
    }
    // GM-Edit: type the initiative value by hand
    if (game.user?.isGM || entry.combatant.isOwner) {
        const manual = document.createElement("a");
        manual.className = "combatant-control";
        manual.dataset.control = "pneumaSetInitiative";
        manual.title = "Enter initiative";
        manual.setAttribute("aria-label", manual.title);
        manual.setAttribute("role", "button");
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
        const remove = document.createElement("a");
        remove.className = "combatant-control";
        remove.dataset.control = "dxRemoveCombatant";
        remove.title = "Remove combatant";
        remove.setAttribute("aria-label", remove.title);
        remove.setAttribute("role", "button");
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
    const value = await new Promise(resolve => {
        new Dialog({
            title: `Initiative — ${combatant.name}`,
            content: `<form><div class="form-group"><label>Initiative</label><input type="number" name="initiative" step="1" value="${current ?? ""}" autofocus></div></form>`,
            buttons: { ok: { icon: '<i class="fas fa-check"></i>', label: "Set", callback: (html) => { const raw = html[0].querySelector("[name=initiative]").value.trim(); resolve(raw === "" ? null : Number(raw)); } },
                cancel: { icon: '<i class="fas fa-times"></i>', label: "Cancel", callback: () => resolve(undefined) } },
            default: "ok",
            render: (html) => { const input = html[0]?.querySelector("[name=initiative]"); input?.focus(); input?.select(); },
            close: () => resolve(undefined),
        }).render(true);
    });
    if (value === undefined)
        return;
    if (value !== null && !Number.isFinite(value))
        return void ui.notifications.warn("Please enter a number.");
    await combatant.update({ initiative: value });
}
export function leaveBarFlyout() { if (!controlsOpen)
    closeBarFlyout(); }
/** Reuse the configured native tracker's encounter-wide initiative actions. */
export async function showBarInitiative(root, round) {
    const combat = barCombat();
    if (!game.user?.isGM || !combat || !ui.combat || panel?.classList.contains("dx-bar-initiative"))
        return;
    const flyout = createPanel(root, round);
    controlsOpen = true;
    flyout.classList.add("dx-bar-initiative");
    flyout.setAttribute("aria-label", "Initiative controls");
    const tracker = Object.assign(Object.create(ui.combat), { viewed: combat });
    const current = revision;
    const html = await renderTemplate(tracker.template, await tracker.getData());
    if (current !== revision || !root.isConnected)
        return;
    const template = document.createElement("template");
    template.innerHTML = html;
    for (const [action, label] of [["rollAll", "Roll Initiative All"], ["rollNPC", "Roll Initiative NPC"], ["resetAll", "Reset Initiative"]]) {
        const control = document.createElement("button");
        control.type = "button";
        const native = template.content.querySelector(`.combat-control[data-control="${action}"]`);
        if (!native)
            continue;
        control.className = "combat-control";
        control.dataset.control = action;
        control.title = native.title || label;
        control.setAttribute("aria-label", label);
        for (const child of Array.from(native.childNodes))
            control.append(child.cloneNode(true));
        control.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();
            if (!game.user?.isGM || barCombat()?.id !== combat.id)
                return;
            void tracker._onCombatControl(event).catch(error => ui.notifications.error(String(error)));
            closeBarFlyout();
        });
        flyout.append(control);
    }
    if (!flyout.children.length) {
        closeBarFlyout();
        return;
    }
    flyout.addEventListener("pointerleave", () => closeBarFlyout());
}
