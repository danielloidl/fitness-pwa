# K22 – Tab-Bar springt: Ursache, Quellen, Umbau

## Ergebnis in Kürze
Die Ursache ist **plausibel, aber nicht bewiesen**. Das Springen ließ sich nur auf Daniels iPhone beobachten, nicht hier nachstellen.

Bisheriger Aufbau: Das **Fenster** scrollte, die Tab-Bar lag mit `position: fixed; bottom: 0` darüber. Damit hängt ihre Lage davon ab, wie iOS fixierte Elemente beim Scrollen, Überziehen und nach Viewport-Änderungen (Tastatur, App-Wechsel) neu positioniert. Dazu kam der Overlay-Trick `body { position: fixed }`, der das Fenster zusätzlich umbaute.

Neuer Aufbau: Das Fenster scrollt nie. App-Wurzel `fixed inset-0` als Flex-Spalte, ein Scroll-Container für den Inhalt, Tab-Bar als normales Flex-Element darunter. Kein JavaScript, das die Leiste nachrückt.

Die Wurzel ist die einzige Höhenquelle (der Viewport); html/body setzen keine Höhe, nichts liegt im Dokumentfluss, darum kann das Dokument auch programmatisch nicht scrollen. Die Wurzel ist zwar `fixed`, liegt aber über einem Fenster, das nicht scrollt. Dass iOS sie deshalb stabil hält, ist eine Vermutung. Die seitliche Safe-Area (Querformat) wird nur an der Wurzel angewendet.

## Quellen (gelesen am 2026-11-25 über einen Web-Fetch-Agenten)

| Quelle | Datum | Was dort steht | Bezug zu uns |
|---|---|---|---|
| https://bugs.webkit.org/show_bug.cgi?id=297779 „Fixed elements move up and down when the scroll direction changes“ | eröffnet 2025-08-22, letzter Kommentar 2026-10-01; RESOLVED MOVED (an Apple intern, kein Beleg für eine Behebung) | iOS 26; Kommentare sagen, in 26.1 nicht vollständig behoben | Gleiches Muster (fixed + Scrollen). Betrifft laut Seite Safari-Tab und WKWebView; die installierte App wird **nicht** erwähnt |
| https://bugs.webkit.org/show_bug.cgi?id=300523 „… shifts the viewport upward when scrolling or closing the keyboard“ | eröffnet 2025-10-10; Status NEW | iOS 26, iPhone mit Dynamic Island; Apple nennt 26.1 beta als Fix, ein Kommentar von 2026 meldet eine Variante unter 26.6.2 | Passt zum Auslöser Scrollen/Tastatur; Safari-Tab bzw. WebView |
| https://bugs.webkit.org/show_bug.cgi?id=301857 | 2025-11-03; CONFIGURATION CHANGED | Viewport bleibt nach Tastatur-Schließen kleiner (iOS 26.0.1), laut Melder in 26.1 behoben | Nur WKWebView (Cordova) |
| https://developer.apple.com/forums/thread/800125 | 2025-09 (nur Seite 1 von 2 gelesen) | Nach Tastatur-Schließen bleibt die sichtbare Höhe zu klein, fixed-Elemente sitzen falsch (iOS 26.0) | Safari/WebView, installierte App nicht erwähnt |
| https://developer.apple.com/forums/thread/744327 | 2024-01 bis 2024-12; unbeantwortet | Installierte PWA, iOS 17: `position: fixed` unten bleibt beim Scrollen nicht unten | Näher an Daniels Fall (installiert), aber ohne Ursache und ohne Apple-Antwort |
| https://dev.to/cederhook/fixing-the-ios-standalone-pwa-keyboard-bug-that-shrinks-your-viewport-for-good-63d | „Jul 27“ (Jahr nicht angezeigt) | Installierte PWA (getestet iOS 17/18): Viewport schrumpft nach dem ersten Tastatur-Öffnen und bleibt so bis zum Beenden der App | Entwicklerbericht, keine Apple-Aussage. **Restrisiko**, siehe unten |
| https://github.com/al-writer/PWA-Budget/pull/17 | 2026-11-04 | Installierte iPhone-App: fixed Tab-Bar sitzt nach dem Start zu hoch; Autor vermutet veraltetes Layout der fixed-Leiste; Fix laut PR nicht am Gerät geprüft | Gleiches Symptom, einzelner Entwicklerbericht |

Welche iOS-Version Daniel nutzt, ist nicht bekannt.

## Vermutungen (nicht belegt)
- Dass in der **installierten** App dieselben WebKit-Fehler wirken wie in Safari/WebView.
- Dass der Umbau das Springen auf dem iPhone beseitigt: Er entfernt die fixed-Leiste und das Fenster-Scrollen, also die gemeinsamen Zutaten der Berichte.

## Restrisiken, nur am iPhone prüfbar
- Echtes Gummiband, Standalone-Modus, App-Wechsel.
- Tastatur: iOS verkleinert beim Öffnen anders als die Simulation (die verkleinert den ganzen Viewport). Die Headless-Prüfung dazu ist deshalb nur ein schwacher Hinweis.
- Falls iOS selbst den Viewport nach der Tastatur zu klein lässt (dev.to-Bericht), säße auch die neue Leiste höher. Das wäre ein Systemfehler, den das Layout nicht behebt.
- Vermutung: Tippen auf die Statusleiste („nach oben scrollen“) wirkt bei einem inneren Scroll-Container eventuell nicht mehr.

## Messung (Headless Edge, 390×844, Produktivbuild + preview)
37/37 Prüfungen erfüllt, Rohdaten in `../screenshots-l1/messung.json`. Leiste unten = Fensterhöhe (844 bzw. 450) vor/nach Scrollen, Überziehen, Tabwechsel, Sheet und Höhenwechsel; Fenster-Scroll immer 0. `document.scrollingElement.scrollTop` bleibt 0 nach `scrollIntoView` (Importvorschau), nach Höhenwechsel und nach erzwungenem Scrollversuch. Querformat 844×390 mit simuliertem Seiten-Inset 47 px (`Emulation.setSafeAreaInsetsOverride`): Tab-Bar und Inhalt liegen bei 47–797 px, also einmal eingerückt. Vor dem Sheet-Test belegt eine Gegenprobe, dass Wischen und Mausrad den Container tatsächlich scrollen.
