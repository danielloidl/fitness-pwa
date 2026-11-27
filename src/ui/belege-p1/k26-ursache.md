# K26 – Tastatur schiebt die obersten Treffer aus dem Bild: Ursache, Quellen, Umbau

## Ergebnis in Kürze
Die Ursache ist **nicht bewiesen**. Daniels Fehlerbild ließ sich nur auf dem iPhone beobachten, nicht hier nachstellen. Warum es **nur beim ersten Mal** auftritt, erklärt keine der gelesenen Quellen.

Belegt ist: Die Bildschirmtastatur kann den sichtbaren Bereich (Visual Viewport) verkleinern, ohne den Layout-Viewport zu ändern. Das Sheet war am Layout-Viewport ausgerichtet (`fixed inset-0`, Panel unten, `max-h-[92dvh]`). Es kennt die Tastatur also nicht.

Umbau: Solange die Tastatur offen ist, folgt das Sheet `window.visualViewport` (`offsetTop`, `height`); das Panel sitzt über der Tastatur und ist höchstens so hoch wie der sichtbare Bereich (`useVisibleViewport` in `../useOverlay.ts`). Ohne Tastatur gilt unverändert das CSS.

## Quellen (gelesen am 2026-11-27 über einen Web-Fetch-Agenten)

| Quelle | Datum / Stand | Was dort steht | Einordnung | Bezug zu uns |
|---|---|---|---|---|
| https://developer.mozilla.org/en-US/docs/Web/API/VisualViewport | geändert 2026-08-12 | Die Bildschirmtastatur kann den Visual Viewport verkleinern, ohne den Layout-Viewport zu ändern; `offsetTop` ist der Abstand zwischen beiden | MDN, nicht iOS-spezifisch | Grundlage der Lösung |
| https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement/focus | geändert 2025-06-23 | `preventScroll: true`: `focus()` scrollt das Element nicht ins Bild | MDN; zu Tastatur oder iOS steht dort nichts | Ob `preventScroll` das Verschieben durch die Tastatur verhindert, ist **nicht belegt** |
| https://bugs.webkit.org/show_bug.cgi?id=237851 | 2022-03-14, geändert 2023-07-17, NEW | Installierte Web-App, iOS 15.4: `visualViewport.offsetTop` ist bei offener Tastatur manchmal 0 und erst verzögert richtig; ein Kommentar nennt zwei Animation-Frames als Abhilfe | WebKit-Fehlerbericht | Darum liest die Lösung nach zwei Frames und nach 300 ms nach |
| https://bugs.webkit.org/show_bug.cgi?id=311821 | 2026-04-09, geändert 2026-07-28, NEW | iOS 26.4.1, WKWebView (Chrome): Tastatur verschiebt den sichtbaren Bereich trotz gesperrtem body; ein Kommentar sagt, `offsetTop` werde auf iOS 26 offenbar nicht richtig nachgeführt | WebKit-Fehlerbericht, nicht die installierte PWA | **Restrisiko:** Meldet iOS `offsetTop` falsch, kann auch die Lösung falsch sitzen |
| https://developer.apple.com/forums/thread/824765 | April 2026, ohne Antwort | Safari: Tastatur „schiebt alles nach oben“, fixierter Kopf bleibt nicht oben | Entwicklerbericht | Gleiches Symptom, ohne Ursache |
| https://developer.apple.com/forums/thread/800125?page=2 | ab Sept. 2025, nur Seite 2 gelesen | iOS 26: `offsetTop` und Höhe werden nach dem Schließen der Tastatur nicht zurückgesetzt; ein Beitrag (Juni 2026) meldet das auch für die iOS-27-Beta | Entwicklerberichte, keine Apple-Lösung auf der gelesenen Seite | Darum zählt erst eine Verkleinerung ab 150 px als „Tastatur offen“ |
| https://github.com/adobe/react-spectrum/issues/9172 | 2025-11-12, offen | iOS 26 Safari: Beim erneuten Fokussieren in einem Modal rutscht es nach oben (iOS 18 nicht) | Entwicklerbericht | Zeigt, dass sich das erste und spätere Fokussieren unterschiedlich verhalten können; hier ist aber das **spätere** betroffen, bei Daniel das erste |
| https://bugs.webkit.org/show_bug.cgi?id=259770 | geändert 2026-11-24, RESOLVED FIXED | Kommentare: `interactive-widget` wurde vor der iOS-27.3-Beta ignoriert; dort verhalte sich `resizes-content` nicht wie erwartet | WebKit-Fehlerbericht | Kein Fix für uns, siehe unten |
| https://bugs.webkit.org/show_bug.cgi?id=319903 | geschlossen 2026-07-31, RESOLVED FIXED | `resizes-content` in WebKit eingebaut; keine iOS-Version genannt | WebKit-Fehlerbericht | wie oben |
| https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meta/name/viewport | geändert 2026-09-23 | Bedeutung der Werte von `interactive-widget`; Standard ist `resizes-visual` | MDN; die Browser-Tabelle wurde nicht mitgeliefert | wie oben |
| https://developer.mozilla.org/en-US/docs/Web/CSS/length | geändert 2026-07-08 (nur Anfang gelesen) | Definition von `dvh`; zur Bildschirmtastatur steht im gelesenen Teil nichts | MDN | Wir verlassen uns bei offener Tastatur nicht auf `dvh` |

