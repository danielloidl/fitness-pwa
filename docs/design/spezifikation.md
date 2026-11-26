# Design-Spezifikation „Hell & modern“ (Welle 7, Aufgabe D)

**Stand:** 2026-11-25 · **Basis:** 988ae4e · **Kriterien:** K15 (neu), K23 (Theme), Rahmen für M1–M3
**Status:** Entwurf zur Absegnung durch Daniel (vor M1). Mockup: `docs/design/mockup.html` (statisch, im Browser öffnen).

Ziel: helle, freundliche Oberfläche im Stil aktueller Ernährungs- und Trainings-Apps (Kalorien-Ring, farbige Makro-Balken, runde Karten, kräftiger Akzent), Dark Mode gleichwertig. Nur **Stil und Muster** werden übernommen. Marken, Logos, Maskottchen, Illustrationen, Icons und Farbcodes der Vorbilder werden nicht kopiert, und alle Werte unten sind eigene Festlegungen.

---

## 1. Recherche: Muster der Vorbilder

Belegt sind nur Aussagen aus gelesenen Suchergebnissen (Stand 2026-11-25). Eigene Bewertung steht jeweils als „→“. Wo nichts belegt ist, steht das ausdrücklich dabei.

| App | Belegtes Muster | Quelle | → Übernahme für uns |
|---|---|---|---|
| Yazio | Markenauffrischung (Studio Koto) mit eigener Schrift, verspieltem Ton und Maskottchen, ausgerichtet auf visuelles Food-Logging | bpando.org (?p=131414) | Freundlicher Ton und große Zahlen ja. Eigene Schrift, Maskottchen und Illustrationen nein, die CSP verbietet Webfonts ohnehin |
| Yazio | Nutzerkritik: neuere UI-Änderungen kosten mehr Taps beim Loggen und beim Anpassen von Zielen | macaron.im/playbook/yazio-review (Konkurrenzseite, eingeschränkt verlässlich); App-Store-Rezensionen | Die Tap-Zahl darf durch das Redesign nicht steigen (K16-Messung bleibt Gate) |
| Lifesum | „dynamic gradient design on the main tab“ zeigt den Tagesstand auf einen Blick | apps.apple.com/us/story/id1280673897 | Hero-Karte oben mit Tagesstand. Den Verlauf nur dezent als Ring-Akzent, nicht als Vollflächen-Gradient (Kontrast) |
| Lifesum | UX-Kritik lobt die verspielte UI mit Farben, Illustrationen und Animation; ein Redesign polarisierte („depressing and boring“ vs. „loved it“) | blog.prototypr.io (App-Review Lifesum); App-Store-Rezensionen | Farbe gezielt einsetzen (Akzent und Makrofarben), Flächen ruhig halten |
| MyFitnessPal | Neuer „Today“-Tab (2026) zeigt oben gegessene und verbleibende Kalorien sowie eine Makro-Aufteilung, ersetzt das klassische Tagebuch. Starke Nutzerkritik, Bewertung fiel | support.myfitnesspal.com (Artikel 39985611667341); piunikaweb.com 2026-04-24; mwm.ai | Muster „verbleibend groß, gegessen/Ziel klein“ übernehmen. Die Eintragsliste des Tages bleibt direkt darunter sichtbar und wird nicht in einen Unterscreen versteckt (Lehre aus der Kritik) |
| Hevy | Ein Trainingsscreen enthält Sätze, Wiederholungen, Pausentimer und Notizen; „+ Satz hinzufügen“ unter jeder Übung, Satz löschen per Wischen; Werte vom letzten Mal sichtbar („Previous“); Rekord direkt beim Abhaken | hevyapp.com/features/track-workouts, …/how-to-write-sets-and-reps; whistleout.com Hevy-Review | Satztabelle je Übung (Satz · Vorher · kg · Wdh. · ✓), „Letztes Mal“ in der Zeile, Rekord-Badge sofort. Pausentimer ist nicht im Vertrag und wird nur als möglicher späterer Punkt notiert |
| Strong / minimalistische Tracker | Zu Strong selbst wurde nichts belegt (Suche ergab nur ähnliche Apps). Belegt bei Liiift, Minlog, Working Sets: große Bedienelemente zum Satzloggen, offline, Rekord-Toast; Kritik an uneinheitlichen Gesten | apps.apple.com (Liiift id6477523615, Gym Tracker id1506898151, Working Sets id6479754855) | Große Tippflächen (≥ 44 px, in Satzzeilen 48 px), einheitliche Gesten: Sheets immer per Wischen oder „Fertig“ schließen |
| Apple (HIG, iOS 26) | Tab-Leiste schwebt unten über dem Inhalt (Liquid Glass) und kann beim Scrollen minimieren; bei farbigem Inhalt einfarbige Leiste oder ein deutlich abgesetzter Akzent | developer.apple.com/design/human-interface-guidelines/tab-bars; WWDC25 Session 284; apple.com/newsroom 2025-06 | „Schwebende“ Pill-Optik ja, aber als **eigenes Flex-Element unter dem Scrollbereich** (K22, Auftrag L1), also nicht über dem Inhalt und ohne Minimieren. Einfarbige Icons mit Akzent für den aktiven Tab |
| Apple Fitness/Health | Nicht gesondert recherchiert (keine Quelle gelesen) | – | Ring-Idee und gerundete Zahlenschrift (`ui-rounded`, Systemschrift) als eigene Entscheidung, nicht als belegtes Vorbild |

