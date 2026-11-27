# Portionen (K29)

## Zweck

Statt „pro 100 g“ soll man „1 Stück“, „2 Scheiben“ oder „1 EL“ eintragen können. `portionsFor(name)` in
`src/features/essen/portions/` liefert zu einem Lebensmittelnamen die bekannten Portionen in Gramm, die typische zuerst.
`[]` heißt: keine Portion bekannt. Gramm steht nie in der Liste, die Oberfläche bietet es immer an.

## Grenzen

- Alle Gewichte sind **Durchschnittswerte („ca.“)**. Die Oberfläche soll sie auch so benennen.
- Nährwerte werden nicht verändert; eine Portion ist nur eine Umrechnung in Gramm.
- Ein großer Teil der Werte ist **nicht belegt**, sondern als `ANNAHME` gekennzeichnet (siehe Tabelle).
- Die USDA-Werte stammen aus US-Ware. Wo diese von hiesiger Ware deutlich abweichen dürfte (Erdäpfel, Brotscheibe,
  Zwetschke, Paprika, Melanzani, Kaffeetasse), steht eine ANNAHME. Auch das ist eine Einschätzung und nicht gemessen;
  eine österreichische Quelle für diese Stückgewichte wurde nicht gelesen.
- Bei Obst und Gemüse bezieht sich das Gewicht auf die USDA-Zeile (meist der essbare Teil).
- Alle `FDC`-Angaben wurden gegen `food_portion.csv` geprüft:
  `src/features/essen/portions/belege/fdc-stichprobe.md`.
- Von den 7090 Namen der eingebauten Liste bekommen 769 eine Portion. Alle anderen bleiben bei Gramm.
- Die Zuordnung ist bewusst vorsichtig: Im Zweifel gibt es keine Portion statt einer falschen.

## Zuordnung Name → Portionen

Verglichen wird mit `normalize()` aus der Suche (Groß/klein, Umlaute, „ae“ = „ä“).

1. Klammerzusätze und „angereichert mit …“ werden nicht beachtet.
2. Es zählt der Teil **bis zum ersten Trennkomma** („3,5 %“ trennt nicht). Bei „Karotte/Möhre“ zählt jede Schreibweise;
   ein Wortanfang wie „Karotten-“ in „Karotten-/Möhrenpüree“ zählt nicht.
3. Dieser Teil muss **mit einem bekannten Begriff beginnen** (davor nur Wörter wie „Bio“, „frische“, „kleiner“).
   Der Begriff muss ein ganzes Wort sein: „Apfelessig“ ist nicht „Apfel“.
4. Dahinter dürfen **nur Zustands-, Sorten- und Fettangaben** stehen („roh“, „gekocht“, „geschält“, „mind. 3,5 % Fett“).
   „Apfel Kompott“ oder „Toast Hawaii“ bekommen deshalb nichts.
5. Die **längste Schreibweise gewinnt** („Hühnerei Eigelb“ vor „Hühnerei“). Zusammengesetzte Begriffe mit eigener
   Portion sind eigene Einträge: „Apfelsaft“ (Glas), „Tomatenmark“ (EL), „Butterkeks“ (Stück).
6. „getrocknet“, „Pulver“, „Konzentrat“ irgendwo im Namen: keine Portion (außer der Begriff selbst enthält es).
7. „Konserve“: keine Portion, außer bei Waren, die man so kauft (Mais, Oliven, Thunfisch, Würstel, Kichererbsen,
   Kidneybohnen). „Thunfisch“ mit Zustandsangabe („roh“, „gegrillt“) ist keine Dose; beim Mais entfällt dann nur die
   Dose, der Esslöffel bleibt (ein Löffel passt in jedem Zustand). „reif“ ist nur zusammen mit „Konserve“ erlaubt:
   „Kichererbse reif“ allein ist die trockene Hülsenfrucht, für deren Gewicht keine der Portionen passt.
