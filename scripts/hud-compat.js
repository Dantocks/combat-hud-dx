// Combat HUD dX – Token HUD: duplicates in Combat Tools' column (v1.0.30)
// Combat Tools puts its column (class "col right pneuma-combat-column") inside Foundry's right column. Other modules
// that append to every ".right" of the Token HUD then land in both – the Combat Tools column shows their button a
// second time (e.g. "Toggle Combat State"). The copy in the Combat Tools column is removed; Foundry's column keeps it.
const COLUMN = ".pneuma-combat-column";
/** a button's identity: its data-action, else its whole markup (only exact copies count – Combat Tools' own buttons
 *  may use the same icon as a Foundry button, those must stay) */
function idOf(node) {
    if (!(node instanceof HTMLElement))
        return "";
    if (node.dataset.action)
        return "a:" + node.dataset.action;
    return "h:" + node.outerHTML.replace(/\s+(class|style)="[^"]*"/g, "");
}
function clean(root) {
    const column = root.querySelector(COLUMN);
    if (!column)
        return;
    const outside = new Set();
    for (const node of root.querySelectorAll(".control-icon"))
        if (!column.contains(node))
            outside.add(idOf(node));
    outside.delete("");
    for (const node of [...column.children])
        if (node.classList.contains("control-icon") && outside.has(idOf(node)))
            node.remove();
}
export function registerHudCompat() {
    Hooks.on("renderTokenHUD", (_hud, html) => {
        const root = html?.[0] ?? html;
        if (!root?.querySelector)
            return;
        clean(root);
        // modules add their buttons asynchronously – watch briefly
        const observer = new MutationObserver(() => clean(root));
        observer.observe(root, { childList: true, subtree: true });
        setTimeout(() => observer.disconnect(), 3000);
    });
}