Quellen-URLs:
- https://bpando.org/?p=131414
- https://macaron.im/playbook/yazio-review
- https://apps.apple.com/us/story/id1280673897
- https://blog.prototypr.io/app-review-how-lifesum-could-be-a-better-app-8da2d1c54242
- https://support.myfitnesspal.com/hc/en-us/articles/39985611667341
- https://piunikaweb.com/2026/04/24/myfitnesspal-new-update-complaints/
- https://mwm.ai/articles/myfitnesspal-v26-16-0-replaces-diary-with-new-ui-sparking-rating-drop-in-april-2026
- https://www.hevyapp.com/features/track-workouts/
- https://www.hevyapp.com/features/how-to-write-sets-and-reps
- https://www.whistleout.com/CellPhones/Apps/hevy-app-review
- https://apps.apple.com/us/app/id6477523615 · https://apps.apple.com/app/id1506898151 · https://apps.apple.com/tn/app/working-sets/id6479754855
- https://developer.apple.com/design/human-interface-guidelines/tab-bars
- https://developer.apple.com/videos/play/wwdc2025/284/
- https://www.apple.com/newsroom/2025/06/apple-introduces-a-delightful-and-elegant-new-software-design/

Einschränkung: Die Seiten wurden nur über Suchergebnisse ausgewertet. Screenshots der Vorbilder wurden bewusst nicht eingebunden (Urheberrecht), deshalb ist die Übernahme an der Musterebene festgemacht und nicht an der Optik einzelner Screens.

---

## 2. Grundsätze

1. **Hell ist Standard.** Weiche, kühle Grauflächen tragen weiße Karten, und Farbe kommt nur über den Akzent (Grün) und die drei Makrofarben.
2. **Eine Zahl pro Bildschirm ist der Held**, in Essen die verbleibenden kcal im Ring und im laufenden Training die aktuelle Übung.
3. **Karten statt Tabellen:** großzügige Radien (20 px), wenig Linien, Abstände statt Trennern, wo es geht.
4. **Gleich viele oder weniger Taps als heute:** Essen hinzufügen ≤ 3 Taps, weiterer Satz ≤ 2 Taps (Messung aus H5 bleibt Referenz).
5. **Barrierearm:** Text ≥ 4,5:1, Grafik/Bedienelemente ≥ 3:1 (WCAG 2.x 1.4.3 / 1.4.11), Tippflächen ≥ 44 px, `prefers-reduced-motion` respektieren, jede Grafik zusätzlich als Text.
6. **CSP bleibt unverändert:** nur Systemschriften, keine Inline-Skripte, keine `style`-Attribute per `setAttribute`, keine `url()` im CSS.

