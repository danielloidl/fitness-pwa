# Design-Checkliste (iOS-Stil)

Für den kalten Review und für alle späteren Aufgaben (C, E, G, F). Jeder Punkt: Regel – Beleg.
`[x]` = geprüft, Beleg dahinter. `[ ]` = nicht geprüft (ehrlich offen).
Messungen: Headless Edge, 390×844 px, DPR 2, Safe-Area-Emulation (oben 47, unten 34), hell und dunkel; Screenshots und Rohwerte in `docs/screenshots/` (`messung.json`).

## Checkliste

- [x] **Tab-Bar unten mit Blur und Safe-Area** – `src/app/TabBar.tsx`: `fixed bottom-0`, `bg-bar` (88 % Deckkraft) + `backdrop-blur-xl`, `padding-bottom: env(safe-area-inset-bottom)`; 4 Tabs, aktiver Tab `text-accent`. Beleg: `training-hell.png` (Tab 49 px + 34 px Safe-Area), Test `AppRoutes.test.tsx` (4 Tabs, `aria-current`).
- [x] **Large Title** – `Page` (`src/ui/Page.tsx`): 34 pt fett (`text-large-title`); beim Scrollen blendet die Blur-Leiste den kompakten Titel ein (Schwelle = gemessene Leistenhöhe). Beleg: `demo-2-hell.png` (kompakter Titel „Demo“ sichtbar).
- [x] **Gruppierte Listen (inset grouped)** – `ListGroup`/`ListRow`: abgerundete Gruppe auf grauem Grund, Trennlinie mit Einzug, Chevron, Zeilen ≥ 44 pt. Beleg: `demo-1-hell.png`, Test `components.test.tsx`.
- [x] **Karten: Radius und Schatten** – `Card`: 12 px (`rounded-card`), `shadow-card` (hell dezent, dunkel keiner), kein harter Rahmen. Beleg: `demo-1-*.png`.
- [x] **Touch-Flächen ≥ 44 pt** – alle tippbaren Elemente `min-h-11` (44 px) bzw. Tab 49 px. Beleg: `messung.json` → `smallTargets` ist in allen Szenen leer (button, a, input, select, `[role=radio]`), Tests prüfen `min-h-11`/`min-w-11`.
- [x] **Eingabefelder ≥ 16 px** – `input, select, textarea` = 17 px. Beleg: `messung.json` → `minInputFont` 17.
- [x] **Dark Mode vollständig** – automatisch über `prefers-color-scheme`; iOS-Systemfarben als Tokens. Beleg: alle `*-dunkel.png`.
- [x] **Tokens statt Hex in Komponenten** – Farben nur als Token-Klassen (`bg-card`, `text-label-2`, `text-accent`, `text-on-warning` …). Beleg: `grep -rnE "#[0-9a-fA-F]{3,8}\b" src --include=*.tsx --include=*.ts` → 0 Treffer; Hex nur in `src/index.css`.
- [x] **Safe-Areas oben/unten/seitlich** – `--sat/--sab/--sal/--sar` (`env(safe-area-inset-*)`); oben Navigationsleiste, unten Tab-Bar und Sheet, seitlich `body`. Beleg: Emulation 47/34 px in allen Screenshots. **Offen:** seitliche Insets (Querformat) nicht visuell geprüft.
- [x] **Kein horizontales Scrollen bei 390 px** – `messung.json` → `scrollWidth` = 390 auf allen Seiten und /demo (hell + dunkel).
- [x] **Animationen 150–300 ms, `prefers-reduced-motion`** – Seitenwechsel 220 ms, Sheet 300 ms, Dialog 200 ms, Press-State 150 ms; bei reduzierter Bewegung ~0 ms (`index.css`). Beleg: CSS-Dauern; **nicht** visuell/flüssig gemessen.
- [x] **Leerzustände/Fehlertexte deutsch und verständlich** – `EmptyState` (Icon, Titel, Text, optional Button; `tone="error"` = Alert), `Notice`, Feldfehler, `ErrorBoundary` („Etwas ist schiefgelaufen“ + „Neu laden“), Ladeindikator. Beleg: `demo-3/4-*.png`, Tests `components.test.tsx`, `AppRoutes.test.tsx`.
- [x] **Häufige Aktionen mit wenigen Taps (Hinweis für C/E/G)** – Beleg aus der Code-Lage (H4): Satz loggen – im laufenden Training „Satz hinzufügen“ → „Satz speichern“ = 2 Taps, Gewicht/Wdh. aus dem vorigen Satz bzw. „Letztes Mal“ vorbelegt (`workoutBlocks.suggestSet`, `SetSheet`); erste Übung: Training starten → Übung hinzufügen → Übung wählen → Satz speichern = 4 Taps. Essen hinzufügen – zuletzt benutzte Lebensmittel oben, letzte Menge vorbelegt (`orderFoodsByRecency`, `lastAmountFor`), ein Tap „Hinzufügen“. **H5 (Skript, Headless Edge):** Taps gezählt (siehe Abschnitt „H5-Screenshot-Runde“): erster Satz eines neuen Trainings 4 Taps, weiterer Satz im laufenden Training 2 Taps, Essen hinzufügen 3 Taps. **Offen:** Tap-Zählung am echten Gerät (Daniel, K16).
- [x] **Einheiten kg/kcal/g, deutsches Zahlenformat** – Einheit als Suffix im Feld (`unit="kg"`); Anzeige über `formatValue` (1.840, 81,5) und `formatUnit` (geschütztes Leerzeichen zwischen Zahl und Einheit: `82,5 kg`). **Features müssen `formatValue`/`formatUnit` nutzen**, keine eigene Formatierung. Beleg: Tests `components.test.tsx`, Demo.
- [x] **Komponenten aus `src/ui` statt Eigenbau** – Code-Prüfung (H4): keine Hex-Farben außerhalb `src/index.css`, kein `text-success`/`text-warning` als Textfarbe, keine Eigenbau-Overlays (nur `TabBar` ist `fixed`, kein Overlay), keine eigene Zahlenformatierung für die Anzeige (`toFixed`/`Intl.NumberFormat`: 0 Treffer). Rohe Elemente in `src/features`: 2 Zurück-/Ziel-Buttons mit `min-h-11 min-w-11 pressable` (`WorkoutDetail`, `essen/SummaryCard`) und ein verstecktes Datei-`<input>` (Import). Bewusst tolerierte Stellen: `.replace('.', ',')` nur zur Vorbelegung von Eingabefeldern (`essen/forms.ts`, `gewicht/gewichtLogik.ts`, `WorkoutDetail`), `toLocaleString('de-AT')` für das Exportdatum (`EinstellungenPage`).
- [x] **Barrierearm / Tastatur** – Rollen und deutsche aria-Labels (`IconButton label`, `role=dialog/alertdialog`, Diagramm `role=img` mit Beschreibung), sichtbarer Fokus. Overlays: Fokusfalle, Hintergrund `inert`, Escape nur für das oberste Overlay, Fokus zurück zum Auslöser; `SegmentedControl` mit Pfeiltasten (Roving-Tabindex). Beleg: `Sheet.test.tsx`, `ConfirmDialog.test.tsx`, `fields.test.tsx`.
- [x] **Scroll-Sperre hinter Overlays (iOS)** – `body { position: fixed; top: -scrollY }` + `html { overflow: hidden }`, Zähler für verschachtelte Overlays, exaktes Zurücksetzen. Beleg: `Sheet.test.tsx`. **Offen:** Verhalten auf echtem iOS-Safari.
- [x] **Seitenwechsel startet oben** – `window.scrollTo(0, 0)` bei Routenwechsel. Beleg: `AppRoutes.test.tsx`.
- [x] **Kontrast WCAG AA (≥ 4,5:1 für Text)** – siehe Abschnitt „Kontrast“ (berechnet, alle Paare ≥ 4,5:1).
- [ ] **Gerätetest iPhone (Safari/PWA)** – nicht geprüft.
- [ ] **Tastaturhöhe im Sheet (Eingabefelder nicht verdeckt)** – nicht geprüft.
- [ ] **Blur (`backdrop-filter`) auf echter GPU** – nicht geprüft; im Headless-Browser ist der Blur schwach, deshalb Leistenhintergrund 88 % deckend.

