# Design-Checkliste („Hell & modern“, Welle 7)

Für den kalten Review und für alle späteren Aufgaben (M2, M3). Maßgeblich ist `docs/design/spezifikation.md`. Jeder Punkt: Regel – Beleg.
`[x]` = geprüft, Beleg dahinter. `[ ]` = nicht geprüft (ehrlich offen).
Messungen M1: Headless Edge, 390×844 px, DPR 2, Safe-Area-Emulation (oben 47, unten 34); Screenshots und Rohwerte in `src/app/screenshots-m1/` (`messung.json`).

## Checkliste

- [x] **Tab-Leiste als Pill, nicht fixed (K22)** – `src/app/TabBar.tsx`: letztes Flex-Element der App-Spalte unter `[data-scroll-container]`, kein `fixed`, kein Blur; Pill 64 px, `bg-bar`, `shadow-bar`, darunter 8 px + `--sab`. Reihenfolge Essen · Training · Gewicht · Einstellungen, aktiv `bg-accent-soft text-on-accent-soft` + `aria-current`. Beleg: `AppRoutes.test.tsx`.
- [x] **Nur der Inhalt scrollt** – App-Wurzel `fixed inset-0` (einzige Höhenquelle, seitliche Safe-Area nur hier), `html`/`body` ohne Scrollen. Ein neuer Seitenbereich darf keinen zweiten Scroll-Container, kein eigenes `vh`/`dvh` und kein zusätzliches seitliches Safe-Area-Padding einführen. Beleg: `AppRoutes.test.tsx` („Layoutstruktur“).
- [x] **Scroll-Sperre hinter Overlays** – `useOverlay` sperrt `[data-scroll-container]` (overflow hidden, Position gemerkt, Zähler für verschachtelte Overlays). Beleg: `Sheet.test.tsx`. **Offen:** echtes iOS-Safari.
- [x] **Seitenwechsel startet oben** – `scrollTop = 0` am Scroll-Container (nicht am Fenster); unbekannte Pfade fallen auf `/essen` zurück. Beleg: `AppRoutes.test.tsx`.
- [x] **Theme Hell/Dunkel/System, Standard Hell (K23)** – `public/theme-init.js` vor dem ersten Zeichnen, `useTheme()` zur Laufzeit; Werte einmal in `src/index.css`. Beleg: `theme.test.tsx`, `designTokens.test.ts`, `csp.test.ts`. **Offen:** Auswahl in den Einstellungen (M3).
- [x] **Large Title und Aktionen in einer Zeile** – `Page`: kein leerer Streifen über dem Titel (Titel bei Safe-Area + 3 px, vorher + 44 px); beim Wegscrollen erscheint die Leiste mit kompaktem Titel, die Aktionen bleiben stehen. Beleg: `Page.test.tsx`, `screenshots-m1/kopf/`.
- [x] **Tokens statt Hex** – Farben nur als Token-Klassen bzw. `var(--c-…)`; Hex nur in `src/index.css` (Ausnahmen außerhalb von `src/ui`: `index.html` für `theme-color` und die zwei Manifest-Farben in `vite.config.ts`, Abgleich im Test). Beleg: `grep -rnE "#[0-9a-fA-F]{3,8}\b" src --include=*.tsx --include=*.ts --exclude=*.test.*` → 0 Treffer.
- [x] **Touch-Flächen ≥ 44 px** – Buttons, Zeilen, Segmente, Wochentage `min-h-11`, Tabs 52 px. Beleg: `messung.json` (`smallTargets`), Tests.
- [x] **Eingabefelder ≥ 17 px** – Beleg: `messung.json` (`minInputFont`).
- [x] **Kein horizontales Scrollen bei 390 px** – Beleg: `messung.json` (`scrollWidth`).
- [x] **Bewegung nur ohne `prefers-reduced-motion`** – Ring 600 ms, Balken 400 ms (`motion-safe:`); Seite 220 ms, Sheet 300 ms, Press 150 ms. Beleg: Tests, `index.css`. **Nicht** auf Flüssigkeit gemessen.
- [x] **Grafik auch als Text** – Ring `role=img` mit allen Zahlen, Makro-Balken `progressbar`, Diagramm mit Beschreibung; „über Ziel“ steht als Text da. Beleg: `redesign.test.tsx`.
- [x] **Häufige Aktionen mit wenigen Taps (K16)** – gemessen in M3 (worker2, Skript mit echten Tipps und Datenbank-Prüfung, Headless 390×844): erster Satz eines neuen Trainings **4** Taps, weiterer Satz **2**, erster Satz über die Vorlagenkarte **3**. Essen hinzufügen (M2, Skript mit echten Tipps und Datenbank-Prüfung, 390×844): zuletzt verwendetes Lebensmittel **3** Taps, neuer Treffer aus der Liste **3** (Texteingaben nicht gezählt) – wie H5. **Offen:** Zählung am echten Gerät (Daniel).
- [x] **Komponenten aus `src/ui` statt Eigenbau** – keine eigenen Overlays, Farben nur als Tokens, Anzeige-Zahlen nur über `formatValue`/`formatUnit`; Icons aus `src/ui` (u. a. `PlayIcon`, `CheckIcon`, `ChevronRightIcon`). Fehlt etwas, wird es in `src/ui` ergänzt.
- [x] **Einheiten und deutsches Zahlenformat** – nur `formatValue`/`formatUnit`. Beleg: Tests.
- [x] **Leerzustände/Fehlertexte deutsch** – `EmptyState`, `Notice`, Feldfehler, `ErrorBoundary`.
- [x] **Tastatur/Screenreader** – deutsche aria-Labels, Fokusfalle, `inert`, Escape-Stapel, Roving-Tabindex im `SegmentedControl`.
- [x] **Kontrast** – alle Paare erfüllen AA (`node docs/design/kontrast.mjs`, Exit 0); `designTokens.test.ts` gleicht `index.css` mit der Palette des Skripts ab.
- [ ] **Gerätetest iPhone (Safari/PWA)** – gerundete Schrift (`ui-rounded`; Windows zeigt den Ersatz), Farb- und Schattenwirkung (OLED), Tastaturhöhe im Sheet, Sheet und Dialog im Dunkelmodus gut von der abgedunkelten Fläche unterscheidbar.