Aus der Welle 7 (`src/app/belege-l1/k22-ursache.md`, gelesen am 2026-11-25, heute nicht erneut): Entwicklerbericht auf dev.to, wonach in der installierten PWA der Viewport **nach dem ersten Tastatur-Öffnen** kleiner bleibt. Welche iOS-Version Daniel nutzt, ist nicht bekannt.

## Belegt (an unserer App gemessen)
Headless Edge mit nachgebildeter Tastatur (`messung.json`), Stand ohne Anpassung:
- Bei wenigen Treffern liegt das unten angedockte Panel (Oberkante 363 px) so, dass Suchfeld (486 px) und alle Treffer **hinter** der Tastatur sind (sichtbar nur bis 508 px).
- Verschiebt sich der sichtbare Bereich um die Tastaturhöhe, sind bei voller Liste Suchfeld (191 px) und erster Treffer (273 px) **oberhalb** des Bildes (sichtbar erst ab 336 px). Das sähe so aus wie Daniels Beschreibung; dass iOS wirklich so verschiebt, ist damit nicht gezeigt, die Verschiebung ist in der Messung vorgegeben.

## Vermutungen (nicht belegt)
- iOS verschiebt beim ersten Öffnen den sichtbaren Bereich nach oben, um das Feld zu zeigen, und nimmt dabei die obersten Treffer aus dem Bild.
- Mitwirkend könnte sein: Das Suchfeld wird schon per `setTimeout(…, 0)` fokussiert (`EntrySheets.tsx`), während das Sheet noch 300 ms von unten hereingleitet. Rechnet iOS mit dieser Zwischenlage, verschiebt es zu weit. Die Stelle wurde **nicht** geändert: Es ist unbelegt, und ein späterer Fokus könnte auf iOS die Tastatur gar nicht mehr öffnen.
- Nach dem Verschieben des Containers behält iOS `offsetTop` bei oder setzt es zurück; beides führt über neue Ereignisse zur richtigen Lage.
- Der Layout-Viewport (`documentElement.clientHeight`) bleibt auf iOS bei offener Tastatur gleich hoch. Schrumpft er mit, wird die Tastatur nicht erkannt; dann passt `fixed inset-0` aber vermutlich selbst.

## `interactive-widget` im viewport-meta
Nicht geändert. Laut WebKit-Bug 259770 wurde der Wert vor der iOS-27.3-Beta ignoriert und `resizes-content` verhielt sich dort nicht wie erwartet. Eine Wirkung auf Daniels iPhone ist damit nicht belegt. **Empfehlung:** erst wieder prüfen, wenn eine veröffentlichte iOS-Version die Unterstützung nennt.

## Messprotokoll (Headless Edge, 390×844, Produktivbuild + `vite preview`, Safe Area 47/34)
Nachbildung: Der Layout-Viewport bleibt 844 px hoch, nur `visualViewport.height` (844 − 336 = 508) und `offsetTop` (0 bzw. 336) werden überschrieben. „vorher“ = ohne `resize`-Ereignis, also reines CSS; „nachher“ = mit Ereignis. Graue Flächen in den Bildern sind eingezeichnet. Werte in px (Oberkanten), hell und dunkel gleich.

| Liste | Lage | Stand | Panel | Suchfeld | erster Treffer | sichtbar? |
|---|---|---|---|---|---|---|
| Zuletzt (10) | unverschoben | vorher | 68 | 191 | 273 | ja, 3 Treffer ganz |
| Zuletzt (10) | unverschoben | nachher | 8 | 131 | 213 | ja, 4 Treffer ganz |
| Zuletzt (10) | um 336 verschoben | vorher | 68 | 191 | 273 | **nein** |
| Zuletzt (10) | um 336 verschoben | nachher | 344 | 467 | 549 | ja, 4 Treffer ganz |
| Suche mit 2 Treffern | unverschoben | vorher | 363 | 486 | 568 | **nein** (hinter der Tastatur) |
| Suche mit 2 Treffern | unverschoben | nachher | 61 | 184 | 266 | ja, beide |
| Suche mit 2 Treffern | um 336 verschoben | vorher | 363 | 486 | 568 | ja (Verschiebung hebt die Verdeckung auf) |
| Suche mit 2 Treffern | um 336 verschoben | nachher | 397 | 520 | 602 | ja, beide |