## H5-Screenshot-Runde (fertige App, Basis dfd8863)

Alle Belege unter `docs/screenshots/h5/` (`<kürzel>-…-hell|dunkel.png`, Rohwerte `messung-hell.json`, `messung-dunkel.json`). Headless Edge, 390×844, DPR 2, Safe-Area-Emulation oben 47 / unten 34 (`Emulation.setSafeAreaInsetsOverride`), `prefers-color-scheme` per CDP, Testdaten per Einmal-Seed in IndexedDB.

- [x] **Kein horizontales Scrollen** – `scrollWidth` = 390 in allen gemessenen Zuständen (hell + dunkel).
- [x] **Touch-Flächen ≥ 44 px** – `smallTargets` leer in allen Zuständen.
- [x] **Eingabeschrift ≥ 16 px** – `minInputFont` = 17 in allen Zuständen mit Eingabefeld.
- [x] **ListRow-Trennlinie bis Zeilenende, letzte Zeile ohne Linie, Zeile mit Button** – `t4-training-vorlagen-liste-*.png`, `t2b-training-gefuellt-ende-tabbar-*.png`.
- [x] **Button „Aus Vorlage“ ohne Umbruch** – `t2-training-gefuellt-*.png`.
- [x] **Datumsnavigation Essen** – `e2b-essen-datumsnavigation-vortag-*.png`.
- [x] **Tab-Bar mit Safe-Area** – in allen Screenshots (49 px Leiste + 34 px unten).
- **Offen (nur echtes iPhone):** echte Safe-Areas/Notch, Tastaturhöhe, Blur auf echter GPU, Animationsflüssigkeit, seitliche Insets (Querformat).