---

## 3. Farben (Tokens)

Namen sind die CSS-Variablen für M1, die Tailwind-Utilities heißen wie bisher ohne `--c-`. Bestehende Namen bleiben, damit die Features weiterlaufen, und neue kommen dazu (✚).

| Token | Zweck | Hell | Dunkel |
|---|---|---|---|
| `--c-bg` | Seitenhintergrund | `#F4F5F7` | `#0F1114` |
| `--c-card` | Karten, Listen, Sheets | `#FFFFFF` | `#1A1D22` |
| ✚ `--c-card-2` | Fläche in Karten (Chips, Eingaben, Satzzeilen) | `#EEF0F3` | `#23272E` |
| `--c-card-pressed` | Press-State | `#E6E8EC` | `#2A2E36` |
| `--c-fill` | Eingabefelder, Segment-Hintergrund | `#EEF0F3` | `#23272E` |
| `--c-segment` | aktives Segment | `#FFFFFF` | `#3A3F48` |
| `--c-label` | Primärtext | `#14161A` | `#F3F5F8` |
| `--c-label-2` | Sekundärtext | `#5A606B` | `#A4ABB8` |
| `--c-label-3` | nur dekorativ (Chevron, Platzhalter-Icon) | `#A9AEB8` | `#5A616D` |
| `--c-sep` | Trennlinien | `#DADDE3` | `#30343C` |
| `--c-accent` | Akzent-Text, Links, aktive Icons | `#0B7A53` | `#3DD69B` |
| `--c-accent-fill` | Primär-Button, aktive Fläche | `#0B7A53` | `#2BBF86` |
| `--c-on-accent` | Text auf `accent-fill` | `#FFFFFF` | `#06150F` |
| ✚ `--c-accent-soft` | getönte Fläche (aktiver Tab, Chip, Badge leise) | `#E3F4EC` | `#143327` |
| ✚ `--c-on-accent-soft` | Text auf `accent-soft` | `#0A6646` | `#7BE8BE` |
| ✚ `--c-ring` | Kalorien-Ring Fortschritt | `#0E8F61` | `#3DD69B` |
| ✚ `--c-track` | Ring- und Balken-Hintergrund | `#E4E7EC` | `#2C3038` |
| ✚ `--c-protein` | Eiweiß (Balken, Punkt) | `#3D5AFE` | `#7C8CFF` |
| ✚ `--c-carbs` | Kohlenhydrate | `#B87500` | `#F5B53D` |
| ✚ `--c-fat` | Fett | `#D63C72` | `#FF6FA0` |
| ✚ `--c-protein-text` / `--c-carbs-text` / `--c-fat-text` | farbiger Text (z. B. Makro-Name), optional | `#2F49D9` / `#9A6200` / `#C02A62` | `#8F9CFF` / `#F5B53D` / `#FF7FAB` |
| `--c-danger` | Fehler, Löschen, Ziel überschritten | `#C4231C` | `#FF6B63` |
| `--c-on-danger` | Text auf danger | `#FFFFFF` | `#14161A` |
| `--c-warning` | Fläche „Rekord“, Hinweis | `#F0A000` | `#F5B53D` |
| `--c-on-warning` | Text auf warning | `#14161A` | `#14161A` |
| `--c-success` | nur Fläche/Icon (z. B. Satz erledigt) | = `--c-accent-fill` | = `--c-accent-fill` |
| `--c-on-success` | Text auf success | = `--c-on-accent` | = `--c-on-accent` |
| `--c-bar` | Hintergrund der Tab-Leiste (Pill) | `#FFFFFF` | `#1A1D22` |
| `--c-scrim` | Abdunkelung hinter Sheet/Dialog | `rgb(15 17 20 / 0.36)` | `rgb(0 0 0 / 0.6)` |

### Kontrast (berechnet nach WCAG 2.x, relative Luminanz, Skript `docs/design/kontrast.mjs`, Aufruf `node docs/design/kontrast.mjs`, prüft alle Paare gegen 4,5 bzw. 3)

Text (Ziel ≥ 4,5:1):

