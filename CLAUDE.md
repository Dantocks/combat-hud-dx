# CLAUDE.md – pneuma-combat-hud-dx (Combat HUD dX)

## 1. Zweck
- Inoffizielles Add-on für Pneuma's Combat Tools (Modul `pneuma-combattools`, Pflicht). Es ergänzt die Kampfanzeige.
- **Combat-Bar:**
  - Portraits im 9:16-Format, oben, unten oder frei platzierbar, an den Ecken skalierbar.
  - Initiative-Badges und -Buttons, REZ-Leiste für Black ICE und Demons.
  - Vorbereitete Encounter.
  - Rote Schadens-Tönung von unten, je nach HP bzw. REZ. Besiegte Combatants werden grau.
  - Geteiltes Layout des GMs.
- **Readouts** unter dem Biomonitor der Combat Tools: Armor (Head, Body, Shield), direkt daneben Luck, ganz rechts ein Effects-Dropdown (nur GM).
- **Biomonitor der Combat Tools:**
  - pro Nutzer verschiebbar und skalierbar (50–120 %)
  - mit Speichern und Laden der Position
  - optional nur sichtbar, solange ein Token ausgewählt ist
- **Token HUD:** entfernt doppelte Buttons in der Spalte der Combat Tools.
- **Szenen-Navigation (nur GM):**
  - Ordnerfilter mit Mehrfachauswahl, kombinierbar mit „All scenes“.
  - Ein Schloss zum freien Verschieben der Szenenkarten per Drag.
- Am Spieltisch: übersichtlichere Kämpfe in Cyberpunk RED, auch mit Black ICE und Demons aus dem NET-Modul, und eine aufgeräumte Szenenleiste für den GM.
- **Lineal (ab v2.0.0):** Farben für Walk und Run auf Foundrys eigenem Token-Lineal.

## 2. Aufbau
- `module.json`: Manifest.
  - `requires`: `pneuma-combattools`.
  - System: `cyberpunk-red-core`.
  - Foundry minimum und maximum 13, Combat Tools mindestens 2.0.0.
  - GitHub-URLs (siehe 7.).
- `scripts/main.js`:
  - Einstieg und Changelog im Kopfkommentar.
  - Allgemeine Einstellungen: `hidePCTBar`, `noHUDAnimations`, `gmHUDAnimations`, `biomonitorNeedsToken`.
  - Übernahme der Einstellungen aus den Combat Tools (`migrated`, `migratedWorld`).
  - Registriert alle Teile.
- `scripts/combat-bar.js`: die Combat-Bar.
  - Zeichnen, Verschieben, Skalieren, Tönung, Layout.
  - Ihre Einstellungen.
  - Farbwähler in den Einstellungen (`addTintPickers`).