## iPhone-Abnahme: Statusleiste und App-Start

`apple-mobile-web-app-status-bar-style` steht auf `default` (vorher `black-translucent`: weiße Schrift auf dem hellen Standard). Beleg für die Wahl: Apples (archivierte) Safari HTML Reference – bei `default` erscheint die Statusleiste normal; ein Kommentar im WebKit-Bugtracker (Bug 317153) rät, den Eintrag `black-translucent` zu entfernen; Berichte in Bug 301994 beschreiben seit iOS 26.1 einen Schleier über der Seite. **Am Gerät nicht geprüft**, daher abzunehmen:

- [ ] Vor dem Neu-Anlegen **zuerst Daten exportieren** (Einstellungen). iOS übernimmt den Statusleisten-Stil vermutlich nur beim Anlegen des Symbols; beim Entfernen des Symbols können die App-Daten verloren gehen.
- [ ] Hell: Uhr und Akku sind lesbar, die Leiste passt farblich zur Seite.
- [ ] Dunkel und System: Uhr und Akku sind lesbar (welche Farbe iOS bei `default` nimmt, ist nicht belegt – auch bei Theme ≠ Gerätemodus ansehen).
- [ ] Oben kein doppelter Abstand und kein Streifen: `Page` nutzt `--sat`, das bei `default` nach Berichten 0 ist.
- [ ] Unten sitzt die Tab-Leiste richtig (Berichte nennen verschobene Viewport-Höhen ohne `black-translucent`, WebKit-Bug 316008).

**Bekannte Einschränkung:** Das Manifest hat feste Startfarben (`theme_color`/`background_color` = `#F4F5F7`). Wer Dunkel nutzt, kann beim Kaltstart kurz eine helle Fläche sehen; `theme-init.js` wirkt erst, wenn das Dokument geladen ist.

Mindestversion: `theme-init.js` nutzt `catch {` ohne Variable (iOS 11.3 oder neuer).

## Farben und Kontrast (Spec §3)

Text (Ziel ≥ 4,5:1):