| Paar | Hell | Dunkel |
|---|---|---|
| label auf bg / card | 16,60 / 18,11 | 17,31 / 15,47 |
| label auf card-2 | 15,86 | 13,72 |
| label-2 auf bg / card / card-2 | 5,80 / 6,32 / 5,54 | 8,19 / 7,32 / 6,49 |
| accent auf bg / card / card-2 | 4,91 / 5,35 / 4,69 | 10,17 / 9,08 / 8,06 |
| on-accent auf accent-fill (Primär-Button) | 5,35 | 7,93 |
| on-accent-soft auf accent-soft (aktiver Tab, Chip) | 6,14 | 9,22 |
| accent auf accent-soft | 4,69 | – |
| label-2 auf accent-soft | 5,55 | – |
| protein-text / carbs-text / fat-text auf card | 6,83 / 5,10 / 5,60 | 6,73 / 9,30 / 7,14 |
| protein-text / carbs-text / fat-text auf bg | 6,26 / 4,67 / 5,14 | – |
| danger auf card / bg | 5,83 / 5,34 | 6,06 / 6,78 |
| on-danger auf danger | 5,83 | 6,50 |
| on-warning auf warning | 8,40 | 9,97 |

Grafik/Bedienelemente (Ziel ≥ 3:1, gegen Karte und gegen Spur):

| Paar | Hell | Dunkel |
|---|---|---|
| ring auf card / auf track | 4,10 / 3,31 | 9,08 / 7,11 |
| protein auf card / auf track | 5,13 / 4,14 | 5,67 / 4,44 |
| carbs auf card / auf track | 3,76 / 3,03 | 9,30 / 7,28 |
| fat auf card / auf track | 4,42 / 3,57 | 6,46 / 5,06 |

Regeln:
- `text-label-3` nur dekorativ, nie für Information.
- Makrofarben als Text nur über die `*-text`-Varianten. Die Balkenfarben selbst sind für Text nicht freigegeben (carbs hell 3,76:1).
- `warning`/`success` nie als Textfarbe, nur als Fläche mit `on-*`.
- Ring und Balken tragen den Wert immer auch als Text (z. B. „94 / 150 g“) und haben `role="progressbar"` mit `aria-valuenow/max` oder einen gleichwertigen Text.
- Bei Ziel überschritten werden Ring und Text `danger` und der Hinweis heißt „+120 kcal über Ziel“ (Text, nicht nur Farbe).

---

## 4. Typografie

Nur Systemschriften (CSP `default-src 'none'`, kein `font-src`):
- Text: `-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, "Segoe UI", sans-serif` (wie heute).
- ✚ Zahlen-Helden (Ring, Tageswerte, kg × Wdh.): `ui-rounded, -apple-system, "SF Pro Rounded", system-ui, sans-serif`, `font-variant-numeric: tabular-nums`. Auf iOS ergibt das die gerundete Systemschrift. Fehlt sie, fällt der Browser auf die normale Systemschrift zurück, ohne Laden und ohne CSP-Folgen.

| Stil | Größe / Zeilenhöhe | Gewicht | Verwendung |
|---|---|---|---|
| ✚ `display` | 40 / 44 | 800, rounded, tabular | Zahl im Ring („1.428“) |
| `large-title` | 32 / 38 | 800 | Seitentitel (statt 34/700, wirkt moderner) |
| `title-1` | 26 / 32 | 700 | Unterseiten-Titel (Training laufend) |
| `title-2` | 20 / 26 | 700 | Kartentitel, Übungsname |
| ✚ `headline` | 17 / 22 | 600 | Listentitel fett, Buttons |
| `body` | 17 / 22 | 400 | Fließtext, Listenzeilen |
| `callout` | 15 / 20 | 500 | Makrowerte, Sekundärzeilen |
| `footnote` | 13 / 18 | 500 | Abschnittsköpfe (nicht mehr VERSALIEN, Sentence case, `label-2`) |
| `caption` | 12 / 16 | 600 | Tab-Beschriftung, Badges |

