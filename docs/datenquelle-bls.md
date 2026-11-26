# Datenquelle: Bundeslebensmittelschlüssel (BLS) 4.0

Stand dieser Datei: 2026-11-22 (Aufgaben I1, I1b). Alle Angaben zu Quelle und Lizenz stammen von den am 2026-11-22 gelesenen Seiten blsdb.de/download, blsdb.de/bls, blsdb.de/faq und dem deutschen Lizenztext creativecommons.org/licenses/by/4.0/legalcode.de; Wörtliches steht in Anführungszeichen.

## 1. Quelle

| | |
|---|---|
| Herausgeber | Max Rubner-Institut (MRI), Standort Karlsruhe |
| Datenbank | Bundeslebensmittelschlüssel (BLS), Version 4.0, Deutsche Nährstoffdatenbank |
| Stand | Dezember 2025 (blsdb.de/bls, „Was ist neu im BLS 4.0?“: „Stand: Dezember 2025“) |
| DOI | 10.25826/Data20251217-134202-0 (https://doi.org/10.25826/Data20251217-134202-0) |
| Bezug | https://blsdb.de/download, Datei `BLS_4_0_2025_DE.zip`, enthält u. a. `BLS_4_0_Daten_2025_DE.xlsx` |
| Umfang | 7.140 Lebensmittel und Gerichte; Nährstoffangaben „beziehen sich alle auf 100 g essbaren Anteil“ (FAQ 15) |
| Lizenz | CC BY 4.0 (Creative Commons Namensnennung 4.0 International), https://creativecommons.org/licenses/by/4.0/deed.de, Volltext https://creativecommons.org/licenses/by/4.0/legalcode.de |

Zitat (wörtlich von blsdb.de/download):

> Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0 — Deutsche Nährstoffdatenbank. Karlsruhe. DOI: 10.25826/Data20251217-134202-0

Nutzungshinweise der Quelle: „Die Nutzung ist unter der Lizenz CC BY 4.0 (Creative Commons Namensnennung 4.0 International) gestattet.“ und „Bei Verwendung ist das Max Rubner-Institut als Herausgeber zu nennen.“ FAQ 17 nennt als freie Nutzung ausdrücklich „App- und Softwareentwicklung“, kostenfrei und ohne Lizenzbarrieren.

### Beleg der heruntergeladenen Dateien

| Datei | Größe | SHA-256 |
|---|---|---|
| `BLS_4_0_2025_DE.zip` (Download 2026-11-22 von blsdb.de/download) | 14.263.306 Byte | `12b7a6ba62807ec9b301eb276f897dc85f99b2292311618dec3749a12d984c91` |
| darin `BLS_4_0_Daten_2025_DE.xlsx` (Hauptdatei, Eingabe des Skripts) | 14.093.078 Byte | `524bbefe25b691f5cb3de7a9f3e27fa2967aebfeabf217d99414ba7806e78c60` |

Das ZIP enthält außerdem `BLS_4_0_Components_DE_EN.xlsx` (nicht verwendet) und `BLS_4_0_Dokumentation_DE.pdf` (gelesen für die Kürzel-Prüfung, Abschnitt 3). Die Dateien liegen außerhalb des Repos und werden nicht eingecheckt.

## 2. Pflichten aus CC BY 4.0 und ihre Umsetzung

Aus Abschnitt 3.1 des Lizenztextes (sinngemäß, Wortlaut im Volltext):

| Pflicht (Lizenz) | Umsetzung |
|---|---|
| 3.1.1.a Urheber/Herausgeber nennen, Copyright-Vermerk, Hinweis auf die Lizenz, Hinweis auf den Haftungsausschluss, soweit vernünftigerweise praktikabel ein Link zum Material beibehalten, soweit vom Lizenzgeber dem Material beigefügt | Herausgeber, Version, DOI, Lizenz, der Copyright-Vermerk „© 2005–2026 Max Rubner-Institut (MRI), Standort Karlsruhe“ (nach der Copyright-Zeile der Seite: „Copyright © 2005-2026 MRI, Standort Karlsruhe.“) und ein Link auf das Material (https://blsdb.de) stehen in dieser Datei und in den Einstellungen der App (umgesetzt in `src/features/einstellungen/DatenquellenAbschnitt.tsx`, getestet in `DatenquellenAbschnitt.test.tsx`). XLSX geprüft (Aufgabe I3-Nacharbeit, entpackte `BLS_4_0_Daten_2025_DE.xlsx`): genau ein Blatt (`BLS_4_0_Daten_2025_DE`), kein weiteres Blatt mit Hinweisen; die Dokumenteigenschaften (`docProps/core.xml`) nennen als Ersteller die BLS-Adresse des MRI Karlsruhe, Erstellt/Geändert 2025-12-11, und enthalten keinen Copyright-, Lizenz- oder Urhebervermerk. Ein weiterer Vermerk, der nachzutragen wäre, ist in der XLSX also nicht vorhanden. |
| 3.1.1.b Angeben, dass das Material verändert wurde | Änderungsvermerk siehe unten, in dieser Datei und in den Einstellungen. |
| 3.1.1.c Angeben, dass das Material unter der Lizenz steht, mit Link | „CC BY 4.0“ mit Link https://creativecommons.org/licenses/by/4.0/deed.de (umgesetzt in `DatenquellenAbschnitt.tsx`, Link mit Test). |
| 3.1.3 auf Verlangen des Lizenzgebers erforderliche Angaben entfernen | nicht relevant, Hinweis im Beleg. |
| Kein Anschein einer Billigung | Die App behauptet keine Zusammenarbeit mit oder Billigung durch das Max Rubner-Institut. Die Seiten nennen dazu keine eigene Regel; die Formulierung in der App beachtet das („Keine Billigung durch das Max Rubner-Institut“, umgesetzt in `DatenquellenAbschnitt.tsx`). |
| Haftungsausschluss | Abschnitt 5 des Lizenztextes schließt Gewährleistung und Haftung des Lizenzgebers „soweit wie möglich“ aus („so wie es ist und verfügbar ist“). Die App weist zusätzlich aus, dass Werte Durchschnittswerte sind und keine Ernährungsberatung ersetzen. Die Seiten blsdb.de enthalten außerdem nur den Hinweis, der Betreiber übernehme keine Haftung für Inhalte verlinkter externer Seiten. |

Änderungsvermerk (für Dokumentation und App):

> Veränderte Fassung: Auswahl der Spalten Name, Energie (kcal), Protein, Fett und Kohlenhydrate; Umformatierung in ein kompaktes JSON-Format; Auslassung von 50 Einträgen mit nicht numerischen Werten (siehe unten). Die Zahlenwerte wurden nicht gerundet oder umgerechnet.

Ergebnis der Prüfung auf Hindernisse: Nach den gelesenen Seiten steht nichts der Einbettung in die App entgegen (CC BY 4.0 erlaubt Weitergabe und Bearbeitung mit Namensnennung und Änderungsvermerk; FAQ 17 nennt App-Entwicklung ausdrücklich). Sichtbare Namensnennung, Copyright-Vermerk, Link zum Material, Lizenzlink und Änderungsvermerk in der App (Einstellungen, Abschnitt „Datenquellen“) sind umgesetzt in `src/features/einstellungen/DatenquellenAbschnitt.tsx`. Der Export einer Sicherung enthält vom Nutzer übernommene BLS-Werte als normale Lebensmittel ohne Herkunftsfeld; die Herkunftsangabe steht nur in den Einstellungen.

## 3. Konvertierung

Skript: `scripts/build-bls.mjs` (Node, keine npm-Bibliothek: die XLSX wird als ZIP mit XML über `node:zlib` gelesen; keine Änderung an `package.json`).

```
node scripts/build-bls.mjs <pfad>/BLS_4_0_Daten_2025_DE.xlsx            # erzeugt die JSON-Dateien
node scripts/build-bls.mjs <pfad>/BLS_4_0_Daten_2025_DE.xlsx --verify   # prüft gegen die Quelle
```

Ausgabe (Ordner `src/data/bls/`):

| Datei | Inhalt |
|---|---|
| `bls-lebensmittel.json` | Array von `{i, n, k, p, c, f}`: `i` BLS-Code, `n` deutscher Name unverändert, `k` kcal, `p` Protein, `c` Kohlenhydrate, `f` Fett, je 100 g essbarer Anteil. Reihenfolge wie in der Quelle, alle Felder gesetzt. |
| `bls-ausgelassen.json` | die ausgelassenen Einträge mit Zeile, Code, Name, Grund |
| `stichprobe.json` | von Hand aus dem Roh-XML abgelesene Vergleichswerte (Abschnitt 5) |

Spalten der Quelle (Kopfzeile, genau eine Treffer-Spalte je Eintrag, sonst bricht das Skript ab; Spalte = Excel-Spalte):

| JSON | Spalte | Kopfzeile / EuroFIR-Code |
|---|---|---|
| `i` | A | `BLS Code` |
| `n` | B | `Lebensmittelbezeichnung` (deutscher Name; C = englischer Name, nicht verwendet) |
| `k` | G | `ENERCC Energie (Kilokalorien) [kcal/100g]` (NICHT D = ENERCJ, kJ) |
| `p` | M | `PROT625 Protein (Nx6,25) [g/100g]` |
| `f` | P | `FAT Fett [g/100g]` |
| `c` | S | `CHO Kohlenhydrate, verfügbar [g/100g]` |

Zahlen: unverändert aus der Quelle (JS-Zahl der Quell-Dezimaldarstellung, keine Rundung, kein Umrechnen). Einige Quellwerte haben bis zu 6 Nachkommastellen (z. B. Protein 0.71331, Kohlenhydrate 0.163578); sie bleiben so.

### Regel für fehlende und nicht numerische Werte

Die Quelle sagt: „Datenlücken werden klar als fehlende Werte ausgewiesen und nicht mit Null gleichgesetzt“ und ein fehlender Wert „sollte nicht als Null interpretiert werden“ (FAQ 11). Entsprechend:

- Ein Eintrag wird nur übernommen, wenn kcal, Protein, Fett und Kohlenhydrate in der Quelle als Zahl stehen. Ein in der Quelle ausdrücklich als Zahl 0 geführter Wert wird als 0 übernommen (z. B. Trinkwasser 0/0/0/0; 26 Einträge haben 0 kcal).
- Ist eines der vier Felder leer oder Text (`TR`, `<LOD`, `<LOQ`, `<LOD or <LOQ`, `-`), wird der ganze Eintrag ausgelassen. Es wird nichts mit 0 gefüllt und nichts geschätzt.
- Klammerwerte und Schätzwerte kommen in den gelesenen Seiten nicht vor; in den vier verwendeten Spalten gibt es keine solchen Zellen (alle Zellen sind Zahl oder eine der oben genannten Textmarken, geprüft über alle 7.140 Zeilen).
- Bedeutung der Marken: siehe Abschnitt „Prüfung der Kürzel in der Dokumentation“ unten (Dokumentation PDF gelesen, Aufgabe I1b).

### Auslassungen: 50 von 7.140 Quellzeilen

Es gibt keine Auslassung wegen leerer Zellen oder wegen kcal oder Kohlenhydraten; alle 50 betreffen Protein oder Fett.

| Grund | Anzahl |
|---|---|
| Fett nicht numerisch ("<LOD") | 10 |
| Fett nicht numerisch ("<LOD or <LOQ") | 7 |
| Protein nicht numerisch ("TR") | 22 |
| Fett nicht numerisch ("TR") | 6 |
| Protein nicht numerisch ("TR"); Fett nicht numerisch ("TR") | 1 |
| Fett nicht numerisch ("-") | 3 |
| Fett nicht numerisch ("<LOQ") | 1 |

Alle 50 (Zeile in der XLSX, 1 = Kopfzeile):

| Zeile | Code | Name | Grund |
|---|---|---|---|
| 239 | F110400 | Apfel getrocknet | f nicht numerisch ("<LOD") |
| 242 | F203902 | Pfirsich gezuckert, Konserve, abgetropft | f nicht numerisch ("<LOD") |
| 244 | F220400 | Pflaume getrocknet | f nicht numerisch ("<LOD") |
| 248 | F501902 | Ananas gezuckert, Konserve, abgetropft | f nicht numerisch ("<LOD") |
| 268 | F603600 | Orangensaft | f nicht numerisch ("<LOD or <LOQ") |
| 301 | G890702 | Salzgurke/Salzdillgurke, milchsauer fermentiert, abgetropft | f nicht numerisch ("<LOD") |
| 365 | N019000 | Eistee mit Zitronen-/Pfirsichgeschmack, gesüßt | f nicht numerisch ("<LOD") |
| 368 | N420100 | Kaffee (Getränk) aus Instantpulver | f nicht numerisch ("<LOD") |
| 372 | N630000 | Schwarztee (Getränk) | p nicht numerisch ("TR") |
| 374 | P150000 | Weizenbier kristallklar | f nicht numerisch ("TR") |
| 375 | P151100 | Hefeweizen/Weizenbier, naturtrüb | f nicht numerisch ("TR") |
| 376 | P162000 | Export hell | f nicht numerisch ("TR") |
| 377 | P163000 | Pilsner Bier | f nicht numerisch ("<LOD or <LOQ") |
| 378 | P167000 | Schwarzbier | f nicht numerisch ("TR") |
| 379 | P210000 | Weißwein trocken | f nicht numerisch ("<LOD or <LOQ") |
| 380 | P220000 | Weißwein halbtrocken | f nicht numerisch ("TR") |
| 381 | P253000 | Rotwein halbtrocken | p nicht numerisch ("TR"); f nicht numerisch ("TR") |
| 382 | P2A3000 | Rotwein trocken | f nicht numerisch ("TR") |
| 383 | P2A6000 | Qualitätsschaumwein, Sekt, trocken | f nicht numerisch ("<LOD") |
| 400 | R172000 | Glutamat/Mononatriumglutamat/Natriumglutamat | f nicht numerisch ("-") |
| 403 | R411000 | Kutterhilfsmittel (E 450) | f nicht numerisch ("-") |
| 406 | R421300 | Pottasche (99 % Kaliumcarbonat, E 501) | f nicht numerisch ("-") |
| 410 | R466000 | Apfelpektin getrocknet | f nicht numerisch ("<LOQ") |
| 428 | S163000 | Xylit Pulver (E 967) | p nicht numerisch ("TR") |
| 429 | S164000 | Mannit Pulver (E 421) | p nicht numerisch ("TR") |
| 430 | S170000 | Tafelsüße Tabletten (Süßstoffe: Cyclamat, Saccharin) | p nicht numerisch ("TR") |
| 431 | S171000 | Tafelsüße Flüssigsüße (Süßstoffe: Cyclamat, Saccharin) | p nicht numerisch ("TR") |
| 612 | F110600 | Apfelsaft | f nicht numerisch ("<LOD or <LOQ") |
| 646 | G520802 | Gurke gesäuert (Gewürzgurke) abgetropft | f nicht numerisch ("<LOD") |
| 779 | N314000 | Limonade chininhaltig | p nicht numerisch ("TR") |
| 780 | N310400 | Zitronenlimonade | p nicht numerisch ("TR") |
| 781 | N315000 | Ginger Ale | p nicht numerisch ("TR") |
| 793 | N720100 | Kräutertee (Getränk) | p nicht numerisch ("TR") |
| 794 | N601000 | Roibusch-/Rooibos-/Rotbusch-Tee (Getränk) | p nicht numerisch ("TR") |
| 833 | Q550000 | Kokosöl | p nicht numerisch ("TR") |
| 843 | Q860000 | Schweinefett/Schweineschmalz | p nicht numerisch ("TR") |
| 844 | Q830000 | Hühnerfett | p nicht numerisch ("TR") |
| 1029 | F225100 | Reineclaude roh | f nicht numerisch ("<LOD or <LOQ") |
| 1113 | N310300 | Orangenlimonade | p nicht numerisch ("TR") |
| 1120 | N710000 | Früchtetee (Getränk) | p nicht numerisch ("TR") |
| 1139 | Q940000 | Bratöl/Frittieröl, pflanzlich | p nicht numerisch ("TR") |
| 1141 | Q150100 | Palmfett gehärtet | p nicht numerisch ("TR") |
| 1142 | Q530000 | Kakaobutter | p nicht numerisch ("TR") |
| 1143 | Q520000 | Sheabutter | p nicht numerisch ("TR") |
| 1144 | Q550200 | Kokosfett gehärtet | p nicht numerisch ("TR") |
| 1145 | Q550100 | Kokosöl desodoriert | p nicht numerisch ("TR") |
| 1149 | R125000 | Balsamicoessig | f nicht numerisch ("<LOD") |
| 1151 | R381200 | Zitronat/Sukkade | f nicht numerisch ("<LOD or <LOQ") |
| 1273 | Q570000 | Palmkernfett/Palmkernöl | p nicht numerisch ("TR") |
| 4657 | F323700 | Johannisbeernektar schwarz | f nicht numerisch ("<LOD or <LOQ") |

Auffällig: darunter sind alltägliche Lebensmittel (Apfel getrocknet, Orangensaft, Pflaume getrocknet). Entscheidung nach Lesen der Dokumentation (I1b): Sie bleiben ausgelassen, weil die Dokumentation die Übernahme als 0 nicht stützt (siehe nächster Abschnitt).

### Prüfung der Kürzel in der Dokumentation (I1b, 2026-11-22)

Gelesen: `BLS_4_0_Dokumentation_DE.pdf` („BLS 4.0 Dokumentation“, Stand Dezember 2025, 24 Seiten, SHA-256 `6d83913f9b705399f86795a9c3afcb2d0454d1129bfb24ce53da911c5a6a24b6`, aus `BLS_4_0_2025_DE.zip`), Abschnitte 4.2.12, 4.3, 4.4 auf Seite 17 und das Abkürzungsverzeichnis auf Seite 23. Auftrag des Orchestrators: `TR`, `<LOD`, `<LOQ` bei Protein/Fett nur dann als 0 führen, wenn die Dokumentation das stützt; sonst bleiben alle Einträge ausgelassen.

| Kürzel | Fundstelle | Wörtliche Aussage der Dokumentation | Folgerung |
|---|---|---|---|
| `TR` | 4.2.12 „Spuren“, S. 17 | „Der Nährstoff ist in diesem Lebensmittel nur in Spuren vorhanden; ein gemessener Wert liegt nicht vor, da solch geringe Konzentrationen methodisch schwer zu erfassen sind.“ | vorhanden, Menge unbekannt |
| `TR` | 4.4 „Interpretation von Datenwerten“, Tabelle, S. 17 | „Spuren: Der Nährstoff wurde nachgewiesen, eine exakte Menge ist jedoch nicht bekannt“ | nachgewiesen, also nicht 0 |
| `TR` | 4.4, „Wichtige Hinweise“, S. 17 | „Spuren sind Schätzungen: Bei Spurenangaben ist der Gehalt niedrig, der tatsächliche Wert jedoch unbekannt, aber größer als Null. Für Berechnungen können diese Werte je nach Anwendungsfall als konservative Schätzung einbezogen werden.“ | Wert „größer als Null“; Behandlung als 0 ist **widerlegt** |
| `<LOQ` / `<LOD` / `<LOD or <LOQ` | 4.4, Tabelle, S. 17 | „<LOQ oder <LOD (verschiedene): Wert unterhalb der Bestimmungs- bzw. Nachweisgrenze“ | Bedeutung bestätigt; eine Regel „als 0 führen“ steht **nicht** da |
| `<LOD`, `<LOQ` | Abkürzungsverzeichnis, S. 23 | „LOD Limit of Detection – Nachweisgrenze einer Analysemethode“, „LOQ Limit of Quantification – Bestimmungsgrenze einer Analysemethode“ | Definition der Abkürzungen |
| `-` | 4.3 „Fehlender Wert“ und 4.4, S. 17 | „Ein fehlender Wert ist nicht gleichbedeutend mit Null und sollte nicht als Null interpretiert werden.“ ; Abkürzungsverzeichnis S. 23: „- (Fehlender Wert): keine Daten für diesen Datenpunkt verfügbar“ | bleibt ausgelassen |

Ergebnis: Die Dokumentation erklärt die Kürzel, bestätigt aber **nicht**, dass sie als 0 geführt werden dürfen. Bei `TR` sagt sie ausdrücklich das Gegenteil („größer als Null“). Für `<LOD`/`<LOQ` nennt sie nur „Wert unterhalb der Bestimmungs- bzw. Nachweisgrenze“, ohne eine Null-Regel und ohne den Wert zu beziffern. Entsprechend der Vorgabe bleiben alle 50 Einträge ausgelassen; `scripts/build-bls.mjs` und die JSON-Dateien sind unverändert. Wer die Einträge aufnehmen will, trifft eine eigene fachliche Entscheidung (z. B. Näherung 0 für `<LOD`/`<LOQ`), die nicht von der Dokumentation getragen wird und im Änderungsvermerk der App sichtbar sein müsste.

## 4. Messung

| | |
|---|---|
| Einträge | 7.090 (7.140 Quellzeilen minus 50 ausgelassen) |
| `bls-lebensmittel.json` roh | 655.562 Byte |
| gzip -9 (Node zlib) | 170.191 Byte (ca. 166 KB) |
| brotli (Node, Standardstufe) | 122.326 Byte |
| Schwelle K20 | <= 600 KB gzip: eingehalten (28 %) |

### Messung im App-Build (Aufgabe I3, `npm run build`, Vite 8)

| | |
|---|---|
| eigener Chunk `dist/assets/bls-lebensmittel-<hash>.js` | 655.607 Byte roh, 177,76 kB gzip (Vite-Bericht); Schwelle <= 600 KB gzip eingehalten |
| Precache (vite-plugin-pwa) | 22 Einträge, 1516,74 KiB; vor dem Import der JSON 21 Einträge, 869,38 KiB: Zuwachs ca. 647 KiB = der Chunk |
| `dist/sw.js` | enthält den Chunk-Namen (1 Treffer), er wird also vorab zwischengespeichert |
| Haupt-Chunk `index-<hash>.js` | 392.739 Byte nachher, 392.730 Byte vorher (+9 Byte): der Katalog steckt nicht im Haupt-Chunk; "Apfel roh" kommt nur im Katalog-Chunk vor |
| Offline | Preview-Build in Edge (headless): Service Worker aktiv, Reload, dann Netzwerk aus (`navigator.onLine === false`), Sheet „Essen hinzufügen“ öffnen, „apfel“ suchen: 50 Treffer, erster „Apfel roh“ (58 kcal), keine Fehlermeldung. Die Liste kommt aus dem Precache. |
| Start ohne Suche | lädt die Liste nicht (Test mit Importer-Spy in `EssenKatalog.test.tsx`) |

Automatische Absicherung: `src/features/essen/catalog/statisch.test.ts` prüft, dass die JSON außer in `catalog/source.ts` (dynamisches `import()`) nirgends in `src/` referenziert wird (sonst würde sie in den Haupt-Chunk wandern), und dass in `src/features/essen/**` und `src/data/**` kein `fetch`/`XMLHttpRequest`/`WebSocket`/`EventSource`/`sendBeacon` vorkommt (K4).

Lesbarkeit der Namen (10 Stichproben, gleichmäßig über die Liste verteilt, ohne Auswahl nach Aussehen):

1. Frischkäse aus Ziegenmilch, Natur, mind. 45 % Fett i. Tr.
2. Schichtkäse mind. 40 % Fett i. Tr.
3. Thunfisch in Tomatensauce, Konserve
4. Reh Rücken, mariniert, roh
5. Kochbanane getrocknet
6. Schwein Filetmedaillon, tiefgefroren, gebraten ohne Fett (Ofen)
7. Erdbeersahnetorte (Wasserbiskuit)
8. Delikatesswürstchen
9. Fruchtsirup
10. Kalbfleischkäse mit Schweinefleisch, gebraten ohne Fett (Pfanne)

Die Namen sind gut lesbar, beginnen alle mit Großbuchstaben (0 Einträge mit Kleinbuchstaben am Anfang) und enthalten keine Codes. Muster, die die Suche und die Anzeige beeinflussen:

- Zubereitung steht im Namen, meist nach Komma: „Apfel roh“, „Apfel geschält, getrocknet“, „…, gebraten ohne Fett (Pfanne)“. Es gibt kein einheitliches „, roh“-Suffix (nur teilweise mit Komma).
- Klammern in 1.780 Namen (Zusätze wie „(Pfanne)“, „(E 300)“, Zutatenlisten bei Gerichten, z. B. „Pizza Hawaii (mit Tomatensauce, Mozzarella, Ananas, Schinken)“).
- Schrägstrich für Synonyme in 960 Namen („Weiße Rübe/Wasserrübe/Herbstrübe, roh“): ein Suchwort sollte auch nach „/“ am Wortanfang treffen (Wortgrenzen am „/“ zulassen).
- Prozentangaben und Abkürzungen: 376 Namen mit „%“, 157 mit „i. Tr.“ (in der Trockenmasse), z. B. „Mascarpone mind. 80 % Fett i. Tr.“.
- Sehr lange Namen: bis 132 Zeichen, 29 über 90 Zeichen (Gerichte); in der Liste Umbruch nötig.
- Zwei Namen enden mit einem Leerzeichen („Rotkohl mit Apfel gedünstet “, „Waffeln (Rührmasse) glutenfrei “); sie stehen unverändert so in der JSON, Suche/Anzeige sollte trimmen.
- Der Begriff „Apfel“ trifft 121 Namen (u. a. „Apfelessig“, „Rotkohl mit Apfel“): Ranking nach Wortanfang und Namenslänge wie im Entwurf ist wichtig.
- Reine Wasser-/Salzeinträge (20 Einträge mit 0/0/0/0, z. B. Trinkwasser, Meersalz) sind echte Nullen der Quelle.
- 62 Einträge haben eine Energie, die um mehr als 30 % von 4·P + 4·KH + 9·F abweicht (u. a. wegen Alkohol, Ballaststoffen und Säuren); die Werte bleiben, wie die Quelle sie führt.

## 5. Stichprobenbeleg

Vergleich Quelle gegen JSON für 21 übernommene Einträge und 2 Auslassungen. Die Quellwerte in `stichprobe.json` wurden mit einem davon unabhängigen, naiven Auslesen des entpackten Roh-XML (`xl/worksheets/sheet1.xml`, `xl/sharedStrings.xml`) gewonnen, nicht mit `build-bls.mjs`. Verteilt über Anfang, Mitte und Ende; mit Umlauten (ü, ö, ä) und ß (z. B. „Weiße Rübe“), Gerichten (X/Y-Codes), Rohprodukten, Werten mit vielen Nachkommastellen, einem Eintrag mit 0 kcal (Trinkwasser) und 900 kcal (Mandelöl).

| Quellzeile | BLS-Code | Name | kcal | Protein | KH | Fett | JSON gleich |
|---|---|---|---|---|---|---|---|
| 2 | C131000 | Hafer ganzes Korn, roh | 343 | 11.375 | 53.7 | 7.09 | ja |
| 3 | C133000 | Hafer Flocken | 348 | 13.22 | 53.3 | 6.65 | ja |
| 4 | C141000 | Gerste ganzes Korn, roh | 332 | 11.244 | 62.6 | 2.1 | ja |
| 1040 | G430100 | Gemüsefenchel roh | 27 | 1.4 | 3.43 | 0.2 | ja |
| 2551 | U522800 | Schwein Stielkotelett, Kochpökelware | 135 | 18.01 | 0.438 | 6.84 | ja |
| 3551 | C241132 | Einkorn ganzes Korn, gekocht | 179 | 7.43 | 31.44 | 1.45 | ja |
| 5052 | X570763 | Zuckererbsen gekocht, in Butter geschwenkt | 77 | 3.5 | 4.1 | 4.7 | ja |
| 6552 | Y373223 | Schweinelebergeschnetzeltes mit Apfel, Zwiebeln und Grundsauce dunkel/braun | 109 | 9.37 | 6.6 | 4.8 | ja |
| 7140 | X9A5010 | Pizza Hawaii (mit Tomatensauce, Mozzarella, Ananas, Schinken) | 207 | 9.89 | 17 | 10.52 | ja |
| 7141 | X915233 | Pizza tonno (mit Tomatensauce, Mozzarella, Thunfisch, Sardellen, Oliven, Zwiebeln) | 228 | 11.16 | 15 | 13.3 | ja |
| 21 | G614100 | Weiße Rübe/Wasserrübe/Herbstrübe, roh | 40 | 0.99 | 6.58 | 0.22 | ja |
| 41 | T102600 | Bückling (Hering) heiß geräuchert | 224 | 21.2 | 0 | 15.5 | ja |
| 16 | G420100 | Stielmus/Rübstiel, roh | 18 | 1.5 | 0.81 | 0.3 | ja |
| 202 | B511000 | Weizenbrötchen | 280 | 10.09 | 53.97 | 1.81 | ja |
| 256 | F508100 | Maracuja/Passionsfrucht, roh | 57 | 0.71331 | 9.54 | 0.2 | ja |
| 1267 | Q400000 | Pflanzenmargarine Vollfett, angereichert mit Vitaminen | 718 | 0.11 | 0.163578 | 79.6 | ja |
| 6152 | Y859440 | Russische Creme (mit Alkohol) mit Schlagsahne | 205 | 3.9 | 19.99 | 11.1 | ja |
| 5252 | X536143 | Rosenkohl gedünstet, mit Kochschinken | 58 | 6.23 | 1.77 | 2.04 | ja |
| 1250 | M7A6800 | Mascarpone mind. 80 % Fett i. Tr. | 395 | 4.5 | 3.38 | 40.33 | ja |
| 366 | N110000 | Trinkwasser | 0 | 0 | 0 | 0 | ja |
| 386 | Q190000 | Mandelöl | 900 | 0 | 0 | 100 | ja |

Ausgelassen (Quelle gegen JSON): Zeile 239 `F110400` Apfel getrocknet, Fett `<LOD`: steht nicht im JSON; Zeile 268 `F603600` Orangensaft, Fett `<LOD or <LOQ`: steht nicht im JSON.

Automatische Prüfung: `node scripts/build-bls.mjs <xlsx> --verify` liest die Quelle neu ein und prüft: (a) Quellzeilen 7.140 = JSON 7.090 + ausgelassen 50; (b) jeder JSON-Eintrag stimmt in Reihenfolge, Code, Name und allen vier Werten mit der Quelle überein; (c) die Stichprobe aus `stichprobe.json`; (d) die zwei Auslassungen. Letzter Lauf: `verify: OK`. Ohne die XLSX prüft `src/data/bls/bls-lebensmittel.test.ts` (läuft in `npm test`) Schema, Plausibilität, Eindeutigkeit der Codes, Summe 7.090 + 50 = 7.140 und die Stichprobe.

## Suchsynonyme (keine Änderung der Quelldaten)

Stand 2026-11-25 (Kriterium K24). Die BLS-Liste verwendet bundesdeutsche Bezeichnungen. Damit österreichische Begriffe etwas finden, ergänzt die Suche ihre **Suchwörter** um die deutschen Entsprechungen. Namen, Werte und Dateien der Quelle bleiben unverändert; die Angaben zur CC-BY-4.0-Kennzeichnung und zum Änderungsvermerk (Abschnitt 2) sind davon nicht berührt. Die Liste steht in `src/features/essen/catalog/synonyme.ts`. Sie ist eine Auswahl der Entwickler, kein Bestandteil des BLS. `synonyme.test.ts` prüft jeden Begriff gegen die echte Liste.

Die Spalte „Namen in der BLS-Liste“ nennt Beispiele, die in `bls-lebensmittel.json` wirklich vorkommen.

| Österreichisch | gesucht wird auch | Namen in der BLS-Liste (Beispiele) |
|---|---|---|
| Topfen, Speisetopfen | Speisequark; nachrangig Quark | „Speisequark Magerstufe, Magerquark < 10 % Fett i. Tr.“ u. a. Fettstufen |
| Magertopfen | Magerquark, Speisequark Magerstufe | „Speisequark Magerstufe, Magerquark < 10 % Fett i. Tr.“ |
| Paradeiser, Paradeis | Tomate, Tomaten | „Tomate roh“ |
| Erdäpfel, Erdapfel | Kartoffel, Kartoffeln | „Kartoffel geschält, roh“ |
| Obers | Schlagsahne; nachrangig Sahne | „Schlagsahne mind. 30 % Fett“ |
| Schlagobers | Schlagsahne | „Schlagsahne mind. 36 % Fett“ |
| Kaffeeobers | Kaffeesahne | „Kaffeesahne mind. 10 % Fett“ |
| Sauerrahm | saure Sahne | „Sauerrahm/Saure Sahne, mind. 10 % Fett“ |
| Faschiert(es) | Hackfleisch | „Rind Hackfleisch, roh“, „Schwein/Rind, Hackfleisch gemischt, roh“ |
| Semmel | Brötchen, Weizenbrötchen | „Weizenbrötchen“ |
| Marille | Aprikose | „Aprikose roh“ |
| Karfiol | Blumenkohl | „Blumenkohl roh“ |
| Kren | Meerrettich | „Meerrettich roh“ |
| Fisole(n) | grüne Bohnen | „Grüne Bohnen gekocht“ |
| Schwammerl | Pilze, Mischpilze | „Mischpilze roh“ |
| Eierschwammerl | Pfifferling | „Pfifferling roh“ |
| Zwetschke | Zwetschge, Pflaume | „Zwetschge roh“, „Pflaume roh“ |
| Ribisel | Johannisbeere | „Johannisbeere rot, roh“ |
| Melanzani | Aubergine | „Aubergine roh“ |
| Vogerlsalat | Feldsalat | „Feldsalat/Rapunzel, roh“ |
| Häuptelsalat | Kopfsalat | „Kopfsalat roh“ |
| Kukuruz | Mais, Zuckermais | „Mais roh“, „Zuckermais roh“ |
| Germ | Backhefe; nachrangig Hefe | „Backhefe frisch (Frischbackhefe)“ |
| Kohlsprossen | Rosenkohl | „Rosenkohl roh“ |
| Kletzen | Birne getrocknet | „Birne getrocknet“ |
| Powidl | Pflaumenmus | „Pflaumenmus“ |
| Rote Rübe(n) | Rote Bete | „Rote Rübe/Rote Bete, roh“, „Rote-Bete-Salat (roh) …“ |
| Stelze | Schweinshaxe, Eisbein | „Schweinshaxe geschmort, mit Sauce“, „Eisbein gepökelt, gekocht“ |
| Beiried | Rind Roastbeef | „Rind Roastbeef (Rücken) roh“ |
| Lungenbraten | Rind Filet, Rinderfilet | „Rind Filet/Lende, roh“ |
| Rahm | Sauerrahm; danach Schlagsahne; nachrangig Sahne | „Sauerrahm/Schmand, mind. 20 % Fett“ (Platz 1), „Schlagsahne mind. 36 % Fett“ |
| Hendl | Hähnchen Brust/ganz, Brat-/Grillhähnchen; nachrangig Hähnchen | „Hähnchen Brust, ohne Haut, roh“, „Grillhähnchen“ |
| Palatschinke(n) | Pfannkuchen, Eierkuchen | „Pfannkuchen/Eierkuchen, ungesüßt, mit Milch 3,5 % Fett, gebraten“ |
| Schwarzbeere(n) | Heidelbeere | „Heidelbeere roh“ |
| Kipferl | Hörnchen; nachrangig Croissant | „Hörnchen (Blätterteig)“, „Vanillehörnchen/Vanillekipferl (Mürbeteig)“ |
| Weckerl | Brötchen, Weizenbrötchen | „Weizenbrötchen“ |
| Brösel | Paniermehl, Semmelbrösel | „Paniermehl/Semmelbrösel/Semmelmehl“ |
| Ringlotte | Reineclaude | „Reineclaude gedünstet“ (nur dieser; „Reineclaude roh“ gehört zu den 50 Auslassungen, Abschnitt 3) |
| Kohl (nur dieses Wort) | Wirsing | „Wirsing roh“; „Kohlrabi“, „Rotkohl“ usw. werden normal gesucht |

**Kein Treffer in BLS:** Jeder Begriff der Tabelle hat eine Entsprechung in der Liste. Für „Grammeln“ (auch „Grieben“) und für einzelne Gerichte gibt es nichts; dafür wird nichts erfunden:

| Eingabe | Befund | Verhalten der Suche |
|---|---|---|
| Grammeln | weder „Grammel“ noch „Grieben“ in BLS | keine Treffer |
| Topfenknödel | kein Quarkknödel in BLS | zeigt Quark-Grundprodukte und -gerichte |
| Marillenknödel | kein Aprikosenknödel in BLS | zeigt Aprikosen-Einträge |

### Regel Teilwörter

- Ein Wort gilt als österreichischer Begriff, wenn es der Form entspricht, auch mit Endung `n`, `en`, `s`, `e`, `es`, `er` („Marillen“, „Faschiertes“).
- Beginnt ein längeres Wort mit der Form und folgen mindestens 3 Zeichen, wird der erste Teil ersetzt („Topfen|strudel“ → „Quarkstrudel“). Ein Fugen-`n`/`en`/`s` kann dabei entfallen („Paradeiser|sauce“ → „Tomatensauce“). Das Wort selbst wird weiter mitgesucht („Germknödel“ bleibt „Germknödel“).
- Findet eine Zusammensetzung gar nichts, zählt ihr erster Teil.
- Steht der österreichische Begriff selbst nur zufällig in einem Namen („obers“ in „Oberschale“, „germ“ in „Magermilchpulver“), stehen diese Namen hinter den Treffern der Entsprechung.
- Groß-/Kleinschreibung und Umlautschreibweisen regelt `normalize()` („Erdäpfel“ = „Erdaepfel“ = „Erdapfel“).

### Regel unvollständige Treffer

Gilt für alle Suchen mit mehreren Wörtern:

1. Treffer mit **allen** Wörtern stehen immer zuerst.
2. Nur wenn es davon **weniger als 5** gibt, folgen Treffer mit einem Teil der Wörter (sonst ist die Suche gelungen und der Rest wäre Beiwerk).
3. Mindestens eines der passenden Wörter muss **3 Zeichen** haben; „tb“ oder einzelne Buchstaben allein erzeugen keine Trefferflut („tb“ steckt in 129 Namen). Beispiel: „tb topfen“ → Speisequark.
4. Eigene Lebensmittel mit nur teilweisem Treffer erscheinen nur, wenn weder bei ihnen noch in der Liste etwas alle Wörter enthält.
5. Ein eigenes Lebensmittel und der identische Katalogeintrag zählen für die Schwelle nur einmal.
6. `searchFoods` kennzeichnet unvollständige Treffer mit `partial: true` (die Oberfläche kann sie abtrennen).

### Sortierung der Treffer (K25)

Auch die Reihenfolge ändert nichts an den Daten.

- Zuerst zählt, wo das Suchwort im Namen steht (Namensanfang vor später, ganzes Wort vor Wortteil).
- **Nur Katalogtreffer:** Namen mit Merkmalen eines zusammengesetzten Gerichts rücken nach hinten: die Wörter „mit“, „aus“, „im“ oder Wortenden wie „-auflauf“, „-kuchen“, „-strudel“, „-suppe“, „-salat“ (Liste in `catalog/gerichte.ts`). Geprüft werden ganze Wörter mit Umlauten („küchenfertig“ ist kein Kuchen); „Sojasauce“ und Blattsalate wie „Feldsalat“ sind ausgenommen; Wurst gilt nicht als Gericht. Wer selbst nach dem Gericht sucht („kartoffelsalat“), bekommt für dieses Merkmal keinen Abzug. Eigene Lebensmittel werden nie abgewertet.
- **Nur Katalogtreffer:** Einträge, deren BLS-Schlüssel (Feld `i`) mit **X oder Y** beginnt, werden wie Gerichte nach hinten gestellt (2.050 von 7.090). Kein Abzug, wenn der Name mit genau dem gesuchten Wort beginnt („vanillequark“, „hühnerbrühe“).
  - **ANNAHME:** X und Y sind zubereitete Speisen. Das ist an den Namen abgelesen (z. B. „Quarkremoulade“, „Vanillequark“) und **nicht** belegt. `BLS_4_0_Dokumentation_DE.pdf` (Datei wie in Abschnitt „Prüfung der Kürzel“), Abschnitt 2.4 „BLS Code-Systematik“, Seite 6, sagt nur: „Der Code folgt weitestgehend der Struktur [Buchstabe][6 Ziffern], wobei der führende Buchstabe die Hauptlebensmittelgruppe kennzeichnet“. Als einziges Beispiel steht dort C = Getreide; eine Liste der Buchstaben fehlt im Text.
  - Folge für gegarte Grundprodukte: Die schlichten Einträge („Tomate gedünstet“, „Kartoffel geschält, gekocht“) haben andere Buchstaben und keinen Abzug. X/Y-Varianten wie „Tomaten gedünstet (mit Fett und Salz)“ oder „Kartoffeln geschält, roh gebraten“ stehen dahinter. Brühen („Hühnerbrühe“, „Gemüsebrühe“) sind selbst X/Y: Unter „brühe“ stehen deshalb andere Einträge wie „Rindfleischbrühe Konserve“ vor ihnen.
- **Nur Katalogtreffer, Grundwort einer Zusammensetzung:** Für manche Wörter hat die Liste nur Sorten („Speisequark“, „Schlagsahne“), kein Produkt, das schlicht so heißt. Dann steht eine Zusammensetzung, die auf das Suchwort **endet**, vor einer, die damit beginnt („Quarkbällchen“). Das gilt nur, wenn kein Grundprodukt mit dem Wort beginnt („Apfel roh“) und weniger als drei es als eigenes Wort führen („Rind Filet“, „Mais Mehl“); Suchwort mindestens 4, Vorderteil mindestens 4 Buchstaben.
- **Nur Katalogtreffer:** Ein Wort, das per Bindestrich ein folgendes bestimmt („Sahne-Eclairs“), zählt wie ein Wortanfang, nicht wie das ganze Wort. Das trifft auch Namen wie „Soja-Bolognese“ (unter „soja“ hinter Bohne, Öl und Mehl) und „Cola-Misch-Getränk“ (unter „cola“ hinter den Colagetränken). Eigene Lebensmittel („Müsli-Mix“) sind ausgenommen.
- Bei gleichem Rang stehen Grundprodukte mit „roh“ vorn, dann kürzere Namen.
- „Ei“/„Eier“ meint zusätzlich „Hühnerei“.
- Bei leerer Suche stehen zuletzt und häufig genutzte eigene Lebensmittel oben (jede Benutzung zählt, nach 14 Tagen nur noch halb; `catalog/usage.ts`).

Diese Regeln sind eine Näherung. Für sehr allgemeine Wörter steht nicht unbedingt das erwartete Produkt oben. Erste Treffer in der Liste, Stand 2026-11-26:

| Suche | erster Treffer |
|---|---|
| „rind“ | Rind Blut, roh |
| „hähnchen“ | Hähnchen Herz, roh |
| „käse“ | Leberkäse |
| „huhn“ | Suppenhuhn Innereien, roh |

### Messung Suchdauer

Messskript: `node src/features/essen/catalog/messen.mjs` (misst `searchFoods` über die echte Liste mit 7.090 Einträgen).

Gemessen am 2026-11-26 mit Node v26.13.0 ohne Browser, Windows 10, Intel Core i5-6500 3,20 GHz; je 50 Aufrufe nach einem Aufwärmlauf, während auf dem Rechner auch andere Arbeit lief (Ausreißer beim Höchstwert). Erster Aufruf inklusive einmaliger Vorbereitung der Namen: 180 ms.

| Suche | Median (ms) | Höchstwert (ms) |
|---|---|---|
| e | 10,8 | 16,3 |
| a | 12,4 | 26,4 |
| apfel | 4,3 | 11,4 |
| topfen | 15,2 | 59,1 |
| apfel gekocht | 9,7 | 12,5 |
| tb topfen | 19,6 | 37,8 |
| paradeisersauce | 34,7 | 63,0 |
| marillenknödel | 32,1 | 38,2 |
| rahm | 20,5 | 45,5 |
| apfel mit zimt und zucker | 20,4 | 27,8 |

Auf dem iPhone ist nicht gemessen.
