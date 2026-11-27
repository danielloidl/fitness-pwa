/**
 * Typische Portionsgewichte (K29). Alle Werte sind Durchschnitte („ca.“), siehe docs/portionen.md.
 *
 * Jede Portion nennt ihre Herkunft in `quelle`:
 *  - „FDC <ID> (<Zeile>)“: USDA FoodData Central, SR Legacy (gemeinfrei), Portionsgewicht des genannten Eintrags.
 *  - „ANNAHME: …“: nicht belegt, bewusst geschätzt.
 */
import type { Portion } from '../../../types'

export type { Portion }

export interface PortionSource extends Portion {
  quelle: string
  /** Diese Portion gibt es nur ohne Zustandsangabe oder als Konserve („Zuckermais roh“ ist keine Dose). */
  nurAlsDose?: true
}

export interface PortionTerm {
  /** Anzeigename des Begriffs (Doku, Tests). */
  term: string
  /** Namensanfänge, die diesen Begriff meinen; Schreibweise egal, es zählt `normalize()`. */
  forms: readonly string[]
  /** Die erste Portion ist die typische. Gibt es `cooked`, gelten diese für den rohen Zustand. */
  portions: readonly PortionSource[]
  /** Portionen für den gegarten Zustand; nennt der Name keinen Zustand, werden beide angeboten (gegart zuerst). */
  cooked?: readonly PortionSource[]
  /** Portionen, wenn der Name „paniert“ enthält. */
  paniert?: readonly PortionSource[]
  /** Konserven sind mitgemeint (sonst bekommt „…, Konserve“ keine Portion). */
  konserve?: true
  /** Nur ohne Zustandsangabe oder als Konserve: „Thunfisch roh“ ist keine Dose. */
  nurDosenware?: true
  /** Zusätze wie „mit …“ ändern die Portion nicht (z. B. Joghurt mit Fruchtzubereitung). */
  mitErlaubt?: true
}

const fdc = (label: string, grams: number, id: number, row: string): PortionSource => ({ label, grams, quelle: `FDC ${id} (${row})` })
const annahme = (label: string, grams: number, why: string): PortionSource => ({ label, grams, quelle: `ANNAHME: ${why}` })

type Extra = Partial<Pick<PortionTerm, 'cooked' | 'paniert' | 'konserve' | 'mitErlaubt' | 'nurDosenware'>>
const t = (term: string, forms: string, portions: readonly PortionSource[], extra: Extra = {}): PortionTerm => ({
  term,
  forms: forms.split('|'),
  portions,
  ...extra,
})

const EGG = 'Gewichtsklasse laut LGL Bayern, Klassenmitte abzüglich rund 12 % Schale'
const glass = annahme('Glas', 250, 'übliches Trinkglas 250 ml')
const can = annahme('Dose', 330, 'übliche Dose 330 ml')
const bottle = annahme('Flasche', 500, 'übliche Flasche 500 ml')
const slicedBread = [annahme('Scheibe', 50, 'Scheibe vom Brotlaib, größer als US-Sandwichscheiben'), fdc('dünne Scheibe', 32, 172684, '1 slice, regular')]
const roll = [annahme('Stück', 55, 'zwischen Codex-Mindestgewicht 46 g (BMLUK) und FDC 175031 mit 57 g')]
const oil = [fdc('EL', 13.5, 171413, '1 tablespoon'), fdc('TL', 4.5, 171413, '1 tsp')]
const yogurt = [annahme('Becher', 180, 'üblicher Becher'), annahme('EL', 20, 'gehäufter Esslöffel')]
const quark = [annahme('Packung', 250, 'übliche Packung'), annahme('EL', 30, 'gehäufter Esslöffel')]
const sliceCheese = [annahme('Scheibe', 25, 'übliche Schnittkäsescheibe')]
const nuts = (...extra: PortionSource[]) => [annahme('Handvoll', 25, 'kleine Handvoll'), ...extra]
const flakes = [annahme('Portion', 40, 'Frühstücksportion'), annahme('EL', 10, 'gehäufter Esslöffel')]
const meat = [annahme('Portion roh', 150, 'ein Stück Fleisch, roh gewogen')]
const meatDone = [annahme('Portion gegart', 120, 'aus 150 g roh, rund ein Fünftel Garverlust')]
const fish = [annahme('Portion roh', 150, 'ein Filet, roh gewogen')]
const fishDone = [annahme('Portion gegart', 120, 'aus 150 g roh, rund ein Fünftel Garverlust')]
const breaded = [annahme('Portion paniert', 200, 'ein paniertes, gebackenes Schnitzel mit Panier und Fett')]
const handfulBerries = [annahme('Portion', 125, 'eine kleine Schale')]
const side = (grams: number) => [annahme('Portion', grams, 'Beilage')]
const spoon = (grams: number) => [annahme('EL', grams, 'gehäufter Esslöffel')]