Eingabefelder bleiben ≥ 17 px (iOS-Zoom-Schutz).

---

## 5. Form: Radien, Schatten, Abstände, Bewegung

| Token | Wert | Verwendung |
|---|---|---|
| `--radius-card` | 20 px | Karten, Listengruppen |
| ✚ `--radius-inner` | 14 px | Eingabefelder, Chips in Karten, Satzzeilen, Segment |
| `--radius-sheet` | 28 px | Sheet oben |
| ✚ `--radius-pill` | 999 px | Buttons, Tab-Leiste, Badges, Datums-Pill |
| `--sh-card` | hell `0 1px 2px rgb(20 22 26 / .04), 0 6px 20px rgb(20 22 26 / .06)` · dunkel `none` + 1 px Rand `rgb(255 255 255 / .06)` | Karten |
| ✚ `--sh-bar` | hell `0 4px 24px rgb(20 22 26 / .10)` · dunkel `0 4px 24px rgb(0 0 0 / .5)` | Tab-Leiste |
| `--sh-sheet` | hell `0 -8px 40px rgb(20 22 26 / .16)` · dunkel `0 -8px 40px rgb(0 0 0 / .6)` | Sheet |

Abstände: Raster 4 px. Seitenrand 16 px, Karteninnenabstand 16–20 px, Abstand zwischen Karten 12 px, zwischen Abschnitten 24 px.
Bewegung: wie heute (Seite 220 ms, Sheet 300 ms, Press 150 ms, `cubic-bezier(.22,1,.36,1)`). Neu ist das Ring-Füllen beim Laden und Ändern (`stroke-dashoffset`, 600 ms ease-out, nur ohne `prefers-reduced-motion`). Balken animieren die Breite mit 400 ms.

---

## 6. Komponenten

### 6.1 Kalorien-Ring (✚ `CalorieRing`)
- SVG, Durchmesser 176 px (≥ 360 px Breite), Strichbreite 14 px, runde Enden (`stroke-linecap: round`), Start oben (−90°).
- Spur `--c-track`, Fortschritt `--c-ring`. Über dem Ziel wird der Ring voll in `--c-danger` gezeichnet.
- Mitte: Zahl (`display`) = **verbleibend** („1.428“), darunter `footnote` „kcal übrig“. Über dem Ziel: „+120“ und „kcal über Ziel“ in `danger`.
- Neben oder unter dem Ring zwei Kennzahlen: „Gegessen 972“ und „Ziel 2.400“ (`callout`, Wert fett, rounded).
- A11y: `role="img"` mit `aria-label="972 von 2.400 kcal gegessen, 1.428 übrig"`. Zahlen über `formatValue`.
- Ohne Ziel: Ring als Spur, Mitte zeigt „972“ und „kcal gegessen“, darunter die Aktion „Ziel festlegen“.

### 6.2 Makro-Balken (✚ `MacroBar`)
- Drei nebeneinander (Grid 3 Spalten, Abstand 12 px): Punkt 8 px in Makrofarbe + Name (`footnote`, `label-2`), Wert `callout` rounded „94 / 150 g“ (fehlt das Ziel: „94 g“), Balken 8 px hoch, Radius pill, Spur `--c-track`, Füllung Makrofarbe, ab 100 % gedeckelt mit Hinweistext „über Ziel“.
- `role="progressbar"`, `aria-label="Eiweiß"`, `aria-valuenow/max`.

### 6.3 Karte (`Card`)
- `bg-card`, Radius 20, `shadow-card`, Innenabstand 16 (dicht) oder 20 (Hero). Optional Kopf: `title-2` links, Aktion rechts als Text-Button in Akzent („Ziel ändern“).

### 6.4 Liste (`ListGroup` / `ListRow`)
- Gruppe als Karte (Radius 20). Zeile ≥ 56 px bei Zweizeilern, ≥ 48 px bei Einzeilern.
- ✚ Optional „Avatar“ links: 40 px Kreis `card-2` mit Initiale oder Icon in `label-2`. Es gibt keine Lebensmittelbilder (keine Daten und keine Rechte daran).
- Rechts Wert (`callout`, rounded, `label`), Einheit in `label-2`, optional Chevron `label-3`.
- Trenner 1 px `sep`, eingerückt ab Textbeginn. Wischen zum Löschen ist **nicht** Teil dieses Redesigns (bleibt ConfirmDialog).