8. Gerichte: Wörter wie „mit“, „aus“, „in“ vor dem Komma oder ein Gericht-Merkmal aus `catalog/gerichte.ts` im Namen
   führen zu `[]`. Ein Merkmal zählt nur dann nicht, wenn es zum Begriff selbst gehört („Reiswaffel“; „mit“ nur als
   ganzes Wort, nicht als Teil eines Worts wie das „im“ in „Himbeeren“). Ausnahme: Joghurt, Trinkjoghurt, Skyr und
   Limonade („Joghurt mit Erdbeeren“ bleibt ein Becher). Eine allgemeine „Portion“ für Gerichte gibt es nicht, weil
   dafür keine Quelle vorliegt.
9. Roh und gegart: Reis, Nudeln, Couscous, Quinoa, Linsen, Schnitzel, Hühnerbrust, Faschiertes, Lachs und Forelle haben
   getrennte Portionen. „gekocht“, „gedämpft“, „gedünstet“, „gebraten“, „gebacken“, „gegrillt“, „geschmort“ und
   „pochiert“ zählen als gegart, „roh“ und ein bloßes „tiefgefroren“ als roh. Nennt der Name keinen Zustand, werden
   beide angeboten, gegart zuerst. Gekochte Haferflocken bekommen keine Portion.
10. Paniert: Wiener Schnitzel und Schnitzel mit „paniert“ im Namen bekommen „Portion paniert“.
11. Gepökelter Aufschnitt („Kochpökelware“) bekommt keine Fleischportion.
12. Österreichische und deutsche Bezeichnungen kommen aus den eigenen Schreibweisen je Begriff und zusätzlich aus
    `catalog/synonyme.ts` (Paradeiser/Tomate, Topfen/Quark, Kukuruz/Mais …). Ausgenommen ist „Hendl“, weil es auch das
    ganze Grillhendl meint.

| Name | Ergebnis |
|---|---|
| Hühnerei gekocht | Stück 52 g |
| Eierlikör | Stamperl 20 g (nicht „Ei“) |
| Eis | Kugel 50 g (nicht „Ei“) |
| Apfel roh | Stück 182 g |
| Apfelsaft | Glas 250 g |
| Apfelstrudel | keine |
| Tomatenmark | EL 16 g |
| Bananenchips frittiert, gesüßt | keine |
| Reis | Portion gekocht 158 g, Portion roh 60 g |

## Ei

Standard ist Größe **M**. Die Gewichtsklassen (S unter 53 g, M 53 bis unter 63 g, L 63 bis unter 73 g, jeweils mit
Schale) nennt das LGL Bayern. Die Gramm ohne Schale (44 / 52 / 60) sind daraus **geschätzt**: Klassenmitte abzüglich rund
12 % Schale. Der Schalenanteil selbst ist eine ANNAHME. Die USDA-Größen werden nicht übernommen, weil sie anders
abgegrenzt sind.

## Quellen

Alle abgerufen am 2026-11-27.

- **FDC** – U.S. Department of Agriculture, FoodData Central, SR Legacy (CSV, Stand April 2018), Tabellen `food.csv` und
  `food_portion.csv`: <https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip>.
  Die Zahl hinter „FDC“ ist die `fdc_id`, in Klammern steht die verwendete Portionszeile.
- **BMLUK** – Traditionelle Lebensmittel, Kaisersemmel (Mindestausbackgewicht 46 g):
  <https://www.bmluk.gv.at/themen/lebensmittel/trad-lebensmittel/backerzeugnisse/kaisersemmel.html>
- **LGL Bayern** – Eier, Gewichtsklassen: <https://www.lgl.bayern.de/lebensmittel/warengruppen/wc_05_eier/>

