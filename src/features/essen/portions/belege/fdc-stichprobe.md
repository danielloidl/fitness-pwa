# FDC-Angaben gegen `food_portion.csv` geprüft (P2b)

Datei: <https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip> (SR Legacy, Stand April
2018), heruntergeladen und geprüft am 2026-11-27. Statt einer Stichprobe sind **alle** Portionen mit der Quelle
`FDC …` verglichen: 85 Zeilen, 0 abweichend (Stand nach den Korrekturen unten). „CSV-Zeile“ ist
`amount` + `modifier` bzw. `portion_description`.

Bei fünf Angaben beginnen mehrere CSV-Zeilen gleich; dort ist die gemeinte Zeile von Hand festgelegt: Toast (zwei Zeilen
„1 slice“ mit 29 g und 25 g, gemeint ist die zweite, Weißbrot nutzt die erste), Zuckermelone (wedge, medium),
Ananas (Scheibe 3-1/2", nicht „thin“), grüner Spargel (spear, medium), Cookies (average weight).

## Bei der Prüfung gefunden und korrigiert

| Begriff | vorher | jetzt | Grund |
|---|---|---|---|
| Tortilla · Stück | 49 g | 48 g | FDC 175037: die Zeile „1 tortilla“ nennt 48 g; 49 g ist „1 tortilla (approx 7-8" dia)“ |
| Nudeln · Portion gekocht (ANNAHME, Begründungstext) | „107–151 g“ | „105–151 g“ | FDC 169737: kleinste cup-Zeile ist 105 g (shells) |

Ebenfalls nachgesehen (Zahlen in Begründungen von ANNAHMEN, stimmen): 175031 = 57 g, 170026 = 213 g, 171257 = 12 g,
168000 = 37 g, 174266 = 32 g, 174285 = 266 g.

## Alle Zeilen

| Portion | fdc_id | Lebensmittel laut CSV | CSV-Zeile | g laut CSV | g in data.ts | Ergebnis |
|---|---|---|---|---|---|---|
| Eiklar · Stück | 172183 | Egg, white, raw, fresh | 1 large | 33 | 33 | ok |
| Eigelb · Stück | 172184 | Egg, yolk, raw, fresh | 1 large | 17 | 17 | ok |
| Brot · dünne Scheibe | 172684 | Bread, rye | 1 slice, regular | 32 | 32 | ok |
| Vollkornbrot · dünne Scheibe | 172684 | Bread, rye | 1 slice, regular | 32 | 32 | ok |
| Schwarzbrot · dünne Scheibe | 172684 | Bread, rye | 1 slice, regular | 32 | 32 | ok |
| Weißbrot · Scheibe | 174924 | Bread, white, commercially prepared (includes soft bread crumbs) | 1 slice | 29 | 29 | ok |
| Toast · Scheibe | 174924 | Bread, white, commercially prepared (includes soft bread crumbs) | 1 slice | 25 | 25 | ok |
| Knäckebrot · Scheibe | 172744 | Crackers, rye, wafers, plain | 1 cracker (4-1/2" x 2-1/2" x 1/8") | 11 | 11 | ok |
| Croissant · Stück | 174987 | Croissants, butter | 1 croissant, medium | 57 | 57 | ok |
| Bagel · Stück | 174899 | Bagels, plain, enriched, with calcium propionate (includes onion, poppy, sesame) | 1 bagel | 99 | 99 | ok |
| Tortilla · Stück | 175037 | Tortillas, ready-to-bake or -fry, flour, refrigerated | 1 tortilla | 48 | 48 | ok |
| Reiswaffel · Stück | 170250 | Snacks, rice cakes, brown rice, plain, unsalted | 1 cake | 9 | 9 | ok |
| Apfel · Stück | 171688 | Apples, raw, with skin | 1 medium (3" dia) | 182 | 182 | ok |
| Banane · Stück | 173944 | Bananas, raw | 1 medium (7" to 7-7/8" long) | 118 | 118 | ok |
| Birne · Stück | 169118 | Pears, raw | 1 medium | 178 | 178 | ok |
| Orange · Stück | 169097 | Oranges, raw, all commercial varieties | 1 fruit (2-5/8" dia) | 131 | 131 | ok |
| Mandarine · Stück | 169105 | Tangerines, (mandarin oranges), raw | 1 medium (2-1/2" dia) | 88 | 88 | ok |
| Kiwi · Stück | 168153 | Kiwifruit, green, raw | 1 fruit (2" dia) | 69 | 69 | ok |
| Pfirsich · Stück | 169928 | Peaches, yellow, raw | 1 medium (2-2/3" dia) | 150 | 150 | ok |
| Nektarine · Stück | 169914 | Nectarines, raw | 1 medium (2-1/2" dia) | 142 | 142 | ok |
| Marille · Stück | 171697 | Apricots, raw | 1 apricot | 35 | 35 | ok |
| Erdbeeren · Stück | 167762 | Strawberries, raw | 1 medium (1-1/4" dia) | 12 | 12 | ok |
| Kirschen · Stück | 171719 | Cherries, sweet, raw | 1 cherry | 8.2 | 8.2 | ok |
| Zitrone · Stück | 167746 | Lemons, raw, without peel | 1 fruit (2-1/8" dia) | 58 | 58 | ok |
| Wassermelone · Spalte | 167765 | Watermelon, raw | 1 wedge (approx 1/16 of melon) | 286 | 286 | ok |
| Zuckermelone · Spalte | 169092 | Melons, cantaloupe, raw | 1 wedge, medium (1/8 of medium melon) | 69 | 69 | ok |
| Ananas · Scheibe | 169124 | Pineapple, raw, all varieties | 1 slice (3-1/2" dia x 3/4" thick) | 84 | 84 | ok |
| Mango · Stück | 169910 | Mangos, raw | 1 fruit without refuse | 336 | 336 | ok |
| Avocado · Stück | 171705 | Avocados, raw, all commercial varieties | 1 avocado, NS as to Florida or California | 201 | 201 | ok |
| Grapefruit · Hälfte | 174673 | Grapefruit, raw, pink and red, all areas | 0.5 fruit (3-3/4" dia) | 123 | 123 | ok |
| Kaki · Stück | 169941 | Persimmons, japanese, raw | 1 fruit (2-1/2" dia) | 168 | 168 | ok |
| Granatapfel · Stück | 169134 | Pomegranates, raw | 1 pomegranate (4" dia) | 282 | 282 | ok |
| Datteln · Stück | 168191 | Dates, medjool | 1 date, pitted | 24 | 24 | ok |
| Paradeiser · Stück | 170457 | Tomatoes, red, ripe, raw, year round average | 1 medium whole (2-3/5" dia) | 123 | 123 | ok |
| Paradeiser · Cocktailtomate | 170457 | Tomatoes, red, ripe, raw, year round average | 1 cherry | 17 | 17 | ok |
| Cocktailtomaten · Stück | 170457 | Tomatoes, red, ripe, raw, year round average | 1 cherry | 17 | 17 | ok |
| Gurke · Stück | 168409 | Cucumber, with peel, raw | 1 cucumber (8-1/4") | 301 | 301 | ok |
| Essiggurkerl · Stück | 168558 | Pickles, cucumber, dill or kosher dill | 1 spear, small | 35 | 35 | ok |
| Karotte · Stück | 170393 | Carrots, raw | 1 medium | 61 | 61 | ok |
| Süßkartoffel · Stück | 168482 | Sweet potato, raw, unprepared | 1 sweetpotato, 5" long | 130 | 130 | ok |
| Zwiebel · Stück | 170000 | Onions, raw | 1 medium (2-1/2" dia) | 110 | 110 | ok |
| Knoblauch · Zehe | 169230 | Garlic, raw | 1 clove | 3 | 3 | ok |
| Zucchini · Stück | 169291 | Squash, summer, zucchini, includes skin, raw | 1 medium | 196 | 196 | ok |
| Champignons · Stück | 169251 | Mushrooms, white, raw | 1 medium | 18 | 18 | ok |
| Radieschen · Stück | 169276 | Radishes, raw | 1 medium (3/4" to 1" dia) | 4.5 | 4.5 | ok |
| Grüner Spargel · Stange | 168389 | Asparagus, raw | 1 spear, medium (5-1/4" to 7" long) | 16 | 16 | ok |
| Oliven · Stück | 169094 | Olives, ripe, canned (small-extra large) | 1 large | 4.4 | 4.4 | ok |
| Öl · EL | 171413 | Oil, olive, salad or cooking | 1 tablespoon | 13.5 | 13.5 | ok |
| Öl · TL | 171413 | Oil, olive, salad or cooking | 1 tsp | 4.5 | 4.5 | ok |
| Butter · EL | 173410 | Butter, salted | 1 tbsp | 14.2 | 14.2 | ok |
| Butter · TL | 173410 | Butter, salted | 1 pat (1" sq, 1/3" high) | 5 | 5 | ok |
| Margarine · EL | 172346 | Margarine, regular, 80% fat, composite, stick, with salt | 1 tbsp | 14 | 14 | ok |
| Margarine · TL | 172346 | Margarine, regular, 80% fat, composite, stick, with salt | 1 tsp | 4.7 | 4.7 | ok |
| Zucker · TL | 169655 | Sugars, granulated | 1 tsp | 4.2 | 4.2 | ok |
| Honig · EL | 169640 | Honey | 1 tbsp | 21 | 21 | ok |
| Marmelade · EL | 169641 | Jams and preserves | 1 tbsp | 20 | 20 | ok |
| Mayonnaise · EL | 171009 | Salad dressing, mayonnaise, regular | 1 tbsp | 13.8 | 13.8 | ok |
| Ketchup · EL | 168556 | Catsup | 1 tbsp | 17 | 17 | ok |
| Senf · TL | 172234 | Mustard, prepared, yellow | 1 tsp or 1 packet | 5 | 5 | ok |
| Tomatenmark · EL | 170459 | Tomato products, canned, paste, without salt added | 1 tbsp | 16 | 16 | ok |
| Ahornsirup · EL | 169661 | Syrups, maple | 1 tbsp | 20 | 20 | ok |
| Kakaopulver · EL | 169593 | Cocoa, dry powder, unsweetened | 1 tbsp | 5.4 | 5.4 | ok |
| Schlagobers · EL | 170859 | Cream, fluid, heavy whipping | 1 tbsp | 15 | 15 | ok |
| Kaffeeobers · EL | 170857 | Cream, fluid, light (coffee cream or table cream) | 1 tbsp | 15 | 15 | ok |
| Emmentaler · Scheibe | 171251 | Cheese, swiss | 1 slice (1 oz) | 28 | 28 | ok |
| Camembert · Ecke | 172178 | Cheese, camembert | 1 wedge (1.33 oz) | 38 | 38 | ok |
| Parmesan · EL | 171247 | Cheese, parmesan, grated | 1 tbsp | 5 | 5 | ok |
| Schinken · Scheibe | 173864 | Ham, sliced, regular (approximately 11% fat) | 1 slice | 28 | 28 | ok |
| Speck · Scheibe | 168322 | Pork, cured, bacon, pre-sliced, cooked, pan-fried | 1 slice | 11.5 | 11.5 | ok |
| Salami · Scheibe | 172938 | Salami, dry or hard, pork | 1 slice (3-1/8" dia x 1/16" thick) | 10 | 10 | ok |
| Frankfurter · Stück | 173862 | Frankfurter, beef, unheated | 1 hot dog | 49 | 49 | ok |
| Bratwurst · Stück | 171620 | Bratwurst, pork, cooked | 1 link cooked | 85 | 85 | ok |
| Thunfisch · Dose | 171986 | Fish, tuna, light, canned in water, without salt, drained solids | 1 can | 165 | 165 | ok |
| Reis · Portion gekocht | 168878 | Rice, white, long-grain, regular, enriched, cooked | 1 cup | 158 | 158 | ok |
| Couscous · Portion gekocht | 169700 | Couscous, cooked | 1 cup, cooked | 157 | 157 | ok |
| Quinoa · Portion gekocht | 168917 | Quinoa, cooked | 1 cup | 185 | 185 | ok |
| Cornflakes · Portion | 174648 | Cereals ready-to-eat, RALSTON Corn Flakes | 1 cup (1 NLEA serving) | 28 | 28 | ok |
| Leinsamen · EL | 169414 | Seeds, flaxseed | 1 tbsp, whole | 10.3 | 10.3 | ok |
| Mandeln · Stück | 170567 | Nuts, almonds | 1 almond | 1.2 | 1.2 | ok |
| Kekse · Stück | 174950 | Cookies, butter, commercially prepared, enriched | 1 cookie | 5 | 5 | ok |
| Cookies · Stück | 172716 | Cookies, chocolate chip, commercially prepared, regular, higher fat, enriched | 1 cookie (average weight of 1 cookie, variety of brands) | 12.2 | 12.2 | ok |
| Donut · Stück | 174990 | Doughnuts, cake-type, plain (includes unsugared, old-fashioned) | 1 doughnut medium (3-1/4" dia) | 54 | 54 | ok |
| Muffin · Stück | 172765 | Muffins, blueberry, commercially prepared | 1 medium | 113 | 113 | ok |
| Energydrink · Dose | 171870 | Beverages, Energy drink, RED BULL, sugar free, with added caffeine, niacin, pantothenic acid, vitamins B6 and B12 | 1 serving 8.3 fl oz can | 250 | 250 | ok |
| Proteinpulver · Messlöffel | 173180 | Beverages, Protein powder whey based | 0.33 cup | 32 | 32 | ok |