### 6.5 Sheet
- Radius oben 28, Griff 36×5 px `label-3`, Titelzeile mit „Abbrechen“ links und Primäraktion rechts bzw. großer Primär-Button unten (Pill, volle Breite, 52 px).
- Hintergrund `bg-card` (hell weiß, dunkel `#1A1D22`), Felder darin `card-2`.
- Suche-Sheet (M2): Suchfeld oben mit Lupe (Radius 14, `card-2`, 48 px), darunter Treffer als Liste mit kcal/100 g rechts. Bei leerer Eingabe zeigt es „Zuletzt verwendet“ (K25-Logik aus L2).
- Tastatur: Das fokussierte Feld bleibt sichtbar (L1 regelt das Layout). Sheet max. 92 dvh.

### 6.6 Tab-Leiste
- Eigenes Flex-Element am unteren Rand (Layout aus L1, nicht `fixed`). Darin eine schwebende **Pill**: Rand 12 px seitlich, Höhe 64 px, Radius pill, `bg-bar`, `shadow-bar`. Unter der Pill liegen 8 px und die Safe-Area (`--sab`). Der Bereich um die Pill hat `bg-bg`, ohne Blur, weil der Inhalt nicht darunter scrollt.
- 4 Tabs in der Reihenfolge **Essen · Training · Gewicht · Einstellungen** (✚ Essen zuerst, passend zu K21; die Reihenfolge entscheidet Daniel bei der Absegnung). Icon 24 px + `caption`.
- Aktiver Tab: Fläche `accent-soft` (Pill 56×52 innerhalb), Icon und Text `on-accent-soft`, `aria-current="page"`. Inaktive Tabs: `label-2`.
- Tippfläche je Tab ≥ 64×52 px.

### 6.7 Buttons
| Variante | Aussehen | Verwendung |
|---|---|---|
| Primär | Pill, `accent-fill`/`on-accent`, 52 px (large) / 44 px, `headline` | „Hinzufügen“, „Training starten“, „Speichern“ |
| Sekundär (getönt) | Pill, `accent-soft`/`on-accent-soft` | „Aus Vorlage“, „Satz hinzufügen“ |
| Grau | Pill, `card-2`/`label` | neutrale Aktionen, Datums-Pill |
| Text | `accent`, ohne Fläche, Tippfläche ≥ 44 | „Ziel ändern“, „Alle anzeigen“ |
| Destruktiv | Text `danger` bzw. Pill `danger`/`on-danger` im Dialog | Löschen |
| Icon | 44×44 Kreis `card-2`, Icon `label` | Datum vor/zurück, Plus im Kopf |
Press-State: `scale(.97)` + leichtes Abdunkeln (`pressable`), wie heute.

### 6.8 Weitere
- **Segment-Steuerung:** Container `fill`, Radius 14, aktives Segment `segment` mit `shadow-card`, 40 px hoch (Tippfläche über Padding auf 44).
- **Wochenstreifen (✚, Essen):** 7 Tage (Mo–So) als Spalten, Wochentag `caption` `label-2`, Tageszahl in 36 px Kreis. Heute: `accent-fill`/`on-accent`. Gewählter Tag: Ring 2 px `accent`. Tage mit Einträgen: Punkt 4 px `ring` darunter. Tippen wählt den Tag (ersetzt die Pfeile nicht, sie bleiben für Wochenwechsel).
- **Badge:** Pill, `caption`. Rekord: `warning`/`on-warning` mit Pokal-Icon. „Läuft“: `accent-soft`/`on-accent-soft`.
- **Satzzeile (✚, Training):** Grid `Satz | Letztes Mal | kg | Wdh. | ✓`, 48 px. Erledigte Zeilen sind getönt (`accent-soft`), der Haken als Kreis `accent-fill`. Werte in rounded/tabular. Das ist eine Darstellung der heutigen Daten. Ob das Eingeben direkt in der Zeile statt im SetSheet erfolgt, entscheidet M3 (Tap-Zahl darf nicht steigen).