## H5c-Screenshot-Nachlauf (nach Härtung H7, Basis e3b9c26)

Belege unter `docs/screenshots/h5c/` (`h5c-<nr>-…-hell|dunkel.png`, `messung-hell.json`, `messung-dunkel.json` inkl. `notes`). Gleiche Methode wie H5 (Headless Edge, 390×844, DPR 2, Safe-Area 47/34, Seed per IndexedDB, Fehler per Flag: `indexedDB.open` bzw. `IDBDatabase.transaction` schlägt fehl).

- [x] **Messung** – `scrollWidth` = 390, `smallTargets` leer, `minInputFont` ≥ 17 in allen h5c-Zuständen (hell + dunkel).
- [x] **Einstellungen: Sicherung bereit / Importvorschau / Zweitschritt in der Vorschau / Dialog mit Warntext / Download-Fallback / Lesefehler** – `h5c-1` bis `h5c-6`.
- [x] **Essen: Zieltag im Sheet, Eintrag für Nachbartag, Aktualisierungsfehler, Ziel überschritten (progressbar)** – `h5c-8` bis `h5c-11`.
- [x] **Training: Satz-Sheet, Fehler beim Öffnen** – `h5c-12a/b`.
- **Befund:** Nach „Zuerst aktuelle Daten sichern“ liegt „Sicherung speichern/teilen“ unterhalb der Tab-Bar (nicht ohne Scrollen sichtbar), siehe `h5c-3a`; der Block in der Vorschau ist schmaler als die übrigen Elemente (`h5c-3b`).

## Offen / Einschränkungen

