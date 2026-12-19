// Combat HUD dX – full text search (v2.5.0, colours and "All" v2.5.1): a magnifier in Foundry's sidebar opens a window that searches journals,
// actors, items, scenes, roll tables, cards, macros and playlists while you type. Everybody finds only what they may open.
// Based on the GM's "Journal Suche" macro: a click on a journal hit opens the page, jumps to the match and marks it.
const MODULE = "pneuma-combat-hud-dx";
const MAX_RESULTS = 100; // hits in the list, over all categories
const SNIPPETS = 3; // matches shown per hit
const HIGHLIGHT_MS = 4000; // how long a match stays marked in the journal
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const escRe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** HTML → plain text: links and enrichers keep their label */
const plain = (html) => String(html ?? "")
    .replace(/@\w+\[[^\]]*\]\{([^}]*)\}/g, "$1")
    .replace(/@\w+\[[^\]]*\]/g, "")
    .replace(/<\/(p|li|tr|h\d|div|td|th)>/gi, " $& ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&")
    .replace(/\s+/g, " ").trim();
const get = (doc, path) => foundry.utils.getProperty(doc, path);
const canSee = (doc) => doc.testUserPermission(game.user, "OBSERVER");
const sheetOf = (doc) => () => doc.sheet?.render(true);
/** the categories, in the order of the buttons – each yields hits {title, sub, text, open} */
const CATEGORIES = [
    { id: "journal", label: "Journals", icon: "fa-book-open", color: "#e8a33d", *hits(only) {
            // only: id of the one journal to search (v2.6.1: chosen in the dropdown), else all
            for (const entry of game.journal) {
                if (only && entry.id !== only || !canSee(entry))
                    continue;
                for (const page of entry.pages) {
                    if (page.type !== "text" || !canSee(page))
                        continue;
                    yield { doc: page, title: page.name, sub: only ? "" : entry.name, text: plain(page.text?.content), open: (q, n) => openJournal(entry, page, q, n) };
                }
            }
        } },
    { id: "actors", label: "Actors", icon: "fa-user", color: "#5cc96b", *hits() {
            for (const actor of game.actors)
                if (canSee(actor))
                    yield { doc: actor, title: actor.name, sub: String(actor.type), open: sheetOf(actor),
                        text: plain([get(actor, "system.information.description"), get(actor, "system.information.notes"), get(actor, "system.notes"), get(actor, "system.description.value"), get(actor, "system.biography")].filter(v => typeof v === "string").join(" ")) };
        } },
    { id: "items", label: "Items", icon: "fa-suitcase", color: "#ff7a1f", *hits() {
            for (const item of game.items)
                if (canSee(item))
                    yield { doc: item, title: item.name, sub: String(item.type), text: plain(get(item, "system.description.value") ?? get(item, "system.description")), open: sheetOf(item) };
        } },
    { id: "scenes", label: "Scenes", icon: "fa-map", color: "#a77bf0", gmOnly: true, *hits() {
            for (const scene of game.scenes)
                yield { doc: scene, title: scene.name, sub: scene.navName && scene.navName !== scene.name ? scene.navName : "", text: plain(scene.navName), open: sheetOf(scene) };
        } },
    { id: "tables", label: "Roll Tables", icon: "fa-th-list", color: "#2ec4b6", *hits() {
            for (const table of game.tables)
                if (canSee(table))
                    yield { doc: table, title: table.name, sub: "", open: sheetOf(table),
                        text: plain([table.description, ...table.results.map(r => [r.name, r.description, r.text].filter(Boolean).join(" "))].join(" · ")) };
        } },
    { id: "cards", label: "Cards", icon: "fa-id-badge", color: "#f06aa8", *hits() {
            for (const stack of game.cards)
                if (canSee(stack))
                    yield { doc: stack, title: stack.name, sub: String(stack.type), open: sheetOf(stack),
                        text: plain([stack.description, ...stack.cards.map(c => [c.name, c.description].filter(Boolean).join(" "))].join(" · ")) };
        } },
    { id: "macros", label: "Macros", icon: "fa-code", color: "#4a9df0", *hits() {
            for (const macro of game.macros)
                if (canSee(macro))
                    yield { doc: macro, title: macro.name, sub: String(macro.type), text: macro.type === "script" ? String(macro.command ?? "").replace(/\s+/g, " ") : "", open: sheetOf(macro) };
        } },
    { id: "playlists", label: "Playlists", icon: "fa-music", color: "#b5d334", *hits() {
            for (const playlist of game.playlists) {
                if (!canSee(playlist))
                    continue;
                yield { doc: playlist, title: playlist.name, sub: "Playlist", text: plain(playlist.description), open: () => showPlaylist(playlist) };
                for (const sound of playlist.sounds)
                    if (canSee(sound))
                        yield { doc: sound, title: sound.name, sub: playlist.name, text: plain(sound.description), open: () => showPlaylist(playlist, sound) };
            }
        } },
];
/** v2.6.1: journals for the dropdown behind "Only in journal" – the user's last choice, else the GM's default by name, else the first */
const journals = () => game.journal.filter(canSee).sort((a, b) => a.name.localeCompare(b.name, game.i18n.lang));
function chosenJournal(list) {
    const last = game.settings.get(MODULE, "searchJournalLast");
    const name = String(game.settings.get(MODULE, "searchJournal") || "").trim();
    return list.find(j => j.id === last) ?? list.find(j => j.name === name) ?? list[0];
}
const visibleCategories = () => CATEGORIES.filter(c => !c.gmOnly || game.user?.isGM);
function snippet(text, index, length) {
    const start = Math.max(0, index - 70), end = Math.min(text.length, index + length + 90);
    return (start > 0 ? "… " : "") + text.slice(start, end) + (end < text.length ? " …" : "");
}
const mark = (text, q) => esc(text).replace(new RegExp(escRe(esc(q)), "gi"), m => `<mark>${m}</mark>`);
/** all hits for the query in the chosen categories (none chosen = all), best first */
function search(query, chosen, only) {
    const q = query.trim();
    if (q.length < 2)
        return [];
    const re = new RegExp(escRe(q), "gi"), inTitle = new RegExp(escRe(q), "i");
    const results = [];
    for (const category of visibleCategories()) {
        if (chosen.size && !chosen.has(category.id))
            continue;
        for (const hit of category.hits(only)) {
            const matches = [...hit.text.matchAll(re)];
            const title = inTitle.test(hit.title);
            if (!matches.length && !title)
                continue;
            results.push({ ...hit, category, count: matches.length, score: matches.length + (title ? 5 : 0),
                snippets: matches.slice(0, SNIPPETS).map((m, n) => ({ n, html: mark(snippet(hit.text, m.index, q.length), q) })) });
        }
    }
    return results.sort((a, b) => b.score - a.score).slice(0, MAX_RESULTS);
}
// ---------- opening a hit ----------
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function waitForPage(sheet, pageId) {
    for (let i = 0; i < 40; i++) {
        // the page itself, not its entry in the table of contents – and only its text, as the matches were counted there
        const page = sheet.element?.querySelector?.(`.journal-entry-page[data-page-id="${pageId}"]`);
        const el = page?.querySelector(".journal-page-content") ?? page;
        if (el?.textContent.trim())
            return el;
        await sleep(100);
    }
}
/** marks the n-th match in the rendered page */
function highlight(container, q, n) {
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let full = "";
    while (walker.nextNode()) {
        nodes.push({ node: walker.currentNode, start: full.length });
        full += walker.currentNode.nodeValue;
    }
    const found = [...full.matchAll(new RegExp(escRe(q), "gi"))];
    if (!found.length)
        return;
    const m = found[Math.min(n, found.length - 1)];
    const info = [...nodes].reverse().find(x => x.start <= m.index);
    if (!info)
        return;
    const offset = m.index - info.start;
    // the match lies in one text node: mark exactly this text
    if (offset + m[0].length <= info.node.nodeValue.length) {
        const range = document.createRange();
        range.setStart(info.node, offset);
        range.setEnd(info.node, offset + m[0].length);
        const el = document.createElement("mark");
        el.className = "dx-search-jump";
        range.surroundContents(el);
        setTimeout(() => { el.classList.add("is-fading"); setTimeout(() => el.replaceWith(...el.childNodes), 1000); }, HIGHLIGHT_MS);
        return el;
    }
    // spread over several formats: the surrounding element lights up
    const el = info.node.parentElement;
    el.classList.add("dx-search-jump-block");
    setTimeout(() => el.classList.remove("dx-search-jump-block"), HIGHLIGHT_MS);
    return el;
}
async function openJournal(entry, page, q, n) {
    const sheet = entry.sheet;
    await sheet.render(true, { pageId: page.id });
    const el = await waitForPage(sheet, page.id);
    if (!el || q.trim().length < 2)
        return;
    await sleep(150); // Foundry scrolls to the top of the page first
    const target = highlight(el, q.trim(), n);
    if (!target)
        return;
    target.scrollIntoView({ block: "center", behavior: "smooth" });
    setTimeout(() => target.isConnected && target.scrollIntoView({ block: "center" }), 450);
}
/** opens the Playlists tab with the playlist and its folders expanded and lets the song (or playlist) light up;
 *  v2.6.0: a song is also played (whoever may control the playlist – usually the GM), a playing one keeps playing */
