# CSP-Konsolenprotokoll

Erzeugt mit `scripts/csp-check.mjs` (Edge/Chromium headless über CDP, ein Browser, 390×844, Produktivbuild per `vite preview`). Stand 2026-11-25. **Aussage: 0 Verstöße im Edge/Chromium-Headless-Lauf**; Safari/iPhone, echter Browser-Download und echtes Teilen sind damit nicht belegt (Blob nur „erzeugt“, `navigator.share` nur als Stub). Die Richtlinie steht in `docs/csp.md`.

Gezählt werden `securitypolicyviolation`-Ereignisse im Seitenkontext (Listener wird bei jeder Navigation neu installiert, meldet sofort per Konsole, eindeutige id je Verstoß) sowie Konsolen-/Log-Meldungen mit "Refused to"/"violates the following Content Security Policy" der Seite und des Service-Worker-Ziels. Alle Konsolenfehler und Skriptfehler werden zusätzlich als "Hinweis" aufgelistet (keine vorhanden). Die Positivkontrollen erzeugen absichtlich Verstöße (Bild und fetch auf `https://example.org/__control__/…`) im jeweiligen Zustand und müssen im selben Schritt über Listener und Konsole erkannt werden; sie zählen nicht zur Summe.

Die Zeilen "Ziele" mit chrome-extension:… sind Hintergrundseiten des Browserprofils und nicht Teil der App.

# CSP-Lauf root (http://localhost:4573/)

Gesamt: 0 Verstöße

| Schritt | Verstöße | Prüfungen |
|---|---|---|
| 1 Start, Service-Worker-Registrierung, Aktivierung | 0 | ✓ App gerendert (Tab-Leiste)<br>✓ Service Worker aktiv (activated)<br>✓ Seite wird vom Service Worker kontrolliert<br>✓ Positivkontrolle "start": Verstoß erkannt (Listener 2, Konsole 3) |
| 2 Testdaten anlegen (IndexedDB, wie Import/Seed) | 0 | ✓ Seed |
| 3 Training: Liste, Training starten, Übung/Satz-Sheet, Satz löschen (ConfirmDialog) | 0 | ✓ Verlauf sichtbar<br>✓ Sheet "Übung hinzufügen" offen<br>✓ Satz gespeichert<br>✓ ConfirmDialog offen |
| 4 Training: Übungen, Übungsverlauf mit Diagramm, Vorlagen-Sheet | 0 | ✓ Diagramm (svg) gerendert<br>✓ Sheet Vorlage offen |
| 5 Essen: Tag, Sheet, Lebensmittelsuche mit dynamischem Katalog-Chunk, Eintrag speichern | 0 | ✓ Tagesansicht<br>✓ Sheet offen<br>✓ Positivkontrolle "essen-sheet-offen": Verstoß erkannt (Listener 2, Konsole 3)<br>✓ Katalog-Treffer geladen<br>✓ Eintrag gespeichert (Sheet zu)<br>✓ Sheet Tagesziel offen |
| 6 Essen: Ansicht Lebensmittel, Sheet Lebensmittel bearbeiten, Eintrag bearbeiten/löschen-Dialog | 0 | ✓ Sheet Lebensmittel offen<br>✓ Sheet Eintrag bearbeiten offen |
| 7 Gewicht: Liste, Diagramm, Sheet Gewicht eintragen | 0 | ✓ Diagramm (svg) gerendert<br>✓ Positivkontrolle "gewicht-diagramm": Verstoß erkannt (Listener 2, Konsole 3)<br>✓ Sheet offen |
| 8 Einstellungen: Quellen-Abschnitt, Export (Blob-Download) | 0 | ✓ Datenquellen-Abschnitt<br>✓ "Sicherung bereit"<br>✓ Download-Hinweis<br>✓ Blob mit Sicherung erzeugt und als Download ausgelöst |
| 9 Einstellungen: Export (navigator.share-Stub) | 0 | ✓ navigator.share mit 1 Datei aufgerufen |
| 10 Einstellungen: Import (Datei wählen, Vorschau, Bestätigung) | 0 | ✓ Vorschau sichtbar<br>✓ Bestätigungsdialog offen<br>✓ Import abgeschlossen (Vorschau weg) |
| 11 Dunkelmodus: alle vier Tabs und Diagramme | 0 | ✓ Diagramm im Dunkelmodus<br>✓ Positivkontrolle "dunkelmodus-diagramm": Verstoß erkannt (Listener 2, Konsole 3) |
| 12 /#/demo gibt es im Produktivbuild nicht | 0 | ✓ Rückfall auf Training (Hash #/training) |
| 13 Offline-Neuladen nach Precache (Netzwerk aus) | 0 | ✓ App startet offline<br>✓ Katalogsuche offline (Chunk aus Precache)<br>✓ Positivkontrolle "offline-suchergebnis": Verstoß erkannt (Listener 2, Konsole 3) |

Positivkontrollen (absichtliche Verstöße im jeweiligen Zustand, zählen nicht zur Summe): 5 Stück, alle erkannt

