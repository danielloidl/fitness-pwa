# CSP-Konsolenprotokoll

## Lauf vom 2026-11-27 auf dem Endstand der Welle 8 (nach dem P4-Merge)

- **Stand:** `ed93999` (App-Code und Prüfskript wie im P4-Merge `ccde6ce`). Gegenüber dem Lauf der Welle 7 prüft das Skript zusätzlich die Portionen (`912057c`): vier Prüfungen in Schritt 5, eine in Schritt 6.
- **Umgebung:** Edge headless über CDP, 390×844, Produktivbuild per `vite preview`, Git-Bash unter Windows.
- **Befehle** (`OUT` zeigte in die Ablage der Sitzung, die Vorschau-Server wurden direkt über `node node_modules/vite/bin/vite.js preview` gestartet; root ohne, base mit vorgegebenem Port):

```
npm run build
npx vite preview --port 4573 --strictPort
node scripts/csp-check.mjs http://localhost:4573/ root
MSYS_NO_PATHCONV=1 BASE_PATH=/fitness-pwa/ npx vite build --outDir <Ablage>/dist-base --emptyOutDir
MSYS_NO_PATHCONV=1 BASE_PATH=/fitness-pwa/ npx vite preview --outDir <Ablage>/dist-base --port 4574 --strictPort
MSYS_NO_PATHCONV=1 CDP_PORT=9342 node scripts/csp-check.mjs http://localhost:4574/fitness-pwa/ base
```

### Ergebnis

| Variante | CSP-Verstöße | Positivkontrollen | Prüfungen | Browser-Rest | Exit |
|---|---|---|---|---|---|
| Stamm | 0 | 5 von 5 erkannt | 45 von 45 erfüllt | keiner | 0 |
| `/fitness-pwa/` | 0 | 5 von 5 erkannt | 45 von 45 erfüllt | keiner | 0 |

„Keiner“ wurde nach jedem Lauf auch von außen gezählt (Edge-Prozesse mit Profil `csp-profile-*`: 0).

### Gegenproben (absichtlich fehlerhafte Kopien außerhalb des Repos bzw. gestellte Lage)

Für diesen Lauf **nicht neu gemessen**. Die erste Zeile stammt vom Skriptstand `656eda5`, die übrigen von `96336e1`; seither sind im Skript zwei Dialogprüfungen geändert und die Portionsprüfungen ergänzt.

| Gegenprobe | Erwartet und gemessen |
|---|---|
| Nur ein Sheet offen statt Bestätigungsdialog (Schritt 3: „Satz löschen“ nicht geklickt; Schritt 10: ein Element mit `role="dialog"` statt „Aktuelle Daten ersetzen“) | Exit 1, „ConfirmDialog offen“ und „Bestätigungsdialog offen“ fehlgeschlagen (als Folge auch „Import abgeschlossen“) |
| Falsche Bedienung (Klick auf „Gibt es nicht“ statt „Ziel festlegen“) | Exit 1, „Sheet Tagesziel offen“ fehlgeschlagen, kein Rest |
| Absichtlicher Verstoß ohne Kontroll-Kennung (`fetch` auf Fremdhost) | Exit 1, Verstoß in Schritt 7 gemeldet (3 Meldungen), kein Rest |
| Abbruch nach dem Browserstart (Ausnahme im Aufbau) | Exit 2, „Browser beendet: kein Rest“, von außen 0 |
| `CDP_PORT` belegt | Exit 2 vor dem Browserstart, kein neuer Profilordner |
| Aufräumen sabotiert | Exit 1, Bericht nennt die übrigen Browser-Prozesse (danach von Hand beendet) |
| Fremder Browser auf dem Port, Vorab-Prüfung ausgebaut | Exit 2 „antwortet ein fremder Browser“, der fremde Browser lief weiter |

Nicht geprüft: Strg+C (abgefangen per SIGINT-Handler), andere Betriebssysteme als Windows. Nicht belegt: Safari/iPhone, echter Browser-Download, echtes Teilen (Blob nur „erzeugt“, `navigator.share` nur als Stub).

## Zählweise

Gezählt werden `securitypolicyviolation`-Ereignisse im Seitenkontext (Listener wird bei jeder Navigation neu installiert, meldet sofort per Konsole, eindeutige id je Verstoß) sowie Konsolen-/Log-Meldungen mit "Refused to"/"violates the following Content Security Policy" der Seite und des Service-Worker-Ziels. Alle Konsolenfehler und Skriptfehler werden zusätzlich als "Hinweis" aufgelistet (in den Läufen unten keine). Die Positivkontrollen erzeugen absichtlich Verstöße (Bild und fetch auf `https://example.org/__control__/…`) im jeweiligen Zustand und müssen im selben Schritt über Listener und Konsole erkannt werden; sie zählen nicht zur Summe.

In den Berichten unten sind die browsereigenen Ziele (Erweiterungen, Downloads) der Lesbarkeit wegen weggelassen.

## CSP-Lauf root (http://localhost:4573/)

Gesamt: 0 Verstöße