| Paar | Hell | Dunkel |
|---|---|---|
| label auf bg / card | 16,60 / 18,11 | 17,31 / 15,47 |
| label auf card-2 | 15,86 | 13,72 |
| label-2 auf bg / card / card-2 | 5,80 / 6,32 / 5,54 | 8,19 / 7,32 / 6,49 |
| accent auf bg / card / card-2 | 4,91 / 5,35 / 4,69 | 10,17 / 9,08 / 8,06 |
| on-accent auf accent-fill | 5,35 | 7,93 |
| on-accent-soft auf accent-soft | 6,14 | 9,22 |
| protein-/carbs-/fat-text auf card | 6,83 / 5,10 / 5,60 | 6,73 / 9,30 / 7,14 |
| danger auf card / bg | 5,83 / 5,34 | 6,06 / 6,78 |
| on-danger auf danger | 5,83 | 6,50 |
| on-warning auf warning | 8,40 | 9,97 |

Grafik (Ziel ≥ 3:1, gegen Karte / Spur): ring 4,10 / 3,31 (dunkel 9,08 / 7,11), protein 5,13 / 4,14 (5,67 / 4,44), carbs 3,76 / 3,03 (9,30 / 7,28), fat 4,42 / 3,57 (6,46 / 5,06).

Regeln für Features:
- Text nur mit `text-label`, `text-label-2`, `text-accent`, `text-danger`; auf farbigen Flächen das passende `text-on-*`.
- `text-label-3` nur dekorativ.
- `bg-protein`/`bg-carbs`/`bg-fat` sind Balken- und Punktfarben, **nie Textfarbe**. Farbiger Makrotext nur mit `text-protein-text`, `text-carbs-text`, `text-fat-text`.
- `warning`/`success` nie als Textfarbe, nur als Fläche mit `on-*`.
- Ziel überschritten immer auch als Text, nicht nur rot.

## Verwendung der Komponenten

Alles aus `import { … } from '../../ui'`. Zahlen über `formatValue`/`formatUnit`.

```tsx
<Page title="Essen" trailing={<IconButton label="Vorherige Woche" onClick={zurueck}><ChevronLeftIcon /></IconButton>}>…</Page>

// Wochenstreifen: Daten als 'YYYY-MM-DD'; marked = Tage mit Einträgen; weekDays(tag) liefert Mo–So
<WeekStrip selected={tag} today={heute} marked={tageMitEintraegen} onSelect={setTag} isDisabled={(d) => d > heute} />

// Hero-Karte mit Kopf, Kalorien-Ring und Makros (ohne Ziel: goal weglassen, onSetGoal setzen)
<Card hero heading="Heute" action={<Button variant="text" onClick={ziel}>Ziel ändern</Button>}>
  <CalorieRing consumed={972} goal={goals?.kcal} onSetGoal={ziel} />
  <div className="grid grid-cols-3 gap-3">
    <MacroBar label="Eiweiß" macro="protein" value={94} goal={goals?.protein} />
    …
  </div>
</Card>

<ListGroup footer="Tippen zum Bearbeiten">
  <ListRow title="Haferflocken" subtitle="80 g" value={formatUnit(298, 'kcal')} leading={<Avatar name="Haferflocken" />} onClick={edit} />
</ListGroup>

<Button fullWidth size="large">Speichern</Button>                 {/* primary */}
<Button variant="soft">Aus Vorlage</Button>                        {/* secondary = Alias von soft */}
<Button variant="gray">Heute</Button>
<Button variant="text">Alle anzeigen</Button>
<Button variant="destructive">Löschen</Button>
<IconButton label="Hinzufügen"><PlusIcon /></IconButton>          {/* tone="accent"|"danger"|"neutral", filled={false} ohne Kreis */}
<Badge tone="run">Läuft</Badge> <Badge tone="record">Rekord</Badge>

<LineChart data={punkte} unit="kg" label="Körpergewicht" area />

// Theme (für die Einstellungen in M3)
const { theme, setTheme } = useTheme()
<SegmentedControl label="Darstellung" value={theme} onChange={setTheme} options={THEME_OPTIONS} />

<Sheet open={open} onClose={close} title="Neue Übung">
  <TextField label="Name" value={name} onChange={setName} error={fehler} />
  <NumberField label="Gewicht" unit="kg" value={kg} onChange={setKg} />
  <Button fullWidth size="large" onClick={save}>Speichern</Button>
</Sheet>
<ConfirmDialog open={open} title="Übung löschen?" message="Das kann nicht rückgängig gemacht werden." confirmLabel="Löschen" destructive onConfirm={remove} onCancel={close} />
```