---

## 7. Screen-Skizzen (390 px)

### Essen (Start-Tab, K21)
```
┌──────────────────────────────────┐
│ Essen                     (‹)(›) │  large-title, Icon-Buttons Woche
│ Mo  Di  Mi  Do  Fr  Sa [So]      │  Wochenstreifen, heute gefüllt
│┌────────────────────────────────┐│
││        ╭──────────╮            ││  Hero-Karte
││       │   1.428   │            ││  Kalorien-Ring (verbleibend)
││       │ kcal übrig │            ││
││        ╰──────────╯            ││
││  Gegessen 972      Ziel 2.400  ││
││  ● Eiweiß  ● Kohlenh. ● Fett   ││  Makro-Balken
││  94/150 g  116/280 g  12/70 g  ││
││  ▬▬▬▬───   ▬▬▬─────   ▬──────  ││
│└────────────────────────────────┘│
│ [ + Essen hinzufügen          ]  │  Primär-Pill (öffnet Suche-Sheet)
│ Heute gegessen        Ziel ändern│  footnote + Text-Button
│┌────────────────────────────────┐│
││ (H) Haferflocken      298 kcal ││  Liste mit Avatar
││     80 g                       ││
││ (M) Magerquark        168 kcal ││
│└────────────────────────────────┘│
│  Lebensmittel verwalten  ›       │  ersetzt Segment „Lebensmittel“ (Vorschlag, M2 entscheidet)
│ ╭──────────────────────────────╮ │
│ │[Essen] Training Gewicht Einst.│ │  Tab-Pill
│ ╰──────────────────────────────╯ │
└──────────────────────────────────┘
```

### Training (Übersicht)
```
│ Training                     (+) │
│┌────────────────────────────────┐│
││ Bereit fürs Training?          ││  Hero-Karte
││ [ ▶ Training starten        ]  ││  Primär
││ [   Aus Vorlage             ]  ││  Sekundär getönt
│└────────────────────────────────┘│
│ Vorlagen                  Alle › │
│ [Push ▸ 5 Übungen][Pull ▸ 4 …]   │  horizontale Karten (scrollbar), Tippen = starten
│ Verlauf                          │
│┌────────────────────────────────┐│
││ So., 22.11.   45 min  [Rekord] ││  Karte je Training
││ Bankdrücken · Rudern · +2      ││
││ 12 Sätze · 6.840 kg Volumen    ││
│└────────────────────────────────┘│
```
Hinweis: „45 min“ (Dauer) und „Volumen“ sind nur zu zeigen, wenn M3 sie aus vorhandenen Daten ableiten kann (Start/Ende vorhanden? sonst weglassen). Nichts erfinden.

### Training (laufend)
```
│ ‹ Training      [Läuft]  Beenden │
│ So., 22.11.2026                  │
│┌────────────────────────────────┐│
││ Bankdrücken              (···) ││  title-2
││ Satz  Letztes Mal   kg   Wdh ✓ ││
││  1    90 × 8        90    8  ● ││  erledigt (getönt)
││  2    90 × 7        90    8  ● ││
││  3    90 × 6        –     –  ○ ││
││ [ + Satz hinzufügen         ]  ││  Sekundär
│└────────────────────────────────┘│
│ [ + Übung hinzufügen          ]  │
```

### Gewicht und Einstellungen
- Gewicht: Hero-Karte mit aktuellem Gewicht (`display`, rounded) + Veränderung zur Vorwoche als Text-Badge, darunter Diagramm-Karte (Linie `accent`, Fläche `accent-soft` mit 40 % Deckkraft). Primär „Gewicht eintragen“.
- Einstellungen: gruppierte Karten-Listen, neuer Abschnitt **Darstellung** mit Segment „Hell | Dunkel | System“ (Standard Hell, K23).

---

## 8. Theme-Umschalter (K23) unter der bestehenden CSP