| Schritt | Verstöße | Prüfungen |
|---|---|---|
| 1 Start, Service-Worker-Registrierung, Aktivierung | 0 | ✓ App gerendert (Tab-Leiste)<br>✓ Service Worker aktiv (activated)<br>✓ Seite wird vom Service Worker kontrolliert<br>✓ Positivkontrolle "start": Verstoß erkannt (Listener 2, Konsole 3) |
| 2 Testdaten anlegen (IndexedDB, wie Import/Seed) | 0 | ✓ Seed |
| 3 Training: Liste, Training starten, Übung/Satz-Sheet, Satz löschen (ConfirmDialog) | 0 | ✓ Verlauf sichtbar<br>✓ Sheet "Übung hinzufügen" offen<br>✓ Satz gespeichert<br>✓ ConfirmDialog offen |
| 4 Training: Übungen, Übungsverlauf mit Diagramm, Vorlagen-Sheet | 0 | ✓ Diagramm (svg) gerendert<br>✓ Sheet Vorlage offen |
| 5 Essen: Tag, Sheet, Lebensmittelsuche mit dynamischem Katalog-Chunk, Eintrag speichern | 0 | ✓ Tagesansicht<br>✓ Sheet offen<br>✓ Positivkontrolle "essen-sheet-offen": Verstoß erkannt (Listener 2, Konsole 3)<br>✓ Katalog-Treffer geladen<br>✓ Einheiten zur Auswahl (Portion und g)<br>✓ Vorschau für die Portionen<br>✓ Eintrag gespeichert (Sheet zu)<br>✓ Tagesliste nennt die Portion<br>✓ Bearbeiten stellt die Portion wieder her<br>✓ Sheet Tagesziel offen |
| 6 Essen: Lebensmittel verwalten, Sheet Lebensmittel und Eintrag, je mit Löschdialog | 0 | ✓ Sheet Lebensmittel offen<br>✓ Zeile für eigene Portion<br>✓ Löschdialog Lebensmittel offen<br>✓ Sheet Eintrag bearbeiten offen<br>✓ Löschdialog Eintrag offen |
| 7 Gewicht: Liste, Diagramm, Sheet Gewicht eintragen | 0 | ✓ Diagramm (svg) gerendert<br>✓ Positivkontrolle "gewicht-diagramm": Verstoß erkannt (Listener 2, Konsole 3)<br>✓ Sheet offen |
| 8 Einstellungen: Quellen-Abschnitt, Export (Blob-Download) | 0 | ✓ Datenquellen-Abschnitt<br>✓ "Sicherung bereit"<br>✓ Download-Hinweis<br>✓ Blob mit Sicherung erzeugt und als Download ausgelöst |
| 9 Einstellungen: Export (navigator.share-Stub) | 0 | ✓ navigator.share mit 1 Datei aufgerufen |
| 10 Einstellungen: Import (Datei wählen, Vorschau, Bestätigung) | 0 | ✓ Vorschau sichtbar<br>✓ Bestätigungsdialog offen<br>✓ Import abgeschlossen (Vorschau weg) |
| 11 Dunkelmodus: alle vier Tabs und Diagramme | 0 | ✓ theme-init.js hat das Theme gesetzt<br>✓ Seitenhintergrund ist dunkel<br>✓ Diagramm im Dunkelmodus<br>✓ Positivkontrolle "dunkelmodus-diagramm": Verstoß erkannt (Listener 2, Konsole 3) |
| 12 /#/demo gibt es im Produktivbuild nicht | 0 | ✓ Rückfall auf Essen (Hash #/essen) |
| 13 Offline-Neuladen nach Precache (Netzwerk aus) | 0 | ✓ App startet offline<br>✓ Katalogsuche offline (Chunk aus Precache)<br>✓ Positivkontrolle "offline-suchergebnis": Verstoß erkannt (Listener 2, Konsole 3) |

Positivkontrollen (absichtliche Verstöße im jeweiligen Zustand, zählen nicht zur Summe): 5 Stück, alle erkannt

| Kontrolle | Schritt | Listener-Meldungen | Konsolenmeldungen |
|---|---|---|---|
| start | 1 Start, Service-Worker-Registrierung, Aktivierung | 2 | 3 |
| essen-sheet-offen | 5 Essen: Tag, Sheet, Lebensmittelsuche mit dynamischem Katalog-Chunk, Eintrag speichern | 2 | 3 |
| gewicht-diagramm | 7 Gewicht: Liste, Diagramm, Sheet Gewicht eintragen | 2 | 3 |
| dunkelmodus-diagramm | 11 Dunkelmodus: alle vier Tabs und Diagramme | 2 | 3 |
| offline-suchergebnis | 13 Offline-Neuladen nach Precache (Netzwerk aus) | 2 | 3 |

### Einzelmeldungen
- keine

### Ziele (Sitzungen)
- page
- service_worker:http://localhost:4573/sw.js

### Browser
- CDP-Port 51162 (vom Browser gewählt)
- beendet, kein Prozess des Profils übrig

## CSP-Lauf base (http://localhost:4574/fitness-pwa/)

