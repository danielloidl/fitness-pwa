# Fitness Tracking App

PWA zum Tracken von Essen und Trainings (iPhone, nur lokal, kein Login).

## Sicherheit / CSP

Der Produktivbuild enthält eine strenge Content-Security-Policy (`default-src 'none'`, nur eigene Skripte/Styles/Verbindungen, keine fremden Hosts, kein Inline-Skript). Weil GitHub Pages keine HTTP-Header setzt, steht sie als `<meta http-equiv>` als erstes Element im `<head>` von `index.html` (Plugin in `vite.config.ts`, Quelle `src/csp.ts`; nur beim Build, nicht im Dev-Server). `frame-ancestors`, `report-uri` und `sandbox` wirken per `<meta>` nicht (kein Clickjacking-Schutz). Richtlinie, Begründung je Direktive, Grenzen und Messprotokoll: [docs/csp.md](docs/csp.md) (0 Verstöße im Edge/Chromium-Headless-Lauf; Safari/iPhone erst mit dem echten iPhone-Test von Export/Import belegt). Prüfung: `npm test` (`src/csp.test.ts`) und der Browser-Lauf `node scripts/csp-check.mjs <URL> <Name>`, vor jedem Release (Checkliste in `docs/csp.md`). Links nach außen (Datenquellen in den Einstellungen) sind Navigation und nicht durch die CSP beschränkt.