- `inert` wird erst ab iOS 15.5 unterstützt; darunter greift nur die Fokusfalle + `aria-modal`.
- Die Platzhalterfarbe `label-2` unterscheidet sich kaum von eingegebenem Text (AA-Kompromiss: Platzhalter müssen ≥ 4,5:1 haben).
- Siehe außerdem die offenen `[ ]`-Punkte oben (Gerätetest iPhone, Tastaturhöhe im Sheet, Blur auf echter GPU).

## Kontrast

Berechnet nach WCAG 2.x (relative Luminanz; halbtransparente Farben auf dem jeweiligen Hintergrund zusammengesetzt). Ziel: Text ≥ 4,5:1. Nicht-Text (Chevron, Trennlinien, Platzhalter-Icons mit `label-3`) ist dekorativ und nicht Teil der Messung. Platzhaltertext in Feldern nutzt `label-2`.

Token-Werte: hell `label-2 #606066`, `accent`/`accent-fill #0060C0`, `danger #C70012`; dunkel `label-2` = 60 % Weiß-Ton auf dem Hintergrund, `accent #0A84FF`, `accent-fill #0A6CD6` (weiße Schrift), `danger #FF453A`, `on-danger` schwarz. Hinweis: Das iOS-Standardblau `#007AFF` (4,0:1) und das Standard-Sekundärlabel (3,1:1) hätten AA verfehlt und wurden deshalb abgedunkelt.

| Modus | Farbe | Hintergrund | Verhältnis |
|---|---|---|---|
| hell | Primärtext (label) | Seitenhintergrund | 18,82:1 |
| hell | Sekundärtext (label-2) | Seitenhintergrund | 5,60:1 |
| hell | Akzent-Text (accent) | Seitenhintergrund | 5,48:1 |
| hell | Fehler-Text (danger) | Seitenhintergrund | 5,48:1 |
| hell | Primärtext (label) | Karte | 21,00:1 |
| hell | Sekundärtext (label-2) | Karte | 6,25:1 |
| hell | Akzent-Text (accent) | Karte | 6,11:1 |
| hell | Fehler-Text (danger) | Karte | 6,11:1 |
| hell | Weiß (on-accent) | Primär-Button / Badge (accent-fill) | 6,11:1 |
| hell | on-danger (weiß) | Badge danger | 6,11:1 |
| hell | on-warning (schwarz) | Badge warning | 9,55:1 |
| hell | on-success (schwarz) | Badge success | 9,46:1 |
| hell | Primärtext | Aktives Segment | 21,00:1 |
| dunkel | Primärtext (label) | Seitenhintergrund | 21,00:1 |
| dunkel | Sekundärtext (label-2) | Seitenhintergrund | 6,36:1 |
| dunkel | Akzent-Text (accent) | Seitenhintergrund | 5,76:1 |
| dunkel | Fehler-Text (danger) | Seitenhintergrund | 6,16:1 |
| dunkel | Primärtext (label) | Karte | 17,01:1 |
| dunkel | Sekundärtext (label-2) | Karte | 5,94:1 |
| dunkel | Akzent-Text (accent) | Karte | 4,66:1 |
| dunkel | Fehler-Text (danger) | Karte | 4,99:1 |
| dunkel | Weiß (on-accent) | Primär-Button / Badge (accent-fill) | 5,09:1 |
| dunkel | on-danger (schwarz) | Badge danger | 6,16:1 |
| dunkel | on-warning (schwarz) | Badge warning | 10,22:1 |
| dunkel | on-success (schwarz) | Badge success | 10,39:1 |
| dunkel | Primärtext | Aktives Segment | 5,99:1 |

Regel für Features: Texte nur mit `text-label`, `text-label-2`, `text-accent`, `text-danger` (auf `bg-bg` oder `bg-card`); farbige Flächen nur mit den passenden `text-on-*`-Token. `text-success`/`text-warning` **nicht** für Text verwenden (nur als Fläche/Streifen). Sekundär-/Destruktiv-Buttons liegen auf `bg-card`, nicht auf einer Transparenzfläche.