Gesamt: 0 Verstöße

| Schritt | Verstöße | Prüfungen |
|---|---|---|
| 1 Start, Service-Worker-Registrierung, Aktivierung | 0 | ✓ App gerendert (Tab-Leiste)<br>✓ Service Worker aktiv (activated)<br>✓ Seite wird vom Service Worker kontrolliert<br>✓ Positivkontrolle "start": Verstoß erkannt (Listener 2, Konsole 3) |
| 2 Testdaten anlegen (IndexedDB, wie Import/Seed) | 0 | ✓ Seed |
| 3 Training: Liste, Training starten, Übung/Satz-Sheet, Satz löschen (ConfirmDialog) | 0 | ✓ Verlauf sichtbar<br>✓ Sheet "Übung hinzufügen" offen<br>✓ Satz gespeichert<br>✓ ConfirmDialog offen |
| 4 Training: Übungen, Übungsverlauf mit Diagramm, Vorlagen-Sheet | 0 | ✓ Diagramm (svg) gerendert<br>✓ Sheet Vorlage offen |
| 5 Essen: Tag, Sheet, Lebensmittelsuche mit dynamischem Katalog-Chunk, Eintrag speichern | 0 | ✓ Tagesansicht<br>✓ Sheet offen<br>✓ Positivkontrolle "essen-sheet-offen": Verstoß erkannt (Listener 2, Konsole 3)<br>✓ Katalog-Treffer geladen<br>✓ Einheiten zur Auswahl (Portion und g)<br>✓ Vorschau für die Portionen<br>✓ Eintrag gespeichert (Sheet zu)<br>✓ Tagesliste nennt die Portion<br>✓ Bearbeiten stellt die Portion wieder her<br>✓ Sheet Tagesziel offen |
| 6 Essen: Lebensmittel verwalten, Sheet Lebensmittel und Eintrag, je mit Löschdialog | 0 | ✓ Sheet Lebensmittel offen<br>✓ Zeile für eigene Portion<br>✓ Löschdialog Lebensmittel offen<br>✓ Sheet Eintrag bearbeiten offen<br>✓ Löschdialog Eintrag offen |
| 7 Gewicht: Liste, Diagramm, Sheet Gewicht eintragen | 0 | ✓ Diagramm (svg) gerendert<br>✓ Positivkontrolle "gewicht-diagramm": Verstoß erkannt (Listener 2, Konsole 3)<br>✓ Sheet offen |
| 8 Einstellungen: Quellen-Abschnitt, Export (Blob-Download) | 0 | ✓ Datenquellen-Abschnitt<br>✓ "Sicherung bereit"<br>✓ Download-Hinweis<br>✓ Blob mit Sicherung erzeugt und als Download ausgelöst |
| 9 Einstellungen: Export (navigator.share-Stub) | 0 | ✓ navigator.share mit 1 Datei aufgerufen |
| 10 Einstellungen: Import (Datei wählen, Vorschau, Bestätigung) | 0 | ✓ Vorschau sichtbar<br>✓ Bestätigungsdialog offen<br>✓ Import abgeschlossen (Vorschau weg) |
| 11 Dunkelmodus: alle vier Tabs und Diagramme | 0 | ✓ theme-init.js hat das Theme gesetzt<br>✓ Seitenhintergrund ist dunkel<br>✓ Diagramm im Dunkelmodus<br>✓ Positivkontrolle "dunkelmodus-diagramm": Verstoß erkannt (Listener 2, Konsole 3) |
| 12 /#/demo gibt es im Produktivbuild nicht | 0 | ✓ Rückfall auf Essen (Hash #/essen) |
| 13 Offline-Neuladen nach Precache (Netzwerk aus) | 0 | ✓ App startet offline<br>✓ Katalogsuche offline (Chunk aus Precache)<br>✓ Positivkontrolle "offline-suchergebnis": Verstoß erkannt (Listener 2, Konsole 3) |

Positivkontrollen (absichtliche Verstöße im jeweiligen Zustand, zählen nicht zur Summe): 5 Stück, alle erkannt

| Kontrolle | Schritt | Listener-Meldungen | Konsolenmeldungen |
|---|---|---|---|
| start | 1 Start, Service-Worker-Registrierung, Aktivierung | 2 | 3 |
| essen-sheet-offen | 5 Essen: Tag, Sheet, Lebensmittelsuche mit dynamischem Katalog-Chunk, Eintrag speichern | 2 | 3 |
| gewicht-diagramm | 7 Gewicht: Liste, Diagramm, Sheet Gewicht eintragen | 2 | 3 |
| dunkelmodus-diagramm | 11 Dunkelmodus: alle vier Tabs und Diagramme | 2 | 3 |
| offline-suchergebnis | 13 Offline-Neuladen nach Precache (Netzwerk aus) | 2 | 3 |

### Einzelmeldungen
- keine

### Ziele (Sitzungen)
- page
- service_worker:http://localhost:4574/fitness-pwa/sw.js

### Browser
- CDP-Port 9342 (vorgegeben, vorher frei)
- beendet, kein Prozess des Profils übrig