- `scripts/combat-bar-state.js`: welcher Kampf bzw. Encounter angezeigt wird, Einträge, Dock, Bewegungsmodus, geteiltes Layout (`SHARED_BAR_KEYS`).
- `scripts/combat-bar-flyout.js`: aufklappendes Panel der Bar.
- `scripts/combat-bar-turn.js`: End-Turn-Anfragen über den Socket-Kanal der Combat Tools.
- `scripts/combat-bar-settings.js` und `scripts/settings-ui.js`: Fenster „Configure Combat Bar“ in Foundrys eigenem Einstellungs-Markup. `templates/combat-bar-settings.hbs` gehört dazu.
- `scripts/encounter.js`: Encounter der aktuellen Szene. Liest Flags der Combat Tools, z. B. `flags.pneuma-combattools.evasionEpoch`.
- `scripts/biomonitor.js`: Layout des Biomonitors (Drag, Ecken, Speichern und Laden, auf dem Bildschirm halten).
- `scripts/readouts.js`: Readouts-Panel unter oder über dem Biomonitor. Es verändert den Biomonitor selbst nie. Es zeigt dieselbe Figur wie der Biomonitor, auch beim Hovern (`hasBiomonitor` aus `eye-hud.js` der Combat Tools, v2.4.0). Über fremden Figuren ist es bei Spielern ausgeblendet, damit sie keine fremden Werte sehen.
- `scripts/hud-compat.js`: entfernt Duplikate in `.pneuma-combat-column` des Token HUD.
- `scripts/scene-nav.js`: Ordnerfilter, Schloss und Drag für die Szenen-Navigation (GM).
- `scripts/token-ruler.js`: Option „Movement colours on the token ruler“ (`tokenRulerColors`). Leitet in `setup` von `CONFIG.Token.rulerClass` ab. Grün bis Walk, Orange bis Run (2 × Walk), danach Rot. Nur Farben, blockiert nie.
- `scripts/close-for-players.js`: „Close for players“ (GM) im Fenstermenü von Bildern und Journalen, „Close all for players“ in der Journal-Seitenleiste. Läuft über Foundrys User Queries (`CONFIG.queries`, Recht `QUERY_USER`), deshalb weiter kein eigener Socket. Charakterbögen, Dialoge und Seiten in Bearbeitung bleiben offen.
- `scripts/window-buttons.js` und `templates/window-buttons.hbs`: „Configure window buttons“, je Funktion Titelleiste, ⋮-Menü oder Default. Die Originale bleiben im DOM und werden nur versteckt (`dx-wb-off`), ein Stellvertreter (`dx-wb`) klickt sie an. Nur ApplicationV2-Fenster. Die Visual Tools holen bei Actor-Sheets selbst alle Menüpunkte in die Leiste (`.pvt-actor-header-action`), das gilt als Default. Gefundene Funktionen anderer Module lassen sich per Papierkorb aus der Liste nehmen. Gleiche Funktionen mit verschiedenen Aktionsnamen stehen in `SAME` (NC Atlas Map und NET-Modul nutzen seit 13.12.2026 `dxCloseForPlayers` wie dX, vorher `closePlayers`).
- `scripts/weather.js`: „Weather Effect“ im Token HUD (GM), setzt ein Wetter-Item auf alle ausgewählten Tokens, immer nur eins. Quelle: Weltordner „Weather Effects“, sonst importierte Items, sonst Kompendium `cyberpunk-red-dlc.dlc_weather-effects`. Das System führt Wetter als `criticalInjury`, echte Verletzungen bleiben unberührt. Die Liste nutzt absichtlich nicht Foundrys `togglePalette`, das beim Neuzeichnen ohne unseren Knopf abstürzen würde. Der Knopf sitzt in Foundrys rechter Spalte und bekäme dort die Themenfarbe der Visual Tools (wie Target). Ab v2.6.2 sieht sein Symbol aus wie Foundrys Bild-Knöpfe daneben („Toggle Combat State“): weiß, Deckkraft 0.7, voll bei Hover oder aktiv. Die Symbolfarbe der Combat Tools (v2.5.1) war gelb (#ffc36a), wenn sie in der Welt nicht gesetzt ist.
- `scripts/chat-cards.js`: nur noch „Keep chat popups until dismissed“ (`chatCardsKeep`). Dauer und Anzahl der Chat-Karten haben seit v2.7.0 die Visual Tools (ab 2.0.4, `notificationDuration`, `notificationLimit`, pro Nutzer). Keep überstimmt deren Dauer: `NOTIFY_DURATION` an der Klasse von `ui.chat` wird ab `ready` zum Getter mit `Infinity`, ein dort gesetzter Wert wird gemerkt und gilt nach dem Ausschalten wieder. Das Maximum der Visual Tools gilt weiter, ohne Maximum sind es höchstens 10.
- `scripts/status-icons.js`: Größe der Status-Icons auf den Tokens (`statusIconsPerColumn`: 5, 4, 3 oder 2 pro Spalte auf einem Token von einem Feld). Ordnet sie im Hook `refreshToken` nach Foundry neu an, ersetzt keine Foundry-Funktion. Bei 5 (Foundrys Größe) passiert nichts. Die graue Farbe der Icons kommt von den Combat Tools („Status effects“, „Default icon color“).
- `scripts/sidebar-left.js`: Einstellung „Sidebar opening“ (`sidebarOpening`, Client, `left` = neu und Standard, `foundry` = alt, v2.6.0). Nur CSS an der Body-Klasse `dx-sidebar-left`: `#sidebar-content` bekommt `order: -1` und klappt über seine Breite statt über einen negativen Rand auf, die Tab-Leiste bleibt am rechten Rand. Foundrys Pfeile (◀ eingeklappt, ▶ ausgeklappt) passen dazu und bleiben.
- `scripts/search.js`: Lupe in Foundrys Seitenleiste (`.dx-search-tab`, über dem Pfeil zum Einklappen, Hook `renderSidebar`). Fenster `SearchWindow` (ApplicationV2, fest 660 × 620) durchsucht Journale, Actors, Items, Szenen (nur GM), Roll Tables, Cards, Makros und Playlists / Songs. Kategorien schaltbar (keine gewählt = alle). Ab v2.5.1 hat jede Kategorie eine Farbe (`color` in `CATEGORIES`, CSS-Variable `--dx-cat` an Knopf und Ergebniskarte), dazu der Schalter „All“: an = alle, aus = zurück zur letzten eigenen Auswahl (`lastChosen`), ohne eine bleibt er an. „Only in journal“ (ab v2.5.1 anfangs nicht angehakt) grenzt nur die Journale ein. Dahinter ab v2.6.1 ein Dropdown aller sichtbaren Journale. Es merkt sich die letzte Wahl pro Nutzer (`searchJournalLast`, Journal-ID), sonst gilt das erste. Die Welteinstellung `searchJournal` für die Vorauswahl ist ab v2.7.1 entfernt. Eine Wahl im Dropdown setzt den Haken. Der Haken wählt ab v2.6.3 nur die Kategorie Journals, weitere lassen sich dazuklicken, ohne Haken kommt die Auswahl von vorher zurück (`setOnly`, `beforeOnly`). Dieselbe Suche gibt es als eigenständiges Makro „Search Anything“ in `E:\DEV\makros` (nicht im Repo, eigene Versionsnummer). Journal-Treffer springen zur Fundstelle und markieren sie, gezählt wird nur im Seitentext (`.journal-entry-page .journal-page-content`), nicht im Inhaltsverzeichnis. Songs werden in der Playlist-Leiste markiert und ab v2.6.0 abgespielt (wer die Playlist steuern darf, `playlist.playSound`), die Ordner darüber klappen auf (`game.folders._expanded`). Treffer lassen sich wie Einträge der Seitenleiste ziehen (`toDragData` + `dxSearch: true`). Items aus der Suche auf einem Token landen über Hook `dropCanvasData` beim Actor des Tokens (Foundry und CPR nehmen Items auf dem Canvas sonst nicht an), Items aus Foundrys Leiste bleiben unberührt. Jeder findet nur, was er mit OBSERVER öffnen darf. Vorlage war das Makro „Journal Suche“ des GMs (v2.5.0).
- `scripts/shared.js` (escapeHTML, `primaryGM`, `macroBarCentre`), `scripts/socket-health.js` (prüft den Socket der Combat Tools), `scripts/update-path.js` (prüft, ob ein Update einen Pfad berührt).
  - `combat-bar.js` hat eine eigene, zweite Kopie von `primaryGM`.
- `styles/combat-hud-dx.css`. Ab v2.7.2 auch dunkle Schrift in Foundrys Sprechblasen (`.chat-bubble`): Deren Hintergrund ist fest cremefarben, die Schrift wird im dunklen Farbschema hell.
- `README.md`: Englisch.
- `CLAUDE.md`: liegt im Repo, gehört aber **nicht** ins Release-Zip.
- Die JS-Dateien sehen aus wie TypeScript-Ausgabe aus der GM-Edit-Fassung der Combat Tools. Sie werden direkt als JS bearbeitet. TS-Quellen gibt es keine, weder im Repo noch in der Installation (geprüft am 05.12.2026).

## 3. Wichtige Entscheidungen
- **Herkunft:** Die Combat-Bar stammt aus meiner GM-Edit-Fassung von Pneuma's Combat Tools und wurde als eigenes Add-on herausgelöst. Es läuft neben den originalen Combat Tools.
  - Die Combat Tools behalten Bewegungsregeln, End Turn, die Players-Liste und den Biomonitor.
  - Ihre eigene Bar wird pro Client ausgeblendet (`hidePCTBar`).
- **Encounter ohne Szene (v2.3.0):** Foundrys V13-Server entfernt die Szene eines Encounters, sobald ein Combatant einer anderen Szene dazukommt. Kämpfe mit NET-Tokens haben deshalb nie eine Szene. Die Bar zeigt den aktiven Encounter ohne Szene auf jeder Szene ohne eigenen aktiven Encounter (`unlinkedBarCombat` in `combat-bar-state.js`), für GM und Spieler. `sceneEncounter()` in `encounter.js` bleibt bewusst streng, daran hängen Bewegungssperre und Lineal.
  - Aktiv ist in der ganzen Welt immer nur ein Encounter, der Server schaltet die anderen ab.
  - Offen: Bei „Combat Move“ und reinem NET-Kampf sperren die Combat Tools die Tokens der Spieler auf der Karte.
  - Testwelten müssen das Entfernen der Szene nachbilden, sonst fällt der Fehler nicht auf.
- **End Turn** geht über den Socket-Kanal der Combat Tools (`module.pneuma-combattools`). Das Manifest von dX hat deshalb keinen eigenen Socket.
- **Geteiltes Layout:** Das Layout der Bar teilt der GM für alle (`combatBarShareLayout`, `combatBarSharedLayout`). Die Portrait-Größe ist pro Client und nicht Teil des geteilten Layouts, damit Spieler selbst skalieren können.
- **Bedienung der Bar:** Kein Drag-Button, die Bar bewegt sich von jeder freien Stelle aus. Statt „Back to the centre“ gibt es „Save position & size“ und „Back to the saved position & size“.
- **Zentrieren (v2.0.2):** Button an Bar und Biomonitor, Mitte der Makro-Slots (`macroBarCentre` in `shared.js`). Gespeichert als `centre: true` in `combatBarFreePosition` bzw. `biomonitorLayout`, Verschieben hebt es auf. Eine angedockte Bar bleibt dabei angedockt.
- **Icon Bar position (v2.4.0):** `combatBarDock` sagt nur noch, ob die Icons über oder unter den Portraits sitzen, die Bar bewegt sich dabei nicht. Andocken geht nur noch unten über der Makroleiste. Die Beschriftung ist **absichtlich umgekehrt** zum Wert: `bottom` heißt „Top“ (Icons über den Portraits), `top` heißt „Bottom“. Aufklappfenster der Bar öffnen je nach Bildschirmhälfte nach oben oder unten.
- **Biomonitor ohne Token:** wird mit `visibility` versteckt, nicht mit `display: none`. Sonst platzieren die Combat Tools ihn verzögert oder falsch. Zusätzlich wird ein Resize-Event ausgelöst. Versteckt wird schon in `setup` und bei `canvasTearDown`, weil die Combat Tools ihn mit Foundrys Oberfläche zeichnen, lange bevor die Szene geladen ist.
- **Biomonitor-Layout:** Die Inline-Positionen der Combat Tools werden per Body-Klasse `dx-bio-custom` und CSS-Variablen (`--dx-bio-x/y/scale/w`, `--dx-att-y`) überschrieben. Der Biomonitor bleibt immer ganz auf dem Bildschirm. Ist unten kein Platz, rücken Name und Meldungen über ihn.
- **Tönungsfarben:** String-Settings mit eigenem `<input type=color>`. Foundrys ColorField war unzuverlässig: Schwarz sprang auf den Standard zurück.
  - Auswahl: Rot, Grün, Blau, Lila, Türkis, Orange, Rosa oder eigener Code.
  - Standard: Orange für Charaktere, Lila für Black ICE und Demons.
- **Effects-Dropdown:** Das Verbergen von Effekten wurde wieder entfernt. Es gibt nur Entfernen und Wiederherstellen (GM).
- **Animationen:** Die Vollbild-HUD-Animationen der Combat Tools sind für alle standardmäßig aus.
- **Szenen-Navigation:**
  - Zuerst geplant: Abenteuer aus dem Makro „Scenes and Progress Tracker“ mit Szenenordnern verknüpfen. Das wurde als zu kompliziert verworfen. Jetzt ist es eine reine Ordnerauswahl ohne Tracker.
  - Das erste breite Dropdown kostete Platz in der Leiste. Jetzt ist es ein kleiner Icon-Button. Ab v2.0.3 stehen Pfeil, Ordner-Button und Schloss nebeneinander.
  - **Reihenfolge:** Foundrys Navigationsreihenfolge (`navOrder`), nicht die des Szenen-Tabs. Mit der Tab-Reihenfolge sprang z. B. „Home“ nach rechts. Die aktive bzw. angesehene Szene bestimmt den Platz nicht mit, sonst tauschten Karten beim Anklicken die Plätze.
  - **Drag:** Eigenes Pointer-Drag (Schloss offen) ersetzt Foundrys HTML-Drag. Foundry kann Szenen ohne „Show in Navigation“ nicht sortieren. Per Hand platzierte Szenen bekommen das Scene-Flag `navPlaced`.
  - **V13:** Gepatcht wird `_prepareContext` von `CONFIG.ui.nav`. Die Ordnerszenen füllen die untere Liste (`#scene-navigation-inactive`), die obere (aktive und angesehene Szenen) bleibt Foundrys. Das mehrfache Neuzeichnen aus V12 ist entfallen. Drag geht senkrecht und nur in der unteren Liste.
  - **„All scenes“** ist mit Ordnern kombinierbar. Ohne Ordner bleibt es immer an. Wird der letzte Ordner abgewählt, schaltet es sich wieder ein.
  - Spieler sind nicht betroffen.
- **V13 (v2.0.0):** Eigene Hauptversion nur für V13. Der V12-Stand liegt im Branch `foundry-v12` (v1.0.39).
- **Drag Ruler:** Foundry V13 hat das Lineal beim Token-Ziehen schon im Kern. dX baut deshalb kein eigenes, sondern färbt nur. Der schon verbrauchte Weg kommt aus `flags.pneuma-combattools.movement.onFoot`.

## 4. Daten
- **Client-Settings:**
  - Bar: `combatBar`, `combatBarDock`, `combatBarSize`, `combatBarOrientation`, `combatBarFullWidth`, `combatBarResizeMacros`, `combatBarNameOnly`, `combatBarFreePosition`, `combatBarSavedLayout`, `combatBarMinimized`, `combatBarPortraitHeight`.
    - Die Keys in `SHARED_BAR_KEYS` (`combatBar`, `combatBarDock`, `combatBarSize`, `combatBarOrientation`, `combatBarFullWidth`, `combatBarResizeMacros`, `combatBarNameOnly`) überschreibt bei Spielern das geteilte Layout des GMs.
  - Biomonitor: `biomonitorLayout`, `biomonitorSavedLayout`.
  - Szenen-Navigation: `sceneNavFolders` (JSON-Liste von Ordner-IDs), `sceneNavAll`, `sceneNavLocked`.
  - Sonstiges: `migrated`.
  - Suche: `searchLast` (letzter Suchbegriff), `searchJournalLast` (zuletzt gewähltes Journal).
  - Seitenleiste: `sidebarOpening` (`left` oder `foundry`).
- **User-Setting (V13-Scope `user`):** `tokenRulerColors`, `windowButtons` (Funktion → `bar` oder `menu`). Dazu als Client-Setting `windowButtonsFound` (Funktionen anderer Module, die in geöffneten Fenstern gefunden wurden).
  - Die Combat Tools 2.0 nutzen diesen Scope auch. Änderungen melden dort die Hooks `createSetting` und `updateSetting`, nicht `clientSettingChanged`.
- **World-Settings:**
  - Allgemein: `hidePCTBar`, `noHUDAnimations`, `gmHUDAnimations`, `biomonitorNeedsToken`, `migratedWorld`.
  - Bar: `combatBarSharedLayout`, `combatBarShareLayout`.
  - Tönung: `combatBarDamageTint`, `combatBarTintPreset`, `combatBarTintPresetIce`, `combatBarTintColor`, `combatBarTintColorIce`.
  - Readouts:
    - `readouts`: Readouts an oder aus.
    - je Zeile (`Armor`, `Luck`) `readout<Key>` (zeigen ja/nein) und `readout<Key>Style` (Balken, Zahl oder beides).
  - Tokens: `statusIconsPerColumn` (5, 4, 3, 2, global).
  - Szenen-Navigation: `sceneNavByFolder`.
  - Chat-Karten: `chatCardsKeep` (bewusst global, der GM stellt es für alle ein).
- **Settings der Combat Tools, die dX liest oder schreibt:** `combatBar`, `combatBarMovement`, `playersMode`, `eyeHUD`, `eyeHUDAnimateMessages`, `forcePlayerHUDAnimations` (alle unter `pneuma-combattools`).
- **Flags:**
  - Scene-Flag `navPlaced` (`flags.pneuma-combat-hud-dx`).
  - Item-Flag `weather` (UUID der Vorlage) an gesetzten Wetter-Items.
  - Gelesen werden Flags der Combat Tools an Combat und Combatants (`flags.pneuma-combattools.*`).
  - `update-path.js` prüft außerdem `flags.pneuma-scenetools.vehicleFootprint`. Das ist ein Flag eines weiteren Moduls („pneuma-scenetools“), das dX sonst nicht braucht.
- **Eigener Hook:** `pneumaCombatBarDockChanged` (wird bei Änderung des geteilten Layouts ausgelöst).
- **Eigene Datensätze:** keine. Neue Einträge sind z. B. neue Tönungsvorlagen in `TINT_PRESETS` und `TINT_DEFAULTS` (combat-bar.js).

## 5. Kompatibilität
- Nur Foundry VTT V13 (minimum und maximum 13, verified 13.351). Für V12: v1.0.39, Branch `foundry-v12`. System `cyberpunk-red-core`.
- **Pflicht:** Pneuma's Combat Tools (`pneuma-combattools`, Original von GMPneuma). Ohne aktive Combat Tools registriert dX nichts und zeigt nur eine dauerhafte Fehlermeldung (`main.js`, `init`).
  - Ab v2.0.0: Combat Tools **2.0.x**. Für V12 galt 1.0.6.
  - Optional: Pneuma's Visual Tools 2.0.x (`#pvt-bottom-dock`, Hook `pvtBottomDockChanged`).
  - Das Add-on hängt an deren DOM:
  - `#pneuma-eye-hud` (Biomonitor)
  - `#pneuma-eye-attachments` (Bereich darunter)
  - `.col.right.pneuma-combat-column` (Spalte im Token HUD)
  - an Settings, Flags und Socket der Combat Tools
- Verwendete Foundry-APIs:
  - Hooks `init`, `ready`, `canvasReady`, `canvasTearDown`, `controlToken`, `refreshToken`, `updateToken`, `updateCombat`, `updateCombatant`, `updateSetting`, `clientSettingChanged`, `renderTokenHUD`, `renderSettingsConfig`, `renderSceneNavigation`, `renderHotbar`.
  - Dazu Hook-Schleifen: `combat-bar.js` (u. a. `renderPlayers`, `renderSceneControls`, `renderSidebar`, `collapseSidebar`, `renderCombatTracker`, `create/deleteToken`, `updateActor`, `updateUser`, `userConnected`, `create/deleteCombat`, `create/deleteCombatant`), `main.js` (`controlToken`, `canvasReady`, `deleteToken`), `readouts.js` und `scene-nav.js`.
  - Prototyp-Patch an `CONFIG.ui.nav` (`SceneNavigation._prepareContext`).
  - ApplicationV2 (Einstellungsfenster), DialogV2 (Initiative), `_onCombatantControl` des Combat Trackers, `CONFIG.Token.rulerClass`.
  - V13-Hooks übergeben HTMLElements, kein jQuery. `html[0]` ist bei Formularen das erste Eingabefeld und darf nicht benutzt werden.
  - `Scene.updateDocuments` (`navOrder`).
  - `game.socket` über den Kanal der Combat Tools.

## 6. Zusammenspiel mit den anderen Modulen
- **cpr-net-architecture:**
  - Kein gemeinsamer Code.
  - Das NET-Modul öffnet über „Toggle Combat State“ die Bar von dX, wenn es aktiv ist (setzt `combatBarMinimized`).
  - Die REZ-Leiste der Bar zeigt Black ICE und Demons aus den NET-Kämpfen.
  - `hud-compat.js` entfernt z. B. den doppelten Button „Toggle Combat State“.
  - Beide Module stammen aus derselben GM-Edit-Fassung von Pneuma's Combat Tools, ohne gemeinsame Bibliothek.
- **nc-atlas-map:** kein Zusammenhang.

## 7. Regeln für die Arbeit am Modul
- **Repo:** github.com/Dantocks/combat-hud-dx, **privat**. Lokal: `E:\DEV\pneuma-combat-hud-dx`, Branch `main`.
  - Die Sichtbarkeit (privat oder öffentlich) entscheide ich. Nicht ohne mich ändern.
  - Solange es privat ist, liefern Manifest- und download-URL für andere einen 404-Fehler.
  - Releases: Tag `v<Version>`, Titel `v<Version>`, ohne Text. Dateien: `module.json` und `pneuma-combat-hud-dx_v<Version>.zip`, als „Latest“ markiert. Erster so angelegter Release: v1.0.37.
  - `core.autocrlf=false` im Repo, die Dateien bleiben mit LF-Zeilenenden wie in Foundry.
- Bisher wird das Modul bewusst **ohne Ankündigungen** geführt: **keine Release- und keine Discord-Texte**, außer ich bitte ausdrücklich darum.
- Es enthält Code aus Pneuma's Combat Tools (GMPneuma). Der Hinweis darauf und auf die Homebrew Content Policy von R. Talsorian bleibt in README, Beschreibung und Kopfkommentar.
- In allen Texten das Modul **nie „Fork“ nennen**, sondern „unofficial add-on for Pneuma's Combat Tools“.
  - Ausnahme bisher: Die Changelog-Zeile v1.0.0 in `main.js` sagt noch „dX fork gmedit.111“. Umformulieren nur mit Versionssprung und nach meinem „Go“.
- Code wird **nur nach meinem ausdrücklichen „Go“** geändert. Vor größeren Features die Details abstimmen.
- Mit mir wird **Deutsch** gesprochen. UI- und README-Texte sind **Englisch**.
- Bei jeder Änderung:
  - Version in `module.json` erhöhen, auch die download-URL darin.
  - Changelog-Zeile oben in main.js.
  - Auslieferung als Zip mit Version im Dateinamen. Die Dateien liegen direkt im Zip.
  - Die aktuelle Version steht in `module.json`.

## 8. Bekannte Probleme und offene Ideen
- Szenen-Navigation (Ordnerfilter, Schloss, Drag) ist nur mit nachgebauten Testumgebungen geprüft, nicht systematisch in echtem Foundry.
- Alles hängt an DOM und Klassennamen der Combat Tools. Ein Update der Combat Tools kann Biomonitor-Layout, Readouts und HUD-Aufräumen brechen.
- Szenen aus gewählten Ordnern erscheinen auch ohne „Show in Navigation“. Das ist gewollt.
- Offene Ideen: [unklar – bitte prüfen].

## 9. Testen
- Syntax: `node --check` für jede Datei in `scripts/`, dafür als `.mjs` kopieren (sonst meldet Node fälschlich Fehler bei `import`/`export`). Node.js ist auf dem Desktop-PC **nicht installiert**. Ersatz: die Foundry-Exe mit `ELECTRON_RUN_AS_NODE=1` als Node benutzen. **Nie ohne diese Variable starten**, sonst öffnet sich ein zweites Foundry.
- **Foundry-Data-Ordner auf dem Desktop-PC:** nicht der Standard unter `%LOCALAPPDATA%`, sondern laut `Config\options.json` `E:\FoundryVTTBackup\ubuntu\foundryuserdata\Data`. Das Modul liegt dort unter `Data\modules\pneuma-combat-hud-dx`.
- Bisher gab es Browser-Tests mit Playwright gegen nachgebaute Seiten, z. B. Szenenleiste und Biomonitor. Sie lagen nur in Claudes Arbeitsordner und sind nicht Teil des Repos.
- v2.0.0 wurde mit Foundrys echtem V13-Client (13.351), dem CPR-System und den Combat Tools geprüft, aber mit erfundener Welt und ohne echten Server. Ein Test im echten Foundry steht noch aus.
- In echtem Foundry:
  1. Zip auf dem Desktop-PC in `Data/modules/pneuma-combat-hud-dx/` entpacken. Pneuma's Combat Tools muss aktiv sein.
  2. Foundry neu laden.
  3. GM: Kampf mit Tokens starten (auch mit Black ICE), Bar, Tönung, Biomonitor, Readouts und Szenenleiste prüfen.
  4. Mit einem zweiten Browser-Login als Spieler prüfen: eigene Portrait-Größe, Biomonitor, keine Szenen-Navigation-Funktionen.
- Wenn alles läuft, den Stand mit dem Sync-Skript vom Desktop auf den Oracle-Server übertragen. Der Server ist die LIVE-Maschine.