async function showPlaylist(playlist, sound) {
    ui.sidebar?.expand?.();
    ui.playlists?.activate?.();
    for (let folder = playlist.folder; folder; folder = folder.folder)
        game.folders._expanded[folder.uuid] = true;
    ui.playlists?._expanded?.add(playlist.id);
    if (sound && playlist.isOwner && !sound.playing)
        await playlist.playSound(sound);
    await ui.playlists?.render();
    await sleep(100);
    const root = ui.playlists?.element;
    const el = sound ? root?.querySelector(`[data-sound-id="${sound.id}"]`) : root?.querySelector(`[data-entry-id="${playlist.id}"]`);
    if (!el)
        return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.classList.add("dx-search-jump-block");
    setTimeout(() => el.classList.remove("dx-search-jump-block"), HIGHLIGHT_MS);
}
// ---------- the window ----------
const { ApplicationV2 } = foundry.applications.api;
class SearchWindow extends ApplicationV2 {
    static DEFAULT_OPTIONS = {
        id: "dx-search", classes: ["dx-search"],
        window: { title: "Search", icon: "fas fa-magnifying-glass", resizable: true },
        // v2.5.0: always this size – the list scrolls inside
        position: { width: 660, height: 620 },
    };
    chosen = new Set();
    only = false; // v2.5.1: not ticked at first
    timer;
    async _renderHTML() {
        const div = document.createElement("div");
        div.className = "dx-search-body";
        const list = journals(), current = chosenJournal(list);
        div.innerHTML = `<input type="search" name="q" placeholder="Search term, e.g. Eraser" autocomplete="off">
            <div class="dx-search-cats"><label class="dx-search-all" title="Search in all categories"><input type="checkbox" name="all"> All</label>${visibleCategories().map(c => `<button type="button" data-cat="${c.id}" style="--dx-cat: ${c.color}"><i class="fas ${c.icon}"></i> ${esc(c.label)}</button>`).join("")}</div>
            ${list.length ? `<div class="dx-search-only"><label><input type="checkbox" name="only"> Only in journal</label>
                <select name="journal">${list.map(j => `<option value="${j.id}"${j === current ? " selected" : ""}>${esc(j.name)}</option>`).join("")}</select></div>` : ""}
            <div class="dx-search-results"></div>
            <footer><button type="button" data-close><i class="fas fa-times"></i> Close</button></footer>`;
        return div;
    }
    _replaceHTML(result, content) {
        content.replaceChildren(result);
        const input = result.querySelector('input[name="q"]'), only = result.querySelector('input[name="only"]');
        input.value = game.settings.get(MODULE, "searchLast") ?? "";
        if (only)
            only.checked = this.only;
        const run = () => this.run();
        input.addEventListener("input", () => { clearTimeout(this.timer); this.timer = setTimeout(run, 200); });
        input.addEventListener("keydown", (event) => { if (event.key === "Enter") {
            event.preventDefault();
            event.stopPropagation();
            run();
        } });
        only?.addEventListener("change", () => { this.setOnly(only.checked); run(); });
        // v2.6.1: the dropdown remembers the last journal per user – picking one also ticks "Only in journal"
        const journal = result.querySelector('select[name="journal"]');
        journal?.addEventListener("change", () => {
            void game.settings.set(MODULE, "searchJournalLast", journal.value);
            this.setOnly(only.checked = true);
            run();
        });
        result.querySelectorAll("[data-cat]").forEach(button => button.addEventListener("click", () => {
            const id = button.dataset.cat;
            // with "All" on (none chosen) a click searches only this category
            if (this.chosen.has(id))
                this.chosen.delete(id);
            else
                this.chosen.add(id);
            // every single one picked: that is "All"
            if (visibleCategories().every(c => this.chosen.has(c.id)))
                this.chosen.clear();
            run();
        }));
        // v2.5.1: switch "All" – on: every category, off: back to the last own choice (none yet: it stays on)
        const all = result.querySelector('input[name="all"]');
        all.addEventListener("change", () => {
            if (all.checked) {
                this.lastChosen = new Set(this.chosen);
                this.chosen.clear();
            }
            else if (this.lastChosen?.size)
                this.chosen = new Set(this.lastChosen);
            run();
        });
        result.querySelector("[data-close]").addEventListener("click", () => void this.close());
        run();
        input.focus();
        input.select();
    }
    /** ticking "Only in journal" picks just the category Journals – others can be added again by a click;
     *  unticking brings the choice from before back, unless it was changed meanwhile */
    setOnly(on) {
        if (on === this.only)
            return;
        this.only = on;
        if (on) {
            this.beforeOnly = new Set(this.chosen);
            this.chosen = new Set(["journal"]);
        }
        else if (this.chosen.size === 1 && this.chosen.has("journal"))
            this.chosen = new Set(this.beforeOnly);
    }
    run() {
        const root = this.element;
        if (!root)
            return;
        const query = root.querySelector('input[name="q"]').value;
        // none chosen = all categories – then all buttons are lit
        root.querySelectorAll("[data-cat]").forEach(b => b.classList.toggle("is-on", !this.chosen.size || this.chosen.has(b.dataset.cat)));
        root.querySelector('input[name="all"]').checked = !this.chosen.size;
        const out = root.querySelector(".dx-search-results");
        void game.settings.set(MODULE, "searchLast", query);
        if (query.trim().length < 2) {
            out.innerHTML = `<p class="dx-search-note">Enter at least 2 characters.</p>`;
            return;
        }
        const results = search(query, this.chosen, this.only ? root.querySelector('select[name="journal"]')?.value : null);
        if (!results.length) {
            out.innerHTML = `<p class="dx-search-note">No matches for <strong>${esc(query)}</strong>.</p>`;
            return;
        }
        out.innerHTML = results.map((r, i) => `<section class="dx-search-hit" style="--dx-cat: ${r.category.color}">
            <div class="dx-search-title" data-i="${i}" data-n="0" draggable="true" title="Click: open · Drag: onto the map, a sheet or the macro bar"><i class="fas ${r.category.icon}" title="${esc(r.category.label)}"></i>
                <strong>${mark(r.title, query.trim())}</strong>${r.sub ? ` <span class="dx-search-sub">· ${esc(r.sub)}</span>` : ""}
                ${r.count ? `<span class="dx-search-count">${r.count}×</span>` : ""}</div>
            ${r.snippets.map(s => `<div class="dx-search-snippet" data-i="${i}" data-n="${s.n}" title="Go to this match">${s.html}</div>`).join("")}
            ${r.count > r.snippets.length ? `<div class="dx-search-more">+ ${r.count - r.snippets.length} more matches</div>` : ""}</section>`).join("");
        out.querySelectorAll("[data-i]").forEach(el => el.addEventListener("click", () => {
            const r = results[Number(el.dataset.i)];
            void Promise.resolve(r.open(query, Number(el.dataset.n))).catch(error => ui.notifications.error(String(error)));
        }));
        // v2.5.0: drag a hit like an entry of the sidebar – onto the map, a character sheet or the macro bar
        out.querySelectorAll(".dx-search-title[draggable]").forEach(el => el.addEventListener("dragstart", (event) => {
            const doc = results[Number(el.dataset.i)].doc;
            const data = doc?.toDragData?.();
            if (!data)
                return event.preventDefault();
            data.dxSearch = true;
            event.dataTransfer.setData("text/plain", JSON.stringify(data));
            event.dataTransfer.effectAllowed = "copy";
        }));
    }
}
/** Foundry takes no items on the map: an item from the search dropped on a token goes to the token's actor */
async function dropItemOnToken(data) {
    const token = canvas.tokens?.placeables.filter(t => t.visible && t.actor && t.bounds.contains(data.x, data.y))
        .sort((a, b) => b.document.sort - a.document.sort)[0];
    if (!token) {
        ui.notifications.info("Drop the item on a token, or on a character sheet.");
        return;
    }
    if (!token.actor.isOwner) {
        ui.notifications.warn(`You may not change ${token.name}.`);
        return;
    }
    const item = await fromUuid(data.uuid);
    if (!item)
        return;
    const [created] = await token.actor.createEmbeddedDocuments("Item", [game.items.fromCompendium(item)]);
    if (created)
        ui.notifications.info(`${created.name} added to ${token.name}.`);
}
let win;
export function openSearch() {
    win ??= new SearchWindow();
    void win.render({ force: true }).then(app => app.bringToFront());
}
/** the magnifier in the sidebar's tab column, above the collapse arrow */
function addButton(app, element) {
    const root = element instanceof HTMLElement ? element : app?.element;
    const menu = root?.querySelector("#sidebar-tabs menu, nav.tabs menu");
    if (!menu || menu.querySelector(".dx-search-tab"))
        return;
    const li = document.createElement("li");
    li.className = "dx-search-tab";
    li.innerHTML = `<button type="button" class="ui-control plain icon fa-solid fa-magnifying-glass" data-tooltip aria-label="Search"></button>`;
    li.querySelector("button").addEventListener("click", openSearch);
    const collapse = menu.querySelector('[data-action="toggleState"]')?.closest("li");
    menu.insertBefore(li, collapse ?? null);
}
export function registerSearch() {
    game.settings.register(MODULE, "searchJournal", {
        name: "Search: default journal for \"Only in journal\"", hint: "Name of the journal preselected in the search window's dropdown – until a user picks another one there (remembered per user).",
        scope: "world", config: true, type: String, default: "Spielleiterschirm",
    });
    game.settings.register(MODULE, "searchLast", { scope: "client", config: false, type: String, default: "" });
    game.settings.register(MODULE, "searchJournalLast", { scope: "client", config: false, type: String, default: "" });
    Hooks.on("renderSidebar", addButton);
    Hooks.on("dropCanvasData", (_canvas, data) => {
        if (data?.type !== "Item" || !data.dxSearch)
            return;
        void dropItemOnToken(data).catch(error => ui.notifications.error(String(error)));
        return false;
    });
    Hooks.once("ready", () => addButton(ui.sidebar));
}