Nach dem Schließen der Tastatur sind in allen Fällen die Werte wie ohne Tastatur und der Container hat kein `style` mehr. Kein horizontales Scrollen (390), der abgedunkelte Hintergrund deckt immer 0–844. Konsole: keine Fehler, keine Warnungen, kein `securitypolicyviolation`-Ereignis.

## Nur auf Daniels iPhone prüfbar
- Echte iOS-Tastatur, installierte App, das **erste** Öffnen nach dem Start und jedes weitere.
- Ob iOS `offsetTop` und `height` richtig und rechtzeitig meldet (WebKit-Bugs oben).
- Ob beim Öffnen ein kurzes Springen sichtbar ist, bevor das Sheet nachrückt.
- Ob nach dem Schließen der Tastatur etwas versetzt bleibt (Apple-Forum 800125).

## Nachtrag P1b: Öffnet iOS die Tastatur bei programmatischem Fokus?

Anlass war die Überlegung, den Fokus des Suchfelds erst nach der Einblendung zu setzen. **Ergebnis: nicht gebaut** (Entscheidung des Orchestrators); `EntrySheets.tsx` und `Sheet.tsx` sind unverändert.

### Quellen (gelesen am 2026-11-27 über einen Web-Fetch-Agenten)

| Quelle | Datum / Stand | Was dort steht | Einordnung |
|---|---|---|---|
| https://github.com/xcatliu/ios-timeout-focus | kein Datum, keine iOS-Version | `focus()` direkt im Tipp öffnet die Tastatur, `focus()` in `setTimeout` nicht | Ein einzelner Entwickler, keine Apple-Aussage |
| https://developer.apple.com/forums/thread/745666 | Januar 2024, ohne Antwort | iPhone: nach `setTimeout` (1 s) hat das Feld den Fokus, die Tastatur erscheint nicht | Entwicklerbericht; Safari oder installierte App nicht genannt |
| https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/autofocus | geändert 2026-04-17 | Fokus kann auf „manchen Touch-Geräten“ die Tastatur einblenden | MDN, iOS nicht genannt |

Nicht lesbar (zweimal HTTP 502/503): WebKit-Bugs 195884 und 243416, der WebKit-Blog zur „user activation“ und der WebKit-Quelltext. Ein weiterer Blogbeitrag ließ sich auch nicht laden.

**Nicht beantwortet:** ob es nach einem Tipp ein Zeitfenster gibt, in dem ein verzögerter Fokus die Tastatur noch öffnet; was beim Tippen auf ein schon fokussiertes Feld passiert; wie sich die installierte App verhält.

### Einordnung
**Vermutlich** öffnet der heutige Autofokus (`setTimeout(…, 0)`) auf dem iPhone keine Tastatur. Die Belege dafür sind schwach (zwei Entwicklerberichte).

Trifft das zu, dann:
- Die Tastatur öffnet erst, wenn Daniel selbst tippt, in der Regel lange nach den 300 ms der Einblendung. Die Vermutung aus dem Hauptteil, der Fokus während der Einblendung wirke mit, verliert damit an Gewicht.
- Ein Fokus erst nach `animationend` würde die Tastatur ebenso wenig öffnen und vermutlich nichts ändern.
- Die Anpassung des Sheets an den sichtbaren Bereich (oben) hängt nicht davon ab, wodurch die Tastatur geöffnet wurde.

### Gegenhypothese zum „nur beim ersten Mal“ (nicht belegt)
Der programmatische Fokus öffnet keine Tastatur. Daniels **erster** Tipp trifft deshalb ein Feld, das schon fokussiert ist, und iOS verschiebt in diesem Fall anders. Nach dem Schließen der Tastatur ist das Feld nicht mehr fokussiert, der nächste Tipp fokussiert es neu, und dann geht es. Auch dieser letzte Schritt ist eine Annahme. Keine gelesene Quelle stützt oder widerlegt die Hypothese.

### Kandidat für später (nicht gebaut)
Nur falls Daniel den Fehler am iPhone weiterhin sieht: den Autofokus auf Touch-Geräten weglassen. Dann fokussiert erst der Tipp das Feld, beim ersten Mal genauso wie später.

### Prüfen am iPhone
Erscheint beim Öffnen von „Essen hinzufügen“ ohne weiteres Tippen die Tastatur? Steht ein Cursor im Suchfeld? Das entscheidet, ob die Gegenhypothese überhaupt möglich ist.