## Verwendung der Komponenten

Alles aus `import { … } from '../../ui'` (Pfad je nach Ordner).

```tsx
// Seite mit Large Title und Aktion oben rechts
<Page title="Training" trailing={<IconButton label="Training starten" onClick={start}><PlusIcon /></IconButton>}>
  …
</Page>

// Gruppierte Liste mit Abschnitt; Zahlen immer über formatUnit (deutsches Format + geschütztes Leerzeichen)
<SectionHeader>Übungen</SectionHeader>
<ListGroup footer="Tippen zum Bearbeiten">
  <ListRow title="Bankdrücken" subtitle="Brust" value={formatUnit(82.5, 'kg')} onClick={() => edit(id)} />
  <ListRow title="Löschen" destructive onClick={() => setConfirm(true)} />
</ListGroup>

// Leerzustand mit Aktion
<EmptyState icon={<DumbbellIcon width={56} height={56} />} title="Noch keine Übungen"
  text="Lege deine erste Übung an." actionLabel="Übung anlegen" onAction={() => setOpen(true)} />

// Sheet zum Anlegen/Bearbeiten (Felder: Strings; Zahl mit parseDecimal)
<Sheet open={open} onClose={() => setOpen(false)} title="Neue Übung">
  <TextField label="Name" value={name} onChange={setName} error={fehler} />
  <NumberField label="Gewicht" unit="kg" value={kg} onChange={setKg} />   {/* parseDecimal(kg) → 82.5 | null */}
  <Select label="Muskelgruppe" value={g} onChange={setG} options={[{ value: 'brust', label: 'Brust' }]} />
  <Button fullWidth size="large" onClick={save}>Speichern</Button>
</Sheet>

// Bestätigung (Alert-Stil) – darf aus einem offenen Sheet geöffnet werden, Escape schließt zuerst den Dialog
<ConfirmDialog open={open} title="Übung löschen?" message="Das kann nicht rückgängig gemacht werden."
  confirmLabel="Löschen" destructive onConfirm={remove} onCancel={() => setOpen(false)} />

// Diagramm (recharts wird lazy nachgeladen; < 2 Punkte → Leerzustand). x = fertig formatierter Text
<LineChart data={[{ x: '01.11.', y: 82.4 }, { x: '04.11.', y: 82.1 }]} unit="kg" label="Körpergewicht" />

// Hinweise, Etiketten, Karten, Segmente
<Notice tone="error">Das Gewicht muss größer als 0 sein.</Notice>
<Badge tone="warning">Neuer Rekord</Badge>
<Card>…</Card>
<SegmentedControl label="Mahlzeit" value={m} onChange={setM} options={[{ value: 'f', label: 'Frühstück' }, …]} />
```

Eigene Overlays: `useOverlay({ open, containerRef, initialFocusRef, onEscape })` aus `src/ui` verwenden (Escape-Stapel, Fokusfalle, Inert, Scroll-Sperre), nicht selbst bauen.

Farben: `bg-bg` (Seitenhintergrund), `bg-card`, `bg-fill`, `text-label` / `text-label-2` / `text-label-3` (nur dekorativ), `text-accent`, `text-danger`, `border-sep`. Schrift: `text-large-title`, `text-title-1`, `text-title-2`, `text-body` (17), `text-callout` (16), `text-footnote` (13), `text-caption` (12). Eigene tippbare Elemente: `min-h-11 min-w-11` und `pressable`.

Demo aller Komponenten: Route `/demo` (`#/demo`, nicht in der Tab-Bar); `?sheet=1` / `?confirm=1` öffnen Sheet/Dialog direkt. Nur im Entwicklungsmodus (`import.meta.env.DEV`), im Produktivbuild nicht enthalten (H5c: `#/demo` fällt dort auf `/training` zurück).