Eigene Overlays: `useOverlay` aus `src/ui` verwenden. Schrift: `text-display`, `text-large-title`, `text-title-1`, `text-title-2`, `text-headline`, `text-body`, `text-callout`, `text-footnote`, `text-caption`; Zahlen-Helden zusätzlich `font-rounded`. Radien: `rounded-card`, `rounded-inner`, `rounded-sheet`, `rounded-pill`. Flächen in Karten: `bg-card-2`. Eigene tippbare Elemente: `min-h-11 min-w-11 pressable`.

Demo aller Komponenten: `#/demo` (`?sheet=1` / `?confirm=1`), nur im Entwicklungsmodus; im Produktivbuild fällt der Pfad auf `/essen` zurück.

## Frühere Messrunden (Stand vor dem Redesign, nur als Verlauf)

Die folgenden Befunde beziehen sich auf das alte Design (`docs/screenshots/`).

### H5-Screenshot-Runde (fertige App, Basis dfd8863)

Alle Belege unter `docs/screenshots/h5/` (`<kürzel>-…-hell|dunkel.png`, Rohwerte `messung-hell.json`, `messung-dunkel.json`). Headless Edge, 390×844, DPR 2, Safe-Area-Emulation oben 47 / unten 34 (`Emulation.setSafeAreaInsetsOverride`), `prefers-color-scheme` per CDP, Testdaten per Einmal-Seed in IndexedDB.

- [x] **Kein horizontales Scrollen** – `scrollWidth` = 390 in allen gemessenen Zuständen (hell + dunkel).
- [x] **Touch-Flächen ≥ 44 px** – `smallTargets` leer in allen Zuständen.
- [x] **Eingabeschrift ≥ 16 px** – `minInputFont` = 17 in allen Zuständen mit Eingabefeld.
- [x] **ListRow-Trennlinie bis Zeilenende, letzte Zeile ohne Linie, Zeile mit Button** – `t4-training-vorlagen-liste-*.png`, `t2b-training-gefuellt-ende-tabbar-*.png`.
- [x] **Button „Aus Vorlage“ ohne Umbruch** – `t2-training-gefuellt-*.png`.
- [x] **Datumsnavigation Essen** – `e2b-essen-datumsnavigation-vortag-*.png`.
- [x] **Tab-Bar mit Safe-Area** – in allen Screenshots (49 px Leiste + 34 px unten).
- **Offen (nur echtes iPhone):** echte Safe-Areas/Notch, Tastaturhöhe, Blur auf echter GPU, Animationsflüssigkeit, seitliche Insets (Querformat).

### H5c-Screenshot-Nachlauf (nach Härtung H7, Basis e3b9c26)

Belege unter `docs/screenshots/h5c/` (`h5c-<nr>-…-hell|dunkel.png`, `messung-hell.json`, `messung-dunkel.json` inkl. `notes`). Gleiche Methode wie H5 (Headless Edge, 390×844, DPR 2, Safe-Area 47/34, Seed per IndexedDB, Fehler per Flag: `indexedDB.open` bzw. `IDBDatabase.transaction` schlägt fehl).

- [x] **Messung** – `scrollWidth` = 390, `smallTargets` leer, `minInputFont` ≥ 17 in allen h5c-Zuständen (hell + dunkel).
- [x] **Einstellungen: Sicherung bereit / Importvorschau / Zweitschritt in der Vorschau / Dialog mit Warntext / Download-Fallback / Lesefehler** – `h5c-1` bis `h5c-6`.
- [x] **Essen: Zieltag im Sheet, Eintrag für Nachbartag, Aktualisierungsfehler, Ziel überschritten (progressbar)** – `h5c-8` bis `h5c-11`.
- [x] **Training: Satz-Sheet, Fehler beim Öffnen** – `h5c-12a/b`.
- **Befund:** Nach „Zuerst aktuelle Daten sichern“ liegt „Sicherung speichern/teilen“ unterhalb der Tab-Bar (nicht ohne Scrollen sichtbar), siehe `h5c-3a`; der Block in der Vorschau ist schmaler als die übrigen Elemente (`h5c-3b`).

## Offen / Einschränkungen

- `inert` wird erst ab iOS 15.5 unterstützt; darunter greift nur die Fokusfalle + `aria-modal`.
- Die Platzhalterfarbe `label-2` unterscheidet sich kaum von eingegebenem Text (AA-Kompromiss).
- Siehe außerdem die offenen `[ ]`-Punkte oben.