**Lizenz:** Laut USDA (<https://fdc.nal.usda.gov/api-guide.html>, Abschnitt „Licensing“) sind die Daten von FoodData
Central gemeinfrei und unter CC0 1.0 veröffentlicht; die USDA bittet darum, FoodData Central als Quelle zu nennen. Das
geschieht hier. Aus den übrigen Quellen stammen nur einzelne Gewichtsangaben, keine ganzen Tabellen.

## Alle Begriffe

Eine Zeile je Portion; die erste Zeile eines Begriffs ist die typische. Bei Begriffen mit „roh“/„gekocht“ steht die
rohe Portion zuerst in der Tabelle.

| Begriff | Portion | g | Quelle |
|---|---|---|---|
| Ei | Stück | 52 | ANNAHME: Größe M (53 bis unter 63 g mit Schale): Gewichtsklasse laut LGL Bayern, Klassenmitte abzüglich rund 12 % Schale |
| Ei | Stück (S) | 44 | ANNAHME: Größe S (unter 53 g mit Schale): Gewichtsklasse laut LGL Bayern, Klassenmitte abzüglich rund 12 % Schale |
| Ei | Stück (L) | 60 | ANNAHME: Größe L (63 bis unter 73 g mit Schale): Gewichtsklasse laut LGL Bayern, Klassenmitte abzüglich rund 12 % Schale |
| Eiklar | Stück | 33 | FDC 172183 (1 large) |
| Eigelb | Stück | 17 | FDC 172184 (1 large) |
| Semmel | Stück | 55 | ANNAHME: zwischen Codex-Mindestgewicht 46 g (BMLUK) und FDC 175031 mit 57 g |
| Brot | Scheibe | 50 | ANNAHME: Scheibe vom Brotlaib, größer als US-Sandwichscheiben |
| Brot | dünne Scheibe | 32 | FDC 172684 (1 slice, regular) |
| Vollkornbrot | Scheibe | 50 | ANNAHME: Scheibe vom Brotlaib, größer als US-Sandwichscheiben |
| Vollkornbrot | dünne Scheibe | 32 | FDC 172684 (1 slice, regular) |
| Schwarzbrot | Scheibe | 50 | ANNAHME: Scheibe vom Brotlaib, größer als US-Sandwichscheiben |
| Schwarzbrot | dünne Scheibe | 32 | FDC 172684 (1 slice, regular) |
| Weißbrot | Scheibe | 29 | FDC 174924 (1 slice) |
| Toast | Scheibe | 25 | FDC 174924 (1 slice, Zeile ohne Zusatz) |
| Knäckebrot | Scheibe | 11 | FDC 172744 (1 cracker) |
| Croissant | Stück | 57 | FDC 174987 (1 croissant, medium) |
| Kipferl | Stück | 50 | ANNAHME: übliches Kipferl |
| Salzstangerl | Stück | 60 | ANNAHME: übliches Salzstangerl |
| Laugenbrezel | Stück | 80 | ANNAHME: übliche Brezel |
| Bagel | Stück | 99 | FDC 174899 (1 bagel) |
| Tortilla | Stück | 48 | FDC 175037 (1 tortilla) |
| Reiswaffel | Stück | 9 | FDC 170250 (1 cake) |
| Apfel | Stück | 182 | FDC 171688 (1 medium) |
| Banane | Stück | 118 | FDC 173944 (1 medium) |
| Birne | Stück | 178 | FDC 169118 (1 medium) |
| Orange | Stück | 131 | FDC 169097 (1 fruit) |
| Mandarine | Stück | 88 | FDC 169105 (1 medium) |
| Kiwi | Stück | 69 | FDC 168153 (1 fruit) |
| Pfirsich | Stück | 150 | FDC 169928 (1 medium) |
| Nektarine | Stück | 142 | FDC 169914 (1 medium) |
| Marille | Stück | 35 | FDC 171697 (1 apricot) |
| Zwetschke | Stück | 40 | ANNAHME: österreichische Zwetschke, kleiner als die US-Pflaume FDC 169949 mit 66 g |
| Erdbeeren | Portion | 150 | ANNAHME: eine kleine Schale |
| Erdbeeren | Stück | 12 | FDC 167762 (1 medium) |
| Kirschen | Portion | 125 | ANNAHME: eine kleine Schale |
| Kirschen | Stück | 8,2 | FDC 171719 (1 cherry) |
| Weintrauben | Portion | 125 | ANNAHME: eine kleine Schale |
| Heidelbeeren | Portion | 125 | ANNAHME: eine kleine Schale |
| Himbeeren | Portion | 125 | ANNAHME: eine kleine Schale |
| Zitrone | Stück | 58 | FDC 167746 (1 fruit, ohne Schale) |
| Wassermelone | Spalte | 286 | FDC 167765 (1 wedge) |
| Zuckermelone | Spalte | 69 | FDC 169092 (1 wedge, medium) |
| Ananas | Scheibe | 84 | FDC 169124 (1 slice, 3-1/2" dia) |
| Mango | Stück | 336 | FDC 169910 (1 fruit without refuse) |
| Avocado | Stück | 201 | FDC 171705 (1 avocado) |
| Grapefruit | Hälfte | 123 | FDC 174673 (0.5 fruit) |
| Kaki | Stück | 168 | FDC 169941 (1 fruit) |
| Granatapfel | Stück | 282 | FDC 169134 (1 pomegranate) |
| Datteln | Stück | 24 | FDC 168191 (1 date, Medjool) |
| Rosinen | EL | 10 | ANNAHME: gehäufter Esslöffel |
| Paradeiser | Stück | 123 | FDC 170457 (1 medium whole) |
| Paradeiser | Cocktailtomate | 17 | FDC 170457 (1 cherry) |
| Cocktailtomaten | Stück | 17 | FDC 170457 (1 cherry) |
| Gurke | Stück | 301 | FDC 168409 (1 cucumber) |
| Gurke | Scheibe | 7 | ANNAHME: dünne Scheibe |
| Essiggurkerl | Stück | 35 | FDC 168558 (1 spear, small) |
| Karotte | Stück | 61 | FDC 170393 (1 medium) |
| Erdäpfel | Stück | 100 | ANNAHME: mittelgroßer Erdapfel, kleiner als US-Ware (FDC 170026: 213 g) |
| Süßkartoffel | Stück | 130 | FDC 168482 (1 sweetpotato, 5" long) |
| Zwiebel | Stück | 110 | FDC 170000 (1 medium) |
| Knoblauch | Zehe | 3 | FDC 169230 (1 clove) |
| Paprika | Stück | 150 | ANNAHME: mittelgroße Schote im hiesigen Handel; FDC 170108 nennt für US-Ware 119 g |
| Zucchini | Stück | 196 | FDC 169291 (1 medium) |
| Melanzani | Stück | 300 | ANNAHME: mittelgroße Frucht im hiesigen Handel; FDC 169228 nennt für die geschälte US-Frucht 458 g |
| Brokkoli | Portion | 200 | ANNAHME: Beilage |
| Karfiol | Portion | 200 | ANNAHME: Beilage |
| Champignons | Stück | 18 | FDC 169251 (1 medium) |
| Champignons | Portion | 150 | ANNAHME: Beilage |
| Blattsalat | Portion | 80 | ANNAHME: Beilage |
| Spinat | Portion | 200 | ANNAHME: Beilage |
| Radieschen | Stück | 4,5 | FDC 169276 (1 medium) |
| Spargel | Stange | 30 | ANNAHME: weiße Stange, geschält, dicker als grüner Spargel |
| Spargel | Portion | 250 | ANNAHME: Gemüse als Hauptsache |
| Grüner Spargel | Stange | 16 | FDC 168389 (1 spear, medium) |
| Grüner Spargel | Portion | 250 | ANNAHME: Gemüse als Hauptsache |
| Kohlrabi | Stück | 200 | ANNAHME: mittlere Knolle im hiesigen Handel, geschält |
| Mais | EL | 20 | ANNAHME: gehäufter Esslöffel |
| Mais | Dose | 140 | ANNAHME: kleine Dose, abgetropft |
| Erbsen | Portion | 150 | ANNAHME: Beilage |
| Oliven | Stück | 4,4 | FDC 169094 (1 large) |
| Öl | EL | 13,5 | FDC 171413 (1 tablespoon) |
| Öl | TL | 4,5 | FDC 171413 (1 tsp) |
| Butter | EL | 14,2 | FDC 173410 (1 tbsp) |
| Butter | TL | 5 | FDC 173410 (1 pat) |
| Margarine | EL | 14 | FDC 172346 (1 tbsp) |
| Margarine | TL | 4,7 | FDC 172346 (1 tsp) |
| Zucker | TL | 4,2 | FDC 169655 (1 tsp) |
| Zucker | EL | 12 | ANNAHME: drei Teelöffel |
| Honig | EL | 21 | FDC 169640 (1 tbsp) |
| Honig | TL | 7 | ANNAHME: ein Drittel Esslöffel |
| Marmelade | EL | 20 | FDC 169641 (1 tbsp) |
| Marmelade | TL | 7 | ANNAHME: ein Drittel Esslöffel |
| Nuss-Nougat-Creme | EL | 18 | ANNAHME: halbe Portion von FDC 168000 (2 EL = 37 g) |
| Erdnussbutter | EL | 16 | ANNAHME: halbe Portion von FDC 174266 (2 EL = 32 g) |
| Mayonnaise | EL | 13,8 | FDC 171009 (1 tbsp) |
| Ketchup | EL | 17 | FDC 168556 (1 tbsp) |
| Senf | TL | 5 | FDC 172234 (1 tsp or 1 packet) |
| Tomatenmark | EL | 16 | FDC 170459 (1 tbsp) |
| Ahornsirup | EL | 20 | FDC 169661 (1 tbsp) |
| Kakaopulver | EL | 5,4 | FDC 169593 (1 tbsp) |
| Mehl | EL | 10 | ANNAHME: leicht gehäufter Esslöffel |
| Milch | Glas | 250 | ANNAHME: übliches Trinkglas 250 ml |
| Milch | EL | 15 | ANNAHME: ein Schuss |
| Pflanzendrink | Glas | 250 | ANNAHME: übliches Trinkglas 250 ml |
| Buttermilch | Glas | 250 | ANNAHME: übliches Trinkglas 250 ml |
| Joghurt | Becher | 180 | ANNAHME: üblicher Becher |
| Joghurt | EL | 20 | ANNAHME: gehäufter Esslöffel |
| Trinkjoghurt | Glas | 250 | ANNAHME: übliches Trinkglas 250 ml |
| Skyr | Becher | 180 | ANNAHME: üblicher Becher |
| Skyr | EL | 20 | ANNAHME: gehäufter Esslöffel |
| Topfen | Packung | 250 | ANNAHME: übliche Packung |
| Topfen | EL | 30 | ANNAHME: gehäufter Esslöffel |
| Hüttenkäse | Becher | 200 | ANNAHME: üblicher Becher |
| Frischkäse | EL | 20 | ANNAHME: gehäufter Esslöffel |
| Sauerrahm | EL | 15 | ANNAHME: gehäuft; FDC 171257 nennt 12 g |
| Sauerrahm | Becher | 200 | ANNAHME: üblicher Becher in Österreich |
| Schlagobers | EL | 15 | FDC 170859 (1 tbsp) |
| Schlagobers | Becher | 250 | ANNAHME: üblicher Becher |
| Kaffeeobers | EL | 15 | FDC 170857 (1 tbsp) |
| Schnittkäse | Scheibe | 25 | ANNAHME: übliche Schnittkäsescheibe |
| Emmentaler | Scheibe | 28 | FDC 171251 (1 slice) |
| Mozzarella | Kugel | 125 | ANNAHME: übliche Packung, abgetropft |
| Feta | Portion | 50 | ANNAHME: Viertelpackung |
| Camembert | Ecke | 38 | FDC 172178 (1 wedge) |
| Parmesan | EL | 5 | FDC 171247 (1 tbsp, gerieben) |
| Schinken | Scheibe | 28 | FDC 173864 (1 slice) |
| Rohschinken | Scheibe | 12 | ANNAHME: dünn geschnitten |
| Speck | Scheibe | 11,5 | FDC 168322 (1 slice, gebraten) |
| Salami | Scheibe | 10 | FDC 172938 (1 slice) |
| Extrawurst | Scheibe | 15 | ANNAHME: dünne Aufschnittscheibe |
| Frankfurter | Stück | 49 | FDC 173862 (1 hot dog) |
| Frankfurter | Paar | 100 | ANNAHME: zwei Stück |
| Bratwurst | Stück | 85 | FDC 171620 (1 link cooked) |
| Käsekrainer | Stück | 100 | ANNAHME: übliches Stück |
| Leberkäse | Scheibe | 100 | ANNAHME: Imbissscheibe, etwa fingerdick |
| Wiener Schnitzel | Portion paniert | 200 | ANNAHME: ein paniertes, gebackenes Schnitzel mit Panier und Fett |
| Schnitzel | Portion roh | 150 | ANNAHME: ein Stück Fleisch, roh gewogen |
| Schnitzel | Portion gegart | 120 | ANNAHME: aus 150 g roh, rund ein Fünftel Garverlust |
| Schnitzel | Portion paniert | 200 | ANNAHME: ein paniertes, gebackenes Schnitzel mit Panier und Fett |
| Hühnerbrust | Portion roh | 150 | ANNAHME: ein Stück Fleisch, roh gewogen |
| Hühnerbrust | Portion gegart | 120 | ANNAHME: aus 150 g roh, rund ein Fünftel Garverlust |
| Faschiertes | Portion roh | 150 | ANNAHME: ein Stück Fleisch, roh gewogen |
| Faschiertes | Portion gegart | 120 | ANNAHME: aus 150 g roh, rund ein Fünftel Garverlust |
| Lachs | Portion roh | 150 | ANNAHME: ein Filet, roh gewogen |
| Lachs | Portion gegart | 120 | ANNAHME: aus 150 g roh, rund ein Fünftel Garverlust |
| Thunfisch | Dose | 165 | FDC 171986 (1 can, abgetropft) |
| Forelle | Portion roh | 150 | ANNAHME: ein Filet, roh gewogen |
| Forelle | Portion gegart | 120 | ANNAHME: aus 150 g roh, rund ein Fünftel Garverlust |
| Tofu | Portion | 100 | ANNAHME: halber Block |
| Reis | Portion roh | 60 | ANNAHME: Beilage, trocken |
| Reis | Portion gekocht | 158 | FDC 168878 (1 cup) |
| Nudeln | Portion roh | 100 | ANNAHME: Hauptspeise, trocken |
| Nudeln | Portion gekocht | 220 | ANNAHME: trocken 100 g, gut verdoppelt; FDC 169737 nennt je cup 105–151 g |
| Couscous | Portion roh | 60 | ANNAHME: Beilage, trocken |
| Couscous | Portion gekocht | 157 | FDC 169700 (1 cup, cooked) |
| Quinoa | Portion roh | 60 | ANNAHME: Beilage, trocken |
| Quinoa | Portion gekocht | 185 | FDC 168917 (1 cup) |
| Linsen | Portion roh | 60 | ANNAHME: trocken |
| Linsen | Portion gekocht | 150 | ANNAHME: Beilage |
| Kichererbsen | Portion | 120 | ANNAHME: Beilage |
| Kidneybohnen | Dose | 250 | ANNAHME: abgetropft; FDC 174285 nennt 266 g |
| Haferflocken | Portion | 40 | ANNAHME: Frühstücksportion |
| Haferflocken | EL | 10 | ANNAHME: gehäufter Esslöffel |
| Müsli | Portion | 50 | ANNAHME: Frühstücksportion, trocken |
| Müsli | EL | 12 | ANNAHME: gehäufter Esslöffel |
| Cornflakes | Portion | 28 | FDC 174648 (1 cup) |
| Leinsamen | EL | 10,3 | FDC 169414 (1 tbsp, whole) |
| Chiasamen | EL | 12 | ANNAHME: gehäufter Esslöffel |
| Sonnenblumenkerne | EL | 10 | ANNAHME: gehäufter Esslöffel |
| Kürbiskerne | EL | 10 | ANNAHME: gehäufter Esslöffel |
| Nüsse | Handvoll | 25 | ANNAHME: kleine Handvoll |
| Mandeln | Handvoll | 25 | ANNAHME: kleine Handvoll |
| Mandeln | Stück | 1,2 | FDC 170567 (1 almond) |
| Walnüsse | Handvoll | 25 | ANNAHME: kleine Handvoll |
| Haselnüsse | Handvoll | 25 | ANNAHME: kleine Handvoll |
| Cashewkerne | Handvoll | 25 | ANNAHME: kleine Handvoll |
| Erdnüsse | Handvoll | 25 | ANNAHME: kleine Handvoll |
| Pistazien | Handvoll | 25 | ANNAHME: kleine Handvoll |
| Schokolade | Rippe | 20 | ANNAHME: 100-g-Tafel mit fünf Rippen zu je vier Stück |
| Schokolade | Stück | 5 | ANNAHME: eines von 20 Stück einer 100-g-Tafel |
| Schokolade | Tafel | 100 | ANNAHME: übliche Tafel |
| Schokoriegel | Riegel | 50 | ANNAHME: üblicher Riegel |
| Müsliriegel | Riegel | 25 | ANNAHME: üblicher Riegel |
| Kekse | Stück | 5 | FDC 174950 (1 cookie) |
| Cookies | Stück | 12,2 | FDC 172716 (1 cookie, average) |
| Krapfen | Stück | 70 | ANNAHME: üblicher Krapfen |
| Donut | Stück | 54 | FDC 174990 (1 doughnut medium) |
| Muffin | Stück | 113 | FDC 172765 (1 medium) |
| Eis | Kugel | 50 | ANNAHME: Kugel aus der Eisdiele |
| Kartoffelchips | Portion | 30 | ANNAHME: kleine Schüssel |
| Kartoffelchips | Packung | 150 | ANNAHME: übliche Packung |
| Salzstangen | Portion | 30 | ANNAHME: kleine Handvoll |
| Popcorn | Portion | 30 | ANNAHME: kleine Schüssel |
| Wasser | Glas | 250 | ANNAHME: übliches Trinkglas 250 ml |
| Wasser | Flasche | 500 | ANNAHME: übliche Flasche 500 ml |
| Fruchtsaft | Glas | 250 | ANNAHME: übliches Trinkglas 250 ml |
| Fruchtsaft | Flasche | 500 | ANNAHME: übliche Flasche 500 ml |
| Limonade | Glas | 250 | ANNAHME: übliches Trinkglas 250 ml |
| Limonade | Dose | 330 | ANNAHME: übliche Dose 330 ml |
| Limonade | Flasche | 500 | ANNAHME: übliche Flasche 500 ml |
| Energydrink | Dose | 250 | FDC 171870 (1 serving 8.3 fl oz can) |
| Kaffee | Tasse | 150 | ANNAHME: übliche Kaffeetasse; FDC 171890 nennt für 6 fl oz 178 g |
| Tee | Tasse | 200 | ANNAHME: übliche Tasse |
| Bier | Krügerl | 500 | ANNAHME: 0,5 l |
| Bier | Seidel | 300 | ANNAHME: 0,3 l, österreichisches Seidel |
| Bier | Flasche | 330 | ANNAHME: übliche Flasche 0,33 l |
| Wein | Achterl | 125 | ANNAHME: 0,125 l |
| Wein | Glas | 200 | ANNAHME: großes Weinglas |
| Schnaps | Stamperl | 20 | ANNAHME: Schnapsglas mit 2 cl |
| Proteinpulver | Messlöffel | 32 | FDC 173180 (0.33 cup) |