| Kontrolle | Schritt | Listener-Meldungen | Konsolenmeldungen |
|---|---|---|---|
| start | 1 Start, Service-Worker-Registrierung, Aktivierung | 2 | 3 |
| essen-sheet-offen | 5 Essen: Tag, Sheet, Lebensmittelsuche mit dynamischem Katalog-Chunk, Eintrag speichern | 2 | 3 |
| gewicht-diagramm | 7 Gewicht: Liste, Diagramm, Sheet Gewicht eintragen | 2 | 3 |
| dunkelmodus-diagramm | 11 Dunkelmodus: alle vier Tabs und Diagramme | 2 | 3 |
| offline-suchergebnis | 13 Offline-Neuladen nach Precache (Netzwerk aus) | 2 | 3 |

## Einzelmeldungen
- keine

## Ziele (Sitzungen)
- page
- service_worker:http://localhost:4573/sw.js
- other:


# CSP-Lauf base (http://localhost:4574/fitness-pwa/)

Gesamt: 0 Verstöße

| Schritt | Verstöße | Prüfungen |
|---|---|---|
| 1 Start, Service-Worker-Registrierung, Aktivierung | 0 | ✓ App gerendert (Tab-Leiste)<br>✓ Service Worker aktiv (activated)<br>✓ Seite wird vom Service Worker kontrolliert<br>✓ Positivkontrolle "start": Verstoß erkannt (Listener 2, Konsole 3) |
| 2 Testdaten anlegen (IndexedDB, wie Import/Seed) | 0 | ✓ Seed |
| 3 Training: Liste, Training starten, Übung/Satz-Sheet, Satz löschen (ConfirmDialog) | 0 | ✓ Verlauf sichtbar<br>✓ Sheet "Übung hinzufügen" offen<br>✓ Satz gespeichert<br>✓ ConfirmDialog offen |
| 4 Training: Übungen, Übungsverlauf mit Diagramm, Vorlagen-Sheet | 0 | ✓ Diagramm (svg) gerendert<br>✓ Sheet Vorlage offen |
| 5 Essen: Tag, Sheet, Lebensmittelsuche mit dynamischem Katalog-Chunk, Eintrag speichern | 0 | ✓ Tagesansicht<br>✓ Sheet offen<br>✓ Positivkontrolle "essen-sheet-offen": Verstoß erkannt (Listener 2, Konsole 3)<br>✓ Katalog-Treffer geladen<br>✓ Eintrag gespeichert (Sheet zu)<br>✓ Sheet Tagesziel offen |
| 6 Essen: Ansicht Lebensmittel, Sheet Lebensmittel bearbeiten, Eintrag bearbeiten/löschen-Dialog | 0 | ✓ Sheet Lebensmittel offen<br>✓ Sheet Eintrag bearbeiten offen |
| 7 Gewicht: Liste, Diagramm, Sheet Gewicht eintragen | 0 | ✓ Diagramm (svg) gerendert<br>✓ Positivkontrolle "gewicht-diagramm": Verstoß erkannt (Listener 2, Konsole 3)<br>✓ Sheet offen |
| 8 Einstellungen: Quellen-Abschnitt, Export (Blob-Download) | 0 | ✓ Datenquellen-Abschnitt<br>✓ "Sicherung bereit"<br>✓ Download-Hinweis<br>✓ Blob mit Sicherung erzeugt und als Download ausgelöst |
| 9 Einstellungen: Export (navigator.share-Stub) | 0 | ✓ navigator.share mit 1 Datei aufgerufen |
| 10 Einstellungen: Import (Datei wählen, Vorschau, Bestätigung) | 0 | ✓ Vorschau sichtbar<br>✓ Bestätigungsdialog offen<br>✓ Import abgeschlossen (Vorschau weg) |
| 11 Dunkelmodus: alle vier Tabs und Diagramme | 0 | ✓ Diagramm im Dunkelmodus<br>✓ Positivkontrolle "dunkelmodus-diagramm": Verstoß erkannt (Listener 2, Konsole 3) |
| 12 /#/demo gibt es im Produktivbuild nicht | 0 | ✓ Rückfall auf Training (Hash #/training) |
| 13 Offline-Neuladen nach Precache (Netzwerk aus) | 0 | ✓ App startet offline<br>✓ Katalogsuche offline (Chunk aus Precache)<br>✓ Positivkontrolle "offline-suchergebnis": Verstoß erkannt (Listener 2, Konsole 3) |

Positivkontrollen (absichtliche Verstöße im jeweiligen Zustand, zählen nicht zur Summe): 5 Stück, alle erkannt

| Kontrolle | Schritt | Listener-Meldungen | Konsolenmeldungen |
|---|---|---|---|
| start | 1 Start, Service-Worker-Registrierung, Aktivierung | 2 | 3 |
| essen-sheet-offen | 5 Essen: Tag, Sheet, Lebensmittelsuche mit dynamischem Katalog-Chunk, Eintrag speichern | 2 | 3 |
| gewicht-diagramm | 7 Gewicht: Liste, Diagramm, Sheet Gewicht eintragen | 2 | 3 |
| dunkelmodus-diagramm | 11 Dunkelmodus: alle vier Tabs und Diagramme | 2 | 3 |
| offline-suchergebnis | 13 Offline-Neuladen nach Precache (Netzwerk aus) | 2 | 3 |

## Einzelmeldungen
- keine

## Ziele (Sitzungen)
- page
- service_worker:http://localhost:4574/fitness-pwa/sw.js
- other:

