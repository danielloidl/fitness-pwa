# Content-Security-Policy (CSP)

Stand 2026-11-25. Die App hat keine Netzwerkaufrufe außer dem Laden der eigenen Dateien. Die CSP stellt das technisch sicher: Selbst wenn je ein Skript eingeschleust würde, soll es weder Fremdcode laden noch Daten an einen Fremdhost schicken können (Grenzen siehe unten).

## Richtlinie (wörtlich)

```
default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'
```

Quelle: `src/csp.ts` (`CSP_DIRECTIVES`). Eingefügt wird sie beim Build als `<meta http-equiv="Content-Security-Policy">` als **erstes Element im `<head>`** der gebauten `index.html` (Plugin `cspMetaPlugin`, `apply: 'build'`, in `vite.config.ts`). Der Dev-Server (`npm run dev`) und `vite preview` der Quelle laden keine CSP; nur der Produktivbuild enthält sie. Sie gilt unverändert mit `BASE_PATH=/fitness-pwa/`.

GitHub Pages kann keine HTTP-Header setzen, deshalb ist `<meta>` der einzige Weg.

## Begründung je Direktive

| Direktive | Wert | Begründung (gemessen, nicht vermutet) |
|---|---|---|
| `default-src` | `'none'` | Alles, was nicht ausdrücklich erlaubt ist, wird blockiert. Schriften (`font-src`), Frames, Medien sind deshalb ohne eigene Direktive gesperrt: Die App lädt keine Schriften (nur System-Schriften), kein `@font-face`, kein `url(...)` im CSS. |
| `script-src` | `'self'` | Der Build erzeugt nur Skriptdateien: Einstiegsmodul, Lazy-Chunks (Seiten, Diagramm, Lebensmittelkatalog), `registerSW.js` und `theme-init.js` (klassisches Skript aus `public/`, setzt das Theme vor dem ersten Zeichnen). Es gibt **kein** Inline-Skript (vite-plugin-pwa mit `registerSW.js` als Datei, Vite-Preload-Hilfe liegt im Chunk, nicht inline); `unsafe-inline`, `unsafe-eval` und Hashes sind nicht nötig. Test: `src/csp.test.ts` (kein `<script>` ohne `src`, keine `on…`-Attribute). Im gebauten Code kommt weder `eval(` noch `new Function` vor (geprüft in `dist/assets/*.js`, `sw.js`, `workbox-*.js`). |
| `style-src` | `'self'` | Das gesamte CSS liegt in einer Datei (Tailwind). **Kein `unsafe-inline` nötig (gilt für die heutigen Versionen von React und recharts, siehe `package.json`; eine neue Version oder Abhängigkeit, die Styles per `setAttribute('style')` oder `<style>`-Element setzt, würde blockiert):** React setzt `style={{…}}` (Fortschrittsbalken, Diagramm, Layouthöhen) über das CSSOM (`element.style.…`), und das blockiert `style-src` nicht. Beleg: Eine gesonderte Messung (erste Fassung des Browser-Laufs) zeigte, dass `setAttribute('style', …)` blockiert wird (`style-src-attr`), während alle App-Funktionen im Chromium-Lauf ohne Verstoß liefen (inkl. recharts-Diagramme in Hell und Dunkel). |
| `img-src` | `'self'` | Nur Icons und Favicon aus dem eigenen Ursprung. Es gibt keine `data:`- oder `blob:`-Bilder in App-Code und CSS (Suche im Quelltext und im Build). Weggelassen und im Lauf bestätigt. |
| `connect-src` | `'self'` | Die App ruft nur eigene Dateien ab (Service Worker, dynamisch geladener Katalog-Chunk). Die Daten bleiben in IndexedDB; keine fetch/XHR/WebSocket-Aufrufe an Fremdhosts. |
| `manifest-src` | `'self'` | `manifest.webmanifest` vom eigenen Ursprung. Wegen `default-src 'none'` ausdrücklich nötig. |
| `worker-src` | `'self'` | Registrierung des Service Workers `sw.js` vom eigenen Ursprung (Scope = `BASE_PATH`). |
| `frame-src`, `child-src` | (nicht gesetzt) | Fallen auf `default-src 'none'` zurück: Die App kann keine Frames/iframes einbetten und Worker nur über `worker-src 'self'` starten. Die App nutzt keine Frames. |
| `object-src` | `'none'` | Keine Plugins/`<object>`/`<embed>`. |
| `base-uri` | `'self'` | Verhindert, dass ein eingeschleustes `<base>` relative URLs auf einen Fremdhost umbiegt. |
| `form-action` | `'none'` | Die App sendet keine Formulare (Formulare sind per JS abgefangen). Der Test lief ohne Verstoß. |

Bewusst nicht aufgenommen, weil per `<meta>` wirkungslos: `frame-ancestors`, `report-uri`/`report-to`, `sandbox`. Außerdem nicht: `upgrade-insecure-requests`, `require-trusted-types-for` (nicht geprüft, kein Bedarf).

## Grenzen (ehrlich)

1. **Clickjacking:** `frame-ancestors` (und `X-Frame-Options`) funktionieren nur als HTTP-Header. GitHub Pages erlaubt keine eigenen Header, die App kann also von einer fremden Seite in einen Frame geladen werden. Die App hat kein Login und keine Aktionen mit Außenwirkung (alle Daten lokal), das Risiko ist gering, aber nicht null. Abhilfe nur durch einen anderen Host mit Headern.
2. **Navigation ist nicht beschränkt:** `navigate-to` gibt es in CSP nicht mehr; Links und `window.open` auf Fremdseiten kann die Richtlinie nicht verhindern (sie regelt das Laden von Ressourcen, nicht das Navigieren). Die App hat nur drei Links nach außen, alle im Abschnitt „Datenquellen“ der Einstellungen (`DatenquellenAbschnitt.tsx`, `target="_blank" rel="noopener noreferrer"`): `https://blsdb.de`, `https://doi.org/10.25826/Data20251217-134202-0`, `https://creativecommons.org/licenses/by/4.0/deed.de`. Das ist Navigation durch den Nutzer, kein Laden von Inhalten in die App.
3. **Kein Verstoßbericht:** `report-uri` geht per `<meta>` nicht. Verstöße zeigt nur die Browserkonsole.
4. **Wirkung erst ab dem `<meta>`:** Die CSP gilt nur für Inhalte, die nach dem Tag geladen werden; deshalb steht es als erstes Element im `<head>` (Test prüft das).
5. **Service Worker:** Die Meta-CSP des Dokuments gilt nicht für den Service Worker. `sw.js` und `workbox-*.js` werden von GitHub Pages ohne CSP-Header ausgeliefert, der Service Worker läuft also ohne eigene CSP. Er lädt Workbox per `importScripts('./workbox-….js')` vom eigenen Ursprung, ohne `eval`. Ein Fremdskript im Service Worker würde die Richtlinie daher nicht verhindern; das einzige Mittel dagegen ist, dass nur eigene Dateien deployt werden. Das Dokument kann den Service Worker nicht mit Fremdcode füttern (`worker-src 'self'`).
6. **Browser:** Der Beleg stammt ausschließlich aus Edge/Chromium im Headless-Lauf. Ob iOS/Safari (WebKit) beim Blob-Download oder bei `navigator.share` etwas blockiert, zeigt erst der echte iPhone-Test von Export und Import (offener Pflichtpunkt aus H). `navigator.share` wurde im Lauf nur als Stub aufgerufen, der Blob-Download nur bis zum erzeugten Blob geprüft (der Browser-Download selbst wurde nicht beobachtet).
7. **Nicht geprüft:** der Ladefehler-Pfad des Katalogs (Chunk nicht erreichbar) unter CSP; die CSP verhindert ihn nicht, er wurde aber nicht ausgelöst. Auch nicht geprüft: Verhalten bei zukünftigen Abhängigkeiten, die Inline-Styles per `setAttribute` oder Inline-Skripte erzeugen. Dann zeigt `npm test` (nur Dokument) nichts, der Browser-Lauf (`scripts/csp-check.mjs`) aber Verstöße.

## Prüfen

Automatisch (`npm test`, ohne Browser): `src/csp.test.ts` baut die App in ein Temp-Verzeichnis (einmal ohne, einmal mit `BASE_PATH=/fitness-pwa/`) und prüft im erzeugten `index.html`: genau ein Meta-CSP als erstes Element im `<head>`; `default-src 'none'`; `script-src` nur `'self'`; kein `unsafe-eval`/`unsafe-inline`/`*`/`http(s)://`; `object-src 'none'`; `base-uri 'self'`; `connect-src` nur `'self'`; kein Inline-`<script>`, keine `on…`-Attribute, keine `style`-Attribute, kein `javascript:`. Außerdem (beide Builds): genau ein klassisches `<script src>` für `theme-init.js` vor dem Modulskript, mit richtigem Basis-Pfad, Datei unverändert in `dist` und im Precache-Manifest von `sw.js`.

Im Browser (Beweis im Edge/Chromium-Headless-Lauf, dass nichts blockiert wird):

```
npm run build
npx vite preview --port 4573 --strictPort            # zweites Terminal
node scripts/csp-check.mjs http://localhost:4573/ root
# mit Unterpfad:
BASE_PATH=/fitness-pwa/ npx vite build --outDir ../_tools/dist-base --emptyOutDir
BASE_PATH=/fitness-pwa/ npx vite preview --outDir ../_tools/dist-base --port 4574 --strictPort
node scripts/csp-check.mjs http://localhost:4574/fitness-pwa/ base
```

(Git-Bash unter Windows: `MSYS_NO_PATHCONV=1` voranstellen, sonst wird `/fitness-pwa/` zu einem Windows-Pfad umgeschrieben.) Die beiden Vorschau-Server laufen je in einem eigenen Terminal und werden nach dem Lauf beendet.

Umgebungsvariablen: `EDGE` (Browserpfad), `OUT` (Ausgabeordner), `CDP_PORT` (fester Debug-Port, optional):

- **Ohne `CDP_PORT`** (Normalfall) wählt der Browser selbst einen freien Port. Das Skript liest ihn aus der Datei `DevToolsActivePort` im eigenen Wegwerf-Profil (`csp-profile-*`).
- **Mit `CDP_PORT=9342 node scripts/csp-check.mjs …`** prüft das Skript vor dem Browserstart, dass auf dem Port niemand lauscht (sonst Abbruch ohne Start), und nach dem Verbinden, dass der antwortende Browser zum eigenen Profil gehört (sonst Abbruch).

So hängt sich ein Lauf nicht an einen fremden oder liegen gebliebenen Browser. Am Ende, auch bei einem Abbruch durch einen Fehler, beendet das Skript alle Prozesse seines Profils und prüft, dass keiner übrig ist (`proc.kill()` allein hat Edge unter Windows nicht beendet). Strg+C wird abgefangen (SIGINT-Handler), das ist aber nicht geprüft. Der Bericht nennt unter „Browser“ Port und Ergebnis. Die Prozesssuche ist nur unter Windows erprobt; auf anderen Systemen nutzt das Skript `pgrep` (nicht geprüft). Wird der Node-Prozess hart beendet (Task-Manager, `timeout` unter Windows), kann nichts aufgeräumt werden.

Exit-Code **0**: alles erfüllt. **1**: Verstoß, fehlgeschlagene Prüfung, Positivkontrolle nicht erkannt oder Browser-Prozesse übrig. **2**: Abbruch (z. B. Port belegt, Browser nicht erreichbar). Der Verstoß-Listener im Seitenkontext wird bei jeder Navigation neu installiert und meldet sofort per Konsole; zusätzlich wird `window.__csp` vor jeder Navigation und nach jedem Schritt ausgelesen. Jede Meldung hat eine eindeutige id und wird nur einmal gezählt.

### Release-Checkliste

Vor jedem Release (Deploy nach GitHub Pages):

1. `npm test` (enthält `src/csp.test.ts`), `npm run lint`, `npx tsc --noEmit`, `npm run build`.
2. `scripts/csp-check.mjs` gegen die gebaute App laufen lassen, **beide Varianten** (Stamm und `BASE_PATH=/fitness-pwa/`); Ergebnis muss „0 Verstöße“, „alle Positivkontrollen erkannt“, alle Prüfungen erfüllt (Exit-Code 0) und „kein Prozess des Profils übrig“ sein; `docs/csp-konsolenprotokoll.md` aktualisieren.
3. Nach dem Deploy einmal die echte URL öffnen und die Browserkonsole auf „Refused to …“ prüfen; auf dem iPhone Export, Teilen und Import einmal von Hand ausführen (siehe Grenze 6).
4. Bei neuen Abhängigkeiten oder Änderungen an `index.html`/Vite-Plugins: Punkt 2 zwingend.

## Messprotokoll

Vollständig in `docs/csp-konsolenprotokoll.md` (Stand 2026-11-27, Commit `ed93999`, Endstand nach dem P4-Merge, Edge/Chromium headless, ein Browser). Ergebnis beider Läufe (Stamm und `/fitness-pwa/`): **0 Verstöße im Edge/Chromium-Headless-Lauf**, keine Konsolenfehler, 45 von 45 Prüfungen in 13 Schritten erfüllt, Exit-Code 0, kein Browser-Prozess übrig. Nicht belegt sind Safari/iPhone, der echte Browser-Download und das echte Teilen (siehe Grenzen).

| Funktion | Verstöße (Stamm / Unterpfad) |
|---|---|
| Start, Service-Worker-Registrierung und -Aktivierung, Kontrolle der Seite | 0 / 0 |
| Training: Verlauf, starten, Übung wählen, Satz speichern, Satz-Sheet, ConfirmDialog | 0 / 0 |
| Training: Übungsliste, Übungsdetail mit Diagramm, Vorlagen-Sheet | 0 / 0 |
| Essen: Tagesansicht, Sheet, Lebensmittelsuche (dynamisches Laden des Katalog-Chunks), Einheit wählen (Portion oder g) mit Vorschau, Eintrag speichern, Portion in der Tagesliste und beim Bearbeiten, Tagesziel-Sheet | 0 / 0 |
| Essen: „Lebensmittel verwalten“, Lebensmittel-Sheet (mit Zeile für eigene Portion) und Eintrag-Sheet, je mit Löschdialog | 0 / 0 |
| Gewicht: Liste, Diagramm, Sheet | 0 / 0 |
| Einstellungen: Datenquellen-Abschnitt, Export (Blob erzeugt; Download-Hinweis der App sichtbar) | 0 / 0 |
| Einstellungen: Export mit `navigator.share`-Stub (nur Stub, kein echtes Teilen) | 0 / 0 |
| Einstellungen: Import (Datei wählen, Vorschau, Bestätigungsdialog) | 0 / 0 |
| Dunkelmodus, alle vier Tabs, Diagramm | 0 / 0 |
| `/#/demo` im Produktivbuild: Rückfall auf `/#/essen` | 0 / 0 |
| Offline-Neuladen nach Precache (Netzwerk aus), Katalogsuche offline | 0 / 0 |
| 5 Positivkontrollen (absichtliche Verstöße im Zustand: Start, Essen-Sheet offen, Gewicht-Diagramm, Dunkelmodus-Diagramm, offline mit Suchergebnis), je Listener ≥ 2 und Konsole ≥ 1 | 5 / 5 erkannt |