Anforderungen: Hell, Dunkel und Wie System. Standard ist Hell. Die Wahl bleibt nach einem Neustart erhalten, und beim Start blitzt kein falsches Theme auf. Es gibt kein Inline-Skript (`script-src 'self'`, Test `src/csp.test.ts`).

Lösung (für M1):
1. **Speicher:** `localStorage['fta-theme']` mit `"hell" | "dunkel" | "system"`. Fehlt der Eintrag oder ist er ungültig, gilt `"hell"`. Die Einstellung ist bewusst nicht in IndexedDB, weil sie synchron vor dem ersten Rendern lesbar sein muss. Export/Import (K13) bleiben davon unberührt, das Theme ist keine Nutzerdatenkategorie (im Bericht erwähnen).
2. **CSS:** Hell sind die Standardwerte in `:root`. Dunkel greift über `:root[data-theme="dunkel"]` sowie `@media (prefers-color-scheme: dark) { :root[data-theme="system"] { … } }`, damit beide Blöcke dieselben Werte nutzen und nur einmal gepflegt werden müssen (z. B. eine gemeinsame Selektorliste). `color-scheme` je Zustand passend setzen (`light`/`dark`), damit Formularelemente und Scrollbalken stimmen. `<meta name="color-scheme">` wird auf `light` gestellt und vom Skript angepasst.
3. **Kein Aufblitzen:** kleines **externes, klassisches** Skript (`public/theme-init.js`, kein `type="module"`, ohne `defer`/`async`) als erstes Skript im `<head>`, nach der CSP-Meta. Es liest den Wert in einem `try/catch` (Privatmodus), setzt `document.documentElement.dataset.theme` und passt `<meta name="theme-color">` an (hell `#F4F5F7`, dunkel `#0F1114`). Weil das Skript im `<head>` synchron läuft, gilt das Attribut vor dem ersten Paint. Das ist mit `script-src 'self'` erlaubt und kein Inline-Skript.
4. **Laufzeit:** Ein Hook `useTheme()` in `src/ui` liest und schreibt denselben Schlüssel, setzt das Attribut sofort und hört bei „system“ auf `matchMedia('(prefers-color-scheme: dark)')` (nur für `theme-color`, das CSS folgt der Media-Query allein).
5. **Zu prüfen in M1 (bekannte Risiken):** (a) Das Skript landet im Precache des Service Workers (vite-plugin-pwa `globPatterns`) und funktioniert offline. (b) Der Pfad stimmt mit `BASE_PATH=/fitness-pwa/` (Vite schreibt `/theme-init.js` im HTML nur für Dateien aus `public/` richtig um, deshalb gegen beide Builds testen). (c) `src/csp.test.ts` bleibt grün und wird um „genau ein klassisches Skript mit src vor dem Modul“ ergänzt. (d) Ohne JavaScript bleibt alles hell, was dem Standard entspricht.

---

## 9. Abgrenzung und offene Punkte für Daniel

- **Tab-Reihenfolge:** Vorschlag Essen zuerst (passend zum Start-Tab). Zur Absegnung.
- **„Lebensmittel“-Ansicht:** Vorschlag ist eine Zeile „Lebensmittel verwalten“ statt des Segments oben. M2 entscheidet nach Tap-Zählung.
- **Akzentfarbe Grün:** Sie steht für „gesund/frisch“ und ist neutral gegenüber den Marken der Vorbilder. Alternative wäre ein kräftiges Indigo, die Kontrastwerte müssten dann neu berechnet werden.
- **Nicht Teil des Redesigns:** Pausentimer, Wischgesten, Lebensmittelbilder, Mahlzeiten-Gruppen (Frühstück/Mittag/…). Die Datenstruktur kennt keine Mahlzeiten, ein Ausbau wäre eine neue Vertragszeile.
- **Nur auf dem iPhone prüfbar:** `ui-rounded` (Headless unter Windows zeigt die Fallback-Schrift), Schatten- und Farbwirkung auf dem OLED-Display, Liquid-Glass-Nähe der Pill.
