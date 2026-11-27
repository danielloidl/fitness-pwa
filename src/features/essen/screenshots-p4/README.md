# W8-P4 (K27, K28, K31): Entscheidungen und Belege

## Bilder (390 × 844, Produktivbuild, hell und dunkel)

| Datei (`-hell` / `-dunkel`) | Zeigt |
|---|---|
| `hinzufuegen-portion` | Ei, 2 × Stück |
| `hinzufuegen-gramm` | Ei, 150 g |
| `bearbeiten` | Eintrag „2 Stück“ |
| `tagesliste` | Zeilen mit und ohne Portion |
| `suchliste` | Zuletzt-Liste mit Portionszeilen |
| `lebensmittel-portionen` | eigene Portionen |
| `tastatur-hinzufuegen`, `tastatur-bearbeiten`, `tastatur-lebensmittel` | sichtbarer Bereich 508 px (Tastatur nachgebildet wie in `belege-p1`) |

`messung.json`: Maße je Sheet. Keine Tippfläche unter 44 px, keine Breite über 390 px, Konsole leer. Mit Tastatur ist
„Speichern“ bzw. „Hinzufügen“ nach dem Scrollen immer erreichbar. Sofort ganz sichtbar ist beim Hinzufügen (Ei, vier
Einheiten) nicht alles: Es fehlen 27 px, beim Lebensmittel-Formular liegt der Knopf weiter unten. Die Tastatur ist
nachgebildet, auf dem iPhone nicht geprüft.

## Entscheidungen

- **Einheiten-Chips** (`QuantityFields.tsx`, im Feature, nicht in `src/ui`): `SegmentedControl` ist für 2–4 kurze Optionen
  gebaut; ein natives Select bräuchte zwei Tipps und zeigte die Gewichte erst geöffnet. Ohne Portion gibt es keine Chips,
  nur „g“ am Feld.
- **Reihenfolge:** eigene Portionen, dann Tabelle, dann g. Gleicher Name (Groß/klein egal): die eigene gewinnt.
- **Vorauswahl:** Ein letzter Eintrag ohne Portion heißt „zuletzt g“. Gibt es die letzte Portion nicht mehr: erste Portion.
- **Zuletzt-/Suchzeile (P4b):** die zuletzt benutzte Portion, sonst (auch nach einem g-Eintrag) die erste.
- **Rundung:** `amountG` auf 0,1 g.
- **Einheitenwechsel (P4c), Hinzufügen und Bearbeiten gleich:** Portion → Portion behält die Anzahl, Portion → g ergibt
  die gleichwertige Menge, g → Portion beginnt bei 1. Ist nichts Gültiges eingestellt, steht auf g beim Hinzufügen die
  letzte Grammzahl, beim Bearbeiten die gespeicherte.
- **Tastatur (P4c):** übliche ARIA-Radiogruppe: Pfeile, Pos1 und Ende wählen und fokussieren, nur die gewählte Einheit
  liegt in der Tab-Folge. Die Fassung aus P4b (nur Fokus) ist zurückgenommen. Mit einem Screenreader nicht geprüft.
- **Bearbeiten:** Die Portion des Eintrags behält ihr damaliges Gewicht. Unverändert gespeichert bleiben `amountG` und
  `portion` wie sie waren. Passt eine `portion` nicht zur Menge, öffnet der Eintrag mit g, und Speichern entfernt sie.
- **„ca.“ (P4b):** an Tabellengewichten in Chips, Such-/Zuletzt-Liste und Zeile „für … = ca. … g“, nicht bei eigenen
  Portionen und nicht in der Tagesliste („2 Stück (104 g)“).
- **Namen (P4b):** Klammern entfallen in der Anzeige („Stück S (ca. 44 g)“). Mehrzahl aus `portions/plural.ts`, Groß/klein
  egal; Namen ohne Eintrag dort erscheinen als „3 × Keks“. `docs/portionen.md` ist unverändert.
- **Eigene Portionen:** zusätzlich zu „g“ ist „Gramm“ gesperrt; ganz leere Zeilen werden verworfen.
- **„Lebensmittel verwalten“** zeigt weiter die Werte pro 100 g.
- **K26:** Suchfeld, Listenaufbau und Fokus-Effekt unverändert; nur die zweite Zeile der Treffer hat anderen Text.

## Prüfungen

- `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build`: grün.
- `scripts/csp-check.mjs`, Stamm und `/fitness-pwa/`: je Exit 0, 0 Verstöße, Positivkontrollen erkannt.
- `scripts/screenshots-w7.mjs` mit `ONLY=08,11,33,34,35`: 10 von 10 Bildern, 0 Abweichungen. Aufnahme 08 wählt jetzt
  „g“; 33–35 sind neu. Die übrigen Aufnahmen liefen nicht.

## Gegenproben (Stand P4, Commit 2fdaf0d)

Jede Änderung einzeln eingebaut, `units.test.ts` und `Portionen.test.tsx` liefen, alle 27 wurden rot:
Vorauswahl ignoriert letzte Einheit · letzter g-Eintrag zählt nicht als g · Portion nicht mit 1 vorbelegt · letzte
Grammzahl nicht vorbelegt · eigene Portionen nicht zuerst · Eintragsgewicht überschreibt nicht · `amountG` ohne Faktor ·
Obergrenze weg · Tagesliste ohne Passprüfung · Suchzeile ohne Portion · Tagesliste nur g · Mehrzahl aus ·
Mehrzahl-Eintrag fehlt · Speichern ohne `portion` · Wechsel auf g ohne ausdrückliches `null` · unverändert neu
gerechnet · Bearbeiten ohne Wiederherstellung · Wechsel auf g nimmt die gespeicherte Menge · Rückkehr zur Einheit ergibt
1 · Antippen der gewählten Einheit setzt zurück · Pfeiltasten aus · Name „g“ erlaubt · doppelte Namen erlaubt ·
20er-Grenze weg · Portionen beim Ändern nicht entfernt · Portionen beim Anlegen verloren · Löschdialog nur g.

## P4b (nach Review und Test-Review)

- `npm test` (1515), lint, `tsc --noEmit`, build grün; `csp-check.mjs` (Stamm): Exit 0, 0 Verstöße.
- Bilder und `messung.json` neu aufgenommen. `screenshots-w7.mjs` lief für P4b nicht erneut.
- 19 weitere Gegenproben, alle rot: Liste ohne „ca.“ · „ca.“ bei eigenen · Wechsel auf g nicht gleichwertig · kein
  Ersatzwert · Portion behält die Zahl · unverändert auf g neu gerechnet · Fehler bleibt beim Wechsel (Hinzufügen,
  Bearbeiten) · Pfeile wählen sofort · Liste immer erste Portion · Verlauf nicht übergeben · Klammern bleiben ·
  Mehrzahl case-sensitiv · unbekannt ohne „×“ · Pos1 fehlt · Ende fehlt · unpassende Portion wird wiederhergestellt ·
  Tagesliste ohne Lebensmittel nur g · leere Zeile zählt.

## P4c (nach Kurzreview P4b)

- Standard-Radiogruppe, siehe Entscheidungen. `npm test` (1516), lint, `tsc --noEmit`, build grün; keine neuen Bilder,
  `csp-check.mjs` nicht erneut gelaufen.
- 8 Gegenproben, alle rot: Portion → Portion beginnt bei 1 · g → Portion behält die Grammzahl · Portion → g nicht
  gleichwertig · Pfeile wählen nicht · Fokus folgt nicht · alle Chips in der Tab-Folge · Hinzufügen bzw. Bearbeiten nutzt
  die alte Regel.