export const PORTION_TERMS: readonly PortionTerm[] = [
  // Eier
  t('Ei', 'ei|eier|hühnerei|hühnereier|freilandei|freilandeier', [
    annahme('Stück', 52, `Größe M (53 bis unter 63 g mit Schale): ${EGG}`),
    annahme('Stück (S)', 44, `Größe S (unter 53 g mit Schale): ${EGG}`),
    annahme('Stück (L)', 60, `Größe L (63 bis unter 73 g mit Schale): ${EGG}`),
  ]),
  t('Eiklar', 'hühnerei eiklar|eiklar', [fdc('Stück', 33, 172183, '1 large')]),
  t('Eigelb', 'hühnerei eigelb|eigelb|eidotter|dotter', [fdc('Stück', 17, 172184, '1 large')]),

  // Gebäck und Brot
  t('Semmel', 'semmel|semmeln|kaisersemmel|handsemmel|brötchen|weizenbrötchen|weckerl|weizenmischbrötchen|roggenbrötchen|mehrkornbrötchen|vollkornbrötchen|weizenvollkornbrötchen|dinkelvollkornbrötchen|roggenvollkornbrötchen|haferbrötchen', roll),
  t('Brot', 'brot|mischbrot|weizenmischbrot|roggenmischbrot|bauernbrot|hausbrot|graubrot', slicedBread),
  t('Vollkornbrot', 'vollkornbrot|roggenvollkornbrot|weizenvollkornbrot|dinkelvollkornbrot|roggenvollkornschrotbrot', slicedBread),
  t('Schwarzbrot', 'schwarzbrot|roggenbrot|pumpernickel', slicedBread),
  t('Weißbrot', 'weißbrot|weizenbrot', [fdc('Scheibe', 29, 174924, '1 slice')]),
  t('Toast', 'toast|toastbrot|weizentoastbrot|vollkorntoast|vollkorntoastbrot|buttertoast', [fdc('Scheibe', 25, 174924, '1 slice, Zeile ohne Zusatz')]),
  t('Knäckebrot', 'knäckebrot|roggenvollkornknäckebrot|mehrkornvollkornknäckebrot|weizenvollkornknäckebrot', [fdc('Scheibe', 11, 172744, '1 cracker')]),
  t('Croissant', 'croissant|buttercroissant', [fdc('Stück', 57, 174987, '1 croissant, medium')]),
  t('Kipferl', 'kipferl', [annahme('Stück', 50, 'übliches Kipferl')]),
  t('Salzstangerl', 'salzstangerl', [annahme('Stück', 60, 'übliches Salzstangerl')]),
  t('Laugenbrezel', 'brezel|breze|brezn|laugenbrezel', [annahme('Stück', 80, 'übliche Brezel')]),
  t('Bagel', 'bagel', [fdc('Stück', 99, 174899, '1 bagel')]),
  t('Tortilla', 'tortilla|wrap|weizentortilla', [fdc('Stück', 48, 175037, '1 tortilla')]),
  t('Reiswaffel', 'reiswaffel|reiswaffeln', [fdc('Stück', 9, 170250, '1 cake')]),

  // Obst
  t('Apfel', 'apfel|äpfel', [fdc('Stück', 182, 171688, '1 medium')]),
  t('Banane', 'banane|bananen', [fdc('Stück', 118, 173944, '1 medium')]),
  t('Birne', 'birne|birnen', [fdc('Stück', 178, 169118, '1 medium')]),
  t('Orange', 'orange|orangen|apfelsine', [fdc('Stück', 131, 169097, '1 fruit')]),
  t('Mandarine', 'mandarine|mandarinen|clementine|clementinen', [fdc('Stück', 88, 169105, '1 medium')]),
  t('Kiwi', 'kiwi|kiwis', [fdc('Stück', 69, 168153, '1 fruit')]),
  t('Pfirsich', 'pfirsich|pfirsiche', [fdc('Stück', 150, 169928, '1 medium')]),
  t('Nektarine', 'nektarine|nektarinen', [fdc('Stück', 142, 169914, '1 medium')]),
  t('Marille', 'marille|marillen|aprikose|aprikosen', [fdc('Stück', 35, 171697, '1 apricot')]),
  t('Zwetschke', 'zwetschke|zwetschken|zwetschge|zwetschgen|pflaume|pflaumen', [annahme('Stück', 40, 'österreichische Zwetschke, kleiner als die US-Pflaume FDC 169949 mit 66 g')]),
  t('Erdbeeren', 'erdbeere|erdbeeren', [annahme('Portion', 150, 'eine kleine Schale'), fdc('Stück', 12, 167762, '1 medium')]),
  t('Kirschen', 'kirsche|kirschen|süßkirsche|süßkirschen', [annahme('Portion', 125, 'eine kleine Schale'), fdc('Stück', 8.2, 171719, '1 cherry')]),
  t('Weintrauben', 'weintraube|weintrauben|trauben', handfulBerries),
  t('Heidelbeeren', 'heidelbeere|heidelbeeren|schwarzbeeren', handfulBerries),
  t('Himbeeren', 'himbeere|himbeeren', handfulBerries),
  t('Zitrone', 'zitrone|zitronen', [fdc('Stück', 58, 167746, '1 fruit, ohne Schale')]),
  t('Wassermelone', 'wassermelone', [fdc('Spalte', 286, 167765, '1 wedge')]),
  t('Zuckermelone', 'zuckermelone|honigmelone|netzmelone|cantaloupe', [fdc('Spalte', 69, 169092, '1 wedge, medium')]),
  t('Ananas', 'ananas', [fdc('Scheibe', 84, 169124, '1 slice, 3-1/2" dia')]),
  t('Mango', 'mango', [fdc('Stück', 336, 169910, '1 fruit without refuse')]),
  t('Avocado', 'avocado', [fdc('Stück', 201, 171705, '1 avocado')]),
  t('Grapefruit', 'grapefruit', [fdc('Hälfte', 123, 174673, '0.5 fruit')]),
  t('Kaki', 'kaki|persimone|sharon', [fdc('Stück', 168, 169941, '1 fruit')]),
  t('Granatapfel', 'granatapfel', [fdc('Stück', 282, 169134, '1 pomegranate')]),
  t('Datteln', 'dattel|datteln|dattel getrocknet|datteln getrocknet', [fdc('Stück', 24, 168191, '1 date, Medjool')]),
  t('Rosinen', 'rosine|rosinen|sultaninen', spoon(10)),

  // Gemüse
  t('Paradeiser', 'tomate|tomaten|paradeiser', [fdc('Stück', 123, 170457, '1 medium whole'), fdc('Cocktailtomate', 17, 170457, '1 cherry')]),
  t('Cocktailtomaten', 'cocktailtomate|cocktailtomaten|kirschtomate|kirschtomaten|cherrytomaten', [fdc('Stück', 17, 170457, '1 cherry')]),
  t('Gurke', 'gurke|gurken|salatgurke|schlangengurke', [fdc('Stück', 301, 168409, '1 cucumber'), annahme('Scheibe', 7, 'dünne Scheibe')]),
  t('Essiggurkerl', 'essiggurke|essiggurkerl|gewürzgurke|gewürzgurken', [fdc('Stück', 35, 168558, '1 spear, small')]),
  t('Karotte', 'karotte|karotten|möhre|möhren', [fdc('Stück', 61, 170393, '1 medium')]),
  t('Erdäpfel', 'kartoffel|kartoffeln|erdäpfel|erdapfel|speisekartoffeln', [annahme('Stück', 100, 'mittelgroßer Erdapfel, kleiner als US-Ware (FDC 170026: 213 g)')]),
  t('Süßkartoffel', 'süßkartoffel|batate', [fdc('Stück', 130, 168482, '1 sweetpotato, 5" long')]),
  t('Zwiebel', 'zwiebel|zwiebeln|speisezwiebel|speisezwiebeln', [fdc('Stück', 110, 170000, '1 medium')]),
  t('Knoblauch', 'knoblauch', [fdc('Zehe', 3, 169230, '1 clove')]),
  t('Paprika', 'paprika|paprikaschote|paprikaschoten|gemüsepaprika', [annahme('Stück', 150, 'mittelgroße Schote im hiesigen Handel; FDC 170108 nennt für US-Ware 119 g')]),
  t('Zucchini', 'zucchini|zucchino', [fdc('Stück', 196, 169291, '1 medium')]),
  t('Melanzani', 'melanzani|aubergine|auberginen', [annahme('Stück', 300, 'mittelgroße Frucht im hiesigen Handel; FDC 169228 nennt für die geschälte US-Frucht 458 g')]),
  t('Brokkoli', 'brokkoli|broccoli', side(200)),
  t('Karfiol', 'karfiol|blumenkohl', side(200)),
  t('Champignons', 'champignon|champignons|zuchtchampignon', [fdc('Stück', 18, 169251, '1 medium'), annahme('Portion', 150, 'Beilage')]),
  t('Blattsalat', 'häuptelsalat|kopfsalat|eisbergsalat|vogerlsalat|feldsalat|blattsalat|rucola', side(80)),
  t('Spinat', 'spinat|blattspinat', side(200)),
  t('Radieschen', 'radieschen', [fdc('Stück', 4.5, 169276, '1 medium')]),
  // Ohne Farbangabe ist weißer Spargel gemeint; grüner ist dünner
  t('Spargel', 'spargel|weißer spargel|spargel weiß', [annahme('Stange', 30, 'weiße Stange, geschält, dicker als grüner Spargel'), annahme('Portion', 250, 'Gemüse als Hauptsache')]),
  t('Grüner Spargel', 'grüner spargel|spargel grün', [fdc('Stange', 16, 168389, '1 spear, medium'), annahme('Portion', 250, 'Gemüse als Hauptsache')]),
  t('Kohlrabi', 'kohlrabi', [annahme('Stück', 200, 'mittlere Knolle im hiesigen Handel, geschält')]),
  t('Mais', 'mais|zuckermais|gemüsemais', [annahme('EL', 20, 'gehäufter Esslöffel'), { ...annahme('Dose', 140, 'kleine Dose, abgetropft'), nurAlsDose: true }], { konserve: true }),
  t('Erbsen', 'erbse|erbsen', side(150)),
  t('Oliven', 'olive|oliven', [fdc('Stück', 4.4, 169094, '1 large')], { konserve: true }),

  // Fette, Süßes zum Streichen, Würzen
  t('Öl', 'öl|speiseöl|olivenöl|rapsöl|sonnenblumenöl|kürbiskernöl|maiskeimöl|sojaöl|walnussöl|leinöl|sesamöl|distelöl|pflanzenöl|erdnussöl|haselnussöl|hanföl|traubenkernöl', oil),
  t('Butter', 'butter|sauerrahmbutter|süßrahmbutter|teebutter', [fdc('EL', 14.2, 173410, '1 tbsp'), fdc('TL', 5, 173410, '1 pat')]),
  t('Margarine', 'margarine|halbfettmargarine|pflanzenmargarine', [fdc('EL', 14, 172346, '1 tbsp'), fdc('TL', 4.7, 172346, '1 tsp')]),
  t('Zucker', 'zucker|kristallzucker|staubzucker', [fdc('TL', 4.2, 169655, '1 tsp'), annahme('EL', 12, 'drei Teelöffel')]),
  t('Honig', 'honig|blütenhonig|waldhonig', [fdc('EL', 21, 169640, '1 tbsp'), annahme('TL', 7, 'ein Drittel Esslöffel')]),
  t('Marmelade', 'marmelade|konfitüre|konfitüre extra|powidl', [fdc('EL', 20, 169641, '1 tbsp'), annahme('TL', 7, 'ein Drittel Esslöffel')]),
  t('Nuss-Nougat-Creme', 'nuss nougat creme|nutella|haselnusscreme', [annahme('EL', 18, 'halbe Portion von FDC 168000 (2 EL = 37 g)')]),
  t('Erdnussbutter', 'erdnussbutter|erdnussmus', [annahme('EL', 16, 'halbe Portion von FDC 174266 (2 EL = 32 g)')]),
  t('Mayonnaise', 'mayonnaise|majonäse', [fdc('EL', 13.8, 171009, '1 tbsp')]),
  t('Ketchup', 'ketchup|tomatenketchup', [fdc('EL', 17, 168556, '1 tbsp')]),
  t('Senf', 'senf', [fdc('TL', 5, 172234, '1 tsp or 1 packet')]),
  t('Tomatenmark', 'tomatenmark|paradeismark', [fdc('EL', 16, 170459, '1 tbsp')]),
  t('Ahornsirup', 'ahornsirup', [fdc('EL', 20, 169661, '1 tbsp')]),
  t('Kakaopulver', 'kakaopulver|backkakao', [fdc('EL', 5.4, 169593, '1 tbsp')]),
  t('Mehl', 'mehl|weizenmehl|dinkelmehl|roggenmehl|weizen mehl|dinkel mehl|roggen mehl', [annahme('EL', 10, 'leicht gehäufter Esslöffel')]),

  // Milchprodukte
  t('Milch', 'milch|vollmilch|kuhmilch|magermilch|haltbarmilch', [glass, annahme('EL', 15, 'ein Schuss')]),
  t('Pflanzendrink', 'haferdrink|sojadrink|mandeldrink|reisdrink|hafermilch|sojamilch|mandelmilch', [glass]),
  t('Buttermilch', 'buttermilch', [glass]),
  t('Joghurt', 'joghurt|jogurt|naturjoghurt|sahnejoghurt|schafjoghurt|fruchtjoghurt', yogurt, { mitErlaubt: true }),
  t('Trinkjoghurt', 'trinkjoghurt', [glass], { mitErlaubt: true }),
  t('Skyr', 'skyr', yogurt, { mitErlaubt: true }),
  t('Topfen', 'topfen|magertopfen|speisetopfen|quark|magerquark|speisequark', quark),
  t('Hüttenkäse', 'hüttenkäse|cottage cheese|körniger frischkäse', [annahme('Becher', 200, 'üblicher Becher')]),
  t('Frischkäse', 'frischkäse|frischkäsezubereitung', spoon(20)),
  t('Sauerrahm', 'sauerrahm|saure sahne|creme fraiche|crème fraîche', [annahme('EL', 15, 'gehäuft; FDC 171257 nennt 12 g'), annahme('Becher', 200, 'üblicher Becher in Österreich')]),
  t('Schlagobers', 'schlagobers|schlagsahne|obers|sahne', [fdc('EL', 15, 170859, '1 tbsp'), annahme('Becher', 250, 'üblicher Becher')]),
  t('Kaffeeobers', 'kaffeeobers|kaffeesahne', [fdc('EL', 15, 170857, '1 tbsp')]),
  t('Schnittkäse', 'käse|gouda|edamer|butterkäse|tilsiter|bergkäse|raclettekäse|schnittkäse|hartkäse', sliceCheese),
  t('Emmentaler', 'emmentaler|emmentalerkäse', [fdc('Scheibe', 28, 171251, '1 slice')]),
  t('Mozzarella', 'mozzarella', [annahme('Kugel', 125, 'übliche Packung, abgetropft')]),
  t('Feta', 'feta|schafskäse|hirtenkäse', [annahme('Portion', 50, 'Viertelpackung')]),
  t('Camembert', 'camembert|brie', [fdc('Ecke', 38, 172178, '1 wedge')]),
  t('Parmesan', 'parmesan|parmigiano', [fdc('EL', 5, 171247, '1 tbsp, gerieben')]),

  // Wurst, Fleisch, Fisch
  t('Schinken', 'schinken|kochschinken|beinschinken|pressschinken|schwein kochschinken|putenschinken', [fdc('Scheibe', 28, 173864, '1 slice')]),
  t('Rohschinken', 'rohschinken|schwein rohschinken|lachsschinken|parmaschinken|prosciutto', [annahme('Scheibe', 12, 'dünn geschnitten')]),
  t('Speck', 'speck|frühstücksspeck|bacon', [fdc('Scheibe', 11.5, 168322, '1 slice, gebraten')]),
  t('Salami', 'salami', [fdc('Scheibe', 10, 172938, '1 slice')]),
  t('Extrawurst', 'extrawurst|wurst|lyoner|fleischwurst|mortadella|krakauer|aufschnitt', [annahme('Scheibe', 15, 'dünne Aufschnittscheibe')]),
  t('Frankfurter', 'frankfurter|frankfurter würstchen|frankfurter würstel|wiener würstchen|wiener würstel|würstel|würstchen|geflügel wiener würstchen', [fdc('Stück', 49, 173862, '1 hot dog'), annahme('Paar', 100, 'zwei Stück')], { konserve: true }),
  t('Bratwurst', 'bratwurst|bratwürstel', [fdc('Stück', 85, 171620, '1 link cooked')]),
  t('Käsekrainer', 'käsekrainer|debreziner', [annahme('Stück', 100, 'übliches Stück')]),
  t('Leberkäse', 'leberkäse|leberkäs|fleischkäse|stuttgarter leberkäse', [annahme('Scheibe', 100, 'Imbissscheibe, etwa fingerdick')]),
  t('Wiener Schnitzel', 'wiener schnitzel', breaded, { paniert: breaded }),
  t('Schnitzel', 'schnitzel|schwein schnitzel|kalb schnitzel|putenschnitzel|schweineschnitzel|hühnerschnitzel', meat, { cooked: meatDone, paniert: breaded }),
  t('Hühnerbrust', 'hühnerbrust|hühnerbrustfilet|hendlbrust|hähnchenbrust|hähnchenbrustfilet|hähnchen brust|hähnchen brustfilet|pute brust|putenbrust', meat, { cooked: meatDone }),
  t('Faschiertes', 'faschiertes|faschierte|hackfleisch|schwein hackfleisch|rind hackfleisch', meat, { cooked: meatDone }),
  t('Lachs', 'lachs|lachsfilet', fish, { cooked: fishDone }),
  t('Thunfisch', 'thunfisch|thunfisch im eigenen saft|thunfisch in öl', [fdc('Dose', 165, 171986, '1 can, abgetropft')], { konserve: true, nurDosenware: true }),
  t('Forelle', 'forelle|regenbogenforelle', fish, { cooked: fishDone }),
  t('Tofu', 'tofu', [annahme('Portion', 100, 'halber Block')]),

  // Beilagen und Getreide (roh und gekocht getrennt)
  t('Reis', 'reis|basmatireis|jasminreis|langkornreis|vollkornreis|wildreis', [annahme('Portion roh', 60, 'Beilage, trocken')], { cooked: [fdc('Portion gekocht', 158, 168878, '1 cup')] }),
  t('Nudeln', 'nudeln|teigwaren|spaghetti|penne|fusilli|vollkornnudeln|eiernudeln|vollkornteigwaren|eierteigwaren|dinkelnudeln', [annahme('Portion roh', 100, 'Hauptspeise, trocken')], { cooked: [annahme('Portion gekocht', 220, 'trocken 100 g, gut verdoppelt; FDC 169737 nennt je cup 105–151 g')] }),
  t('Couscous', 'couscous', [annahme('Portion roh', 60, 'Beilage, trocken')], { cooked: [fdc('Portion gekocht', 157, 169700, '1 cup, cooked')] }),
  t('Quinoa', 'quinoa', [annahme('Portion roh', 60, 'Beilage, trocken')], { cooked: [fdc('Portion gekocht', 185, 168917, '1 cup')] }),
  t('Linsen', 'linse|linsen|rote linsen', [annahme('Portion roh', 60, 'trocken')], { cooked: [annahme('Portion gekocht', 150, 'Beilage')] }),
  t('Kichererbsen', 'kichererbse|kichererbsen', side(120), { konserve: true }),
  t('Kidneybohnen', 'kidneybohnen|kidneybohne', [annahme('Dose', 250, 'abgetropft; FDC 174285 nennt 266 g')], { konserve: true }),
  t('Haferflocken', 'haferflocken|hafer flocken|hafermark', flakes, { cooked: [] }),
  t('Müsli', 'müsli|müslimischung|knuspermüsli|knuspermüslimischung|granola|früchtemüsli|müslimischung mit trockenfrüchten|müslimischung mit schokolade|knuspermüslimischung mit trockenfrüchten|knuspermüslimischung mit schokolade', [annahme('Portion', 50, 'Frühstücksportion, trocken'), annahme('EL', 12, 'gehäufter Esslöffel')]),
  t('Cornflakes', 'cornflakes|corn flakes', [fdc('Portion', 28, 174648, '1 cup')]),
  t('Leinsamen', 'leinsamen|leinsaat', [fdc('EL', 10.3, 169414, '1 tbsp, whole')]),
  t('Chiasamen', 'chiasamen|chia samen|chia', spoon(12)),
  t('Sonnenblumenkerne', 'sonnenblumenkerne|sonnenblumenkern', spoon(10)),
  t('Kürbiskerne', 'kürbiskerne|kürbiskern', spoon(10)),

  // Nüsse
  t('Nüsse', 'nüsse|nussmischung|studentenfutter', nuts()),
  t('Mandeln', 'mandel|mandeln|mandel süß', nuts(fdc('Stück', 1.2, 170567, '1 almond'))),
  t('Walnüsse', 'walnuss|walnüsse|walnusskerne', nuts()),
  t('Haselnüsse', 'haselnuss|haselnüsse', nuts()),
  t('Cashewkerne', 'cashew|cashews|cashewnuss|cashewkerne', nuts()),
  t('Erdnüsse', 'erdnuss|erdnüsse', nuts()),
  t('Pistazien', 'pistazie|pistazien', nuts()),

  // Süßes und Knabbern
  t('Schokolade', 'schokolade|milchschokolade|vollmilchschokolade|bitterschokolade|zartbitterschokolade|zartbitter|halbbitterschokolade|sahneschokolade', [
    annahme('Rippe', 20, '100-g-Tafel mit fünf Rippen zu je vier Stück'),
    annahme('Stück', 5, 'eines von 20 Stück einer 100-g-Tafel'),
    annahme('Tafel', 100, 'übliche Tafel'),
  ]),
  t('Schokoriegel', 'schokoriegel|schokoladenriegel', [annahme('Riegel', 50, 'üblicher Riegel')]),
  t('Müsliriegel', 'müsliriegel|müsli riegel', [annahme('Riegel', 25, 'üblicher Riegel')]),
  t('Kekse', 'keks|kekse|butterkeks|butterkekse', [fdc('Stück', 5, 174950, '1 cookie')]),
  t('Cookies', 'cookie|cookies|schokocookie', [fdc('Stück', 12.2, 172716, '1 cookie, average')]),
  t('Krapfen', 'krapfen|faschingskrapfen|berliner', [annahme('Stück', 70, 'üblicher Krapfen')]),
  t('Donut', 'donut|doughnut', [fdc('Stück', 54, 174990, '1 doughnut medium')]),
  t('Muffin', 'muffin', [fdc('Stück', 113, 172765, '1 medium')]),
  t('Eis', 'eis|speiseeis|vanilleeis|schokoladeneis|speiseeis vanille', [annahme('Kugel', 50, 'Kugel aus der Eisdiele')]),
  t('Kartoffelchips', 'chips|kartoffelchips', [annahme('Portion', 30, 'kleine Schüssel'), annahme('Packung', 150, 'übliche Packung')]),
  t('Salzstangen', 'salzstangen|soletti|salzbrezeln', [annahme('Portion', 30, 'kleine Handvoll')]),
  t('Popcorn', 'popcorn', [annahme('Portion', 30, 'kleine Schüssel')]),

  // Getränke
  t('Wasser', 'wasser|mineralwasser|leitungswasser|trinkwasser|sodawasser', [glass, bottle]),
  t('Fruchtsaft', 'saft|apfelsaft|orangensaft|traubensaft|multivitaminsaft|ananassaft|birnensaft|grapefruitsaft|mandarinensaft|orangennektar|apfelschorle', [glass, bottle]),
  t('Limonade', 'limonade|cola|colagetränk|eistee|almdudler', [glass, can, bottle], { mitErlaubt: true }),
  t('Energydrink', 'energydrink|energy drink|red bull', [fdc('Dose', 250, 171870, '1 serving 8.3 fl oz can')]),
  t('Kaffee', 'kaffee|filterkaffee', [annahme('Tasse', 150, 'übliche Kaffeetasse; FDC 171890 nennt für 6 fl oz 178 g')]),
  t('Tee', 'tee|schwarzer tee|grüner tee|kräutertee|früchtetee', [annahme('Tasse', 200, 'übliche Tasse')]),
  t('Bier', 'bier|pils|märzen|lagerbier|weizenbier|pilsner|radler|vollbier', [annahme('Krügerl', 500, '0,5 l'), annahme('Seidel', 300, '0,3 l, österreichisches Seidel'), annahme('Flasche', 330, 'übliche Flasche 0,33 l')]),
  t('Wein', 'wein|weißwein|rotwein|roséwein|rosewein', [annahme('Achterl', 125, '0,125 l'), annahme('Glas', 200, 'großes Weinglas')]),
  t('Schnaps', 'schnaps|wodka|vodka|whisky|rum|gin|obstler|likör|eierlikör', [annahme('Stamperl', 20, 'Schnapsglas mit 2 cl')]),
  t('Proteinpulver', 'proteinpulver|eiweißpulver|whey|whey protein', [fdc('Messlöffel', 32, 173180, '0.33 cup')]),
]
