import { beforeAll, describe, expect, it } from 'vitest'
import raw from '../../../data/bls/bls-lebensmittel.json'
import type { Food } from '../../../types'
import { dishMarkers } from './gerichte'
import { foodUsage, loadCatalog, orderFoodsByUsage, searchCatalog, searchFoods } from './index'
import type { CatalogItem, UsageEntry } from './index'

/** K25: Grundprodukte vor zusammengesetzten Gerichten (echte BLS-Liste), eigene Lebensmittel nach Nutzung. */
let all: CatalogItem[]
beforeAll(async () => {
  loadCatalog.reset()
  all = await loadCatalog()
})

const names = (query: string, limit = 5000) => searchCatalog(query, all, { limit }).map((i) => i.name)

/** Position des ersten Treffers, der passt; Fehler, wenn keiner passt (sonst wäre ein „vor“-Vergleich leer wahr). */
function pos(list: string[], pattern: RegExp): number {
  const i = list.findIndex((n) => pattern.test(n))
  expect(i, String(pattern)).toBeGreaterThanOrEqual(0)
  return i
}

describe('K25: Grundprodukt vor Gericht (echte BLS-Liste)', () => {
  it.each<[string, RegExp, RegExp]>([
    ['topfen', /^Speisequark .*stufe/, /^Quarkauflauf/],
    ['topfen', /^Speisequark Magerstufe/, /^Quarkstrudel/],
    ['apfel', /^Apfel roh$/, /^Apfelstrudel/],
    ['faschiertes', /^Rind Hackfleisch, roh$/, /^Hackfleisch-Kohlpudding$/],
    ['haferflocken', /^Hafer Flocken$/, /plätzchen/],
    ['joghurt', /^Joghurt mild/, /^Joghurt-Dip$/],
    ['erdäpfel', /^Kartoffel geschält, roh$/, /^Kartoffel-Gemüse-Kuchen$/],
    ['banane', /^Banane roh$/, /^Bananenquark$/],
  ])('„%s“: %s steht vor %s', (query, basic, dish) => {
    const list = names(query)
    expect(pos(list, basic)).toBeLessThan(pos(list, dish))
  })

  it.each<[string, RegExp]>([
    ['topfen', /^Speisequark .*stufe/],
    ['apfel', /^Apfel roh$/],
    ['banane', /^Banane roh$/],
    ['kartoffel', /^Kartoffel geschält, roh$/],
    ['tomate', /^Tomate roh$/],
    ['gurke', /^Gurke roh$/],
    ['lachs', /^Lachs roh$/],
    ['reis', /^Reis poliert, roh$/],
    ['ei', /^Hühnerei roh$/],
    ['Eier', /^Hühnerei roh$/],
    ['faschiertes', /^Rind Hackfleisch, roh$/],
    ['haferflocken', /^Hafer Flocken$/],
  ])('„%s“: ganz oben steht %s', (query, expected) => {
    expect(names(query)[0]).toMatch(expected)
  })

  it('„topfen“: die ersten fünf Treffer sind die fünf Speisequark-Fettstufen', () => {
    expect(names('topfen', 5).filter((n) => /^Speisequark \S*stufe,/.test(n))).toHaveLength(5)
  })

  it.each<[string, RegExp]>([
    ['apfelstrudel', /^Apfelstrudel/],
    ['kartoffelsalat', /^Kartoffelsalat/],
    ['semmelknödel', /^Semmelknödel$/],
    ['quarkauflauf', /^Quarkauflauf/],
  ])('wer das Gericht sucht („%s“), bekommt es ohne Abzug oben', (query, expected) => {
    expect(names(query)[0]).toMatch(expected)
  })

  it('das gesuchte Merkmal zählt nicht als Gericht: „kartoffelsalat“ stellt den Salat nicht hinter Beiwerk', () => {
    const list = ['Kartoffelsalatgewürz', 'Kartoffelsalat'].map((name) => ({ name, kcal: 1, protein: 0, carbs: 0, fat: 0 }))
    expect(searchCatalog('kartoffelsalat', list).map((i) => i.name)).toEqual(['Kartoffelsalat', 'Kartoffelsalatgewürz'])
  })

  it('der Abzug ändert nur die Reihenfolge: Gerichte bleiben auffindbar', () => {
    expect(names('topfen').filter((n) => n.startsWith('Quarkauflauf')).length).toBeGreaterThan(0)
  })

  const mk = (name: string): CatalogItem => ({ name, kcal: 1, protein: 0, carbs: 0, fat: 0 })
  const order = (query: string, list: string[]) => searchCatalog(query, list.map(mk)).map((i) => i.name)

  it('„roh“ zieht kein Gericht nach vorne', () => {
    expect(order('knödel', ['Knödel roh', 'Knödel'])).toEqual(['Knödel', 'Knödel roh'])
  })

  it('Gerichtsmerkmale achten auf Wortgrenzen („Salatgurke“, „Creme fraiche“ sind keine Gerichte)', () => {
    // Das Gericht ist jeweils der kürzere Name und stünde ohne Abzug vorne
    expect(order('x', ['x Gurke Salatgurke', 'x Gurkensalat'])).toEqual(['x Gurke Salatgurke', 'x Gurkensalat'])
    expect(order('x', ['x Creme fraiche pur', 'x Vanillecreme'])).toEqual(['x Creme fraiche pur', 'x Vanillecreme'])
  })
})

describe('K25: Gerichtsmerkmale nach ganzen Wörtern (Namen der echten Liste)', () => {
  const inListe = (name: string) => {
    expect(all.map((i) => i.name)).toContain(name)
    return name
  }

  it.each([
    'Rotkohlgemüse (küchenfertig) Konserve',
    'Sojasauce/Sojasoße',
    'Kalbsleberwurst',
    'Feldsalat/Rapunzel, roh',
    'Kopfsalat roh',
    'Sauerrahm/Creme fraiche, 30 % Fett',
    'Speisequark Magerstufe, Magerquark < 10 % Fett i. Tr.',
  ])('kein Gericht: %s', (name) => {
    expect(dishMarkers(inListe(name))).toEqual([])
  })

  it.each([
    'Quarkstrudel (Strudelteig)',
    'Quark-Mokka-Creme',
    'Tomatensauce aus Tomatenmark',
    'Kartoffelsalat mit Mayonnaise',
    'Hackfleisch-Kohlpudding',
    'Semmelknödel',
    'Joghurt-Dip',
    'Käse-Schinken-Hörnchen (Quark-Öl-Teig)',
  ])('Gericht: %s', (name) => {
    expect(dishMarkers(inListe(name)).length).toBeGreaterThan(0)
  })

  it('„leber“ wertet Leberwurst nicht ab; „soja“ wertet Sojasauce nicht ab', () => {
    const mk = (name: string): CatalogItem => ({ name, kcal: 1, protein: 0, carbs: 0, fat: 0 })
    const order = (q: string, list: string[]) => searchCatalog(q, list.map(mk)).map((i) => i.name)
    // gleiche Wortgüte: ohne Abzug gewinnt der kürzere Name
    expect(order('leber', ['Leberwurst', 'Leberspezialität'])).toEqual(['Leberwurst', 'Leberspezialität'])
    expect(order('soja', ['Sojasauce', 'Sojaspezialität'])).toEqual(['Sojasauce', 'Sojaspezialität'])
  })

  it('der Abzug ist genau 3 Güte-Stufen', () => {
    const mk = (name: string): CatalogItem => ({ name, kcal: 1, protein: 0, carbs: 0, fat: 0 })
    // Güten ohne Abzug: Apfelkuchen 1 (+ Abzug), „Roter Apfelsaftgetränk“ 3, „Bananensplitter-Bratapfel“ 4
    const list = [mk('Bananensplitter-Bratapfel'), mk('Apfelkuchen'), mk('Roter Apfelsaftgetränk')]
    // nur bei 3: Apfelkuchen = 4, also nach Güte 3 und (kürzer) vor Güte 4
    expect(searchCatalog('apfel', list).map((i) => i.name)).toEqual(['Roter Apfelsaftgetränk', 'Apfelkuchen', 'Bananensplitter-Bratapfel'])
  })
})

describe('K25: eigene Lebensmittel werden nicht als Gericht abgewertet', () => {
  const food = (id: number, name: string): Food => ({ id, name, kcal: 1, protein: 1, carbs: 1, fat: 1 })
  const own = (query: string, foods: Food[]) =>
    searchFoods(query, foods, []).map((h) => (h.kind === 'own' ? h.food.name : ''))

  it('„apfel“: das eigene „Apfelmus mit Zimt“ bleibt vorn', () => {
    expect(own('apfel', [food(1, 'Apfelschnitze, getrocknet'), food(2, 'Apfelmus mit Zimt')])).toEqual(['Apfelmus mit Zimt', 'Apfelschnitze, getrocknet'])
  })

  it('auch kein „roh“-Vorrang: bei eigenen zählt Güte und Länge', () => {
    expect(own('apfel', [food(1, 'Apfel mit Haut roh'), food(2, 'Apfel Mus')])).toEqual(['Apfel Mus', 'Apfel mit Haut roh'])
  })
})

describe('K25: eigene Lebensmittel nach Nutzung', () => {
  const DAY = 24 * 60 * 60 * 1000
  const NOW = 1_700_000_000_000
  const food = (id: number, name: string): Food => ({ id, name, kcal: 1, protein: 1, carbs: 1, fat: 1 })
  const used = (foodId: number, daysAgo: number): UsageEntry => ({ foodId, createdAt: NOW - daysAgo * DAY })
  const foods = [food(1, 'Zwieback'), food(2, 'Apfel'), food(3, 'Müsli'), food(4, 'Banane'), food(5, 'Öl')]
  const ordered = (entries: UsageEntry[]) => orderFoodsByUsage(foods, entries).map((f) => f.name)

  it('ohne Einträge alphabetisch (deutsch)', () => {
    expect(ordered([])).toEqual(['Apfel', 'Banane', 'Müsli', 'Öl', 'Zwieback'])
  })

  it('zuletzt benutzte zuerst, nie benutzte danach alphabetisch', () => {
    expect(ordered([used(1, 0), used(3, 2)])).toEqual(['Zwieback', 'Müsli', 'Apfel', 'Banane', 'Öl'])
  })

  it('häufig benutzte vor einmal etwas später benutzten', () => {
    expect(ordered([used(1, 0), used(3, 1), used(3, 2), used(3, 3)]).slice(0, 2)).toEqual(['Müsli', 'Zwieback'])
  })

  it('alte Häufigkeit verblasst: heute benutzt schlägt dreimal vor zwei Monaten', () => {
    expect(ordered([used(1, 0), used(3, 60), used(3, 61), used(3, 62)]).slice(0, 2)).toEqual(['Zwieback', 'Müsli'])
  })

  it.each<[number, string]>([
    [14, 'Müsli'], // dreimal halbes Gewicht = 1,5: mehr als einmal heute
    [28, 'Zwieback'], // dreimal ein Viertel = 0,75: weniger als einmal heute
  ])('alt und häufig gegen neu und selten: dreimal vor %i Tagen, einmal heute → zuerst %s', (daysAgo, first) => {
    expect(ordered([used(1, 0), used(3, daysAgo), used(3, daysAgo), used(3, daysAgo)])[0]).toBe(first)
  })

  it('foodUsage: Anzahl, letzte Benutzung und Halbwertszeit 14 Tage', () => {
    const u = foodUsage([used(1, 14), used(1, 0), used(2, 28)])
    expect(u.get(1)).toEqual({ count: 2, lastUsed: NOW, weight: 1.5 })
    expect(u.get(2)).toEqual({ count: 1, lastUsed: NOW - 28 * DAY, weight: 0.25 })
    expect(u.get(3)).toBeUndefined()
  })

  it('gleiches Gewicht: die neuere Benutzung zuerst', () => {
    // Banane: einmal heute (1); Müsli: zweimal vor 14 Tagen (0,5 + 0,5), stünde alphabetisch nach Banane
    expect(ordered([used(3, 0), used(4, 14), used(4, 14)]).slice(0, 2)).toEqual(['Müsli', 'Banane'])
  })

  it('verändert die Eingabeliste nicht; Einträge unbekannter Lebensmittel stören nicht', () => {
    const before = foods.map((f) => f.name)
    expect(ordered([used(99, 0), used(5, 1)])[0]).toBe('Öl')
    expect(foods.map((f) => f.name)).toEqual(before)
  })

  it.each(['', '   '])('searchFoods mit leerer Suche %j und Einträgen: Nutzungsreihenfolge, kein Katalog', (query) => {
    const hits = searchFoods(query, foods, all, { entries: [used(1, 0), used(4, 5)] })
    expect(hits.map((h) => (h.kind === 'own' ? h.food.name : 'Katalog'))).toEqual(['Zwieback', 'Banane', 'Apfel', 'Müsli', 'Öl'])
  })

  it('FoodEntry aus der Datenschicht passt ohne Umformen', () => {
    const entry = { id: 1, date: '2026-11-25', foodId: 5, amountG: 10, createdAt: NOW }
    expect(orderFoodsByUsage(foods, [entry])[0]?.name).toBe('Öl')
  })
})

describe('Nacharbeit L2 (M2): erster Platz, Blattsalate, Datensatz-Treue', () => {
  it.each([
    ['topfen', 'Speisequark Rahmstufe, 50 % Fett i. Tr.'],
    ['rahm', 'Sauerrahm/Schmand, mind. 20 % Fett'],
    ['palatschinke', 'Pfannkuchen/Eierkuchen, ungesüßt, mit Milch 1,5 % Fett, gebraten'],
    ['palatschinken', 'Pfannkuchen/Eierkuchen, ungesüßt, mit Milch 1,5 % Fett, gebraten'],
    ['romana', 'Römischer Salat/Romanasalat, roh'],
  ])('„%s“: Platz 1 ist „%s“', (query, expected) => {
    expect(names(query)[0]).toBe(expected)
  })

  it('„rahm“: erst Sauerrahm, danach Schlagsahne, erst dann sonstige Sahne', () => {
    const list = names('rahm')
    const schlagsahne = pos(list, /^Schlagsahne /)
    const sauerrahm = list.filter((n) => n.startsWith('Sauerrahm/'))
    expect(sauerrahm.length).toBeGreaterThanOrEqual(4)
    expect(Math.max(...sauerrahm.map((n) => list.indexOf(n)))).toBeLessThan(schlagsahne)
    expect(schlagsahne).toBeLessThan(pos(list, /^Sahne-/))
  })

  it('„rahm“: Schlagsahne ist näher dran als sonstige Sahne, auch bei längerem Namen', () => {
    const items = ['Sahne', 'Schlagsahne', 'Sauerrahm'].map((name) => ({ name, kcal: 1, protein: 0, carbs: 0, fat: 0 }))
    expect(searchCatalog('rahm', items).map((i) => i.name)).toEqual(['Sauerrahm', 'Schlagsahne', 'Sahne'])
  })

  it('„topfen“: alle fünf Speisequark-Stufen stehen vor dem ersten Topfenstrudel (Quarkstrudel)', () => {
    const list = names('topfen')
    const stages = list.filter((n) => /^Speisequark \S*stufe,/.test(n))
    expect(stages).toHaveLength(5)
    expect(Math.max(...stages.map((n) => list.indexOf(n)))).toBeLessThan(pos(list, /^Quarkstrudel/))
  })

  it('„topfen“: auch ein Quark mit dem Begriff weiter hinten steht vor dem Strudel (nur durch den Gerichts-Abzug)', () => {
    const items = ['Quarkstrudel', 'Frischer Quark'].map((name) => ({ name, kcal: 1, protein: 0, carbs: 0, fat: 0 }))
    expect(searchCatalog('topfen', items).map((i) => i.name)).toEqual(['Frischer Quark', 'Quarkstrudel'])
  })

  it.each([
    ['feldsalat', 'Feldsalat/Rapunzel, roh'],
    ['eisberg', 'Eisbergsalat roh'],
    ['endivie', 'Endivie/Escariol, roh'],
    ['kopfsalat', 'Kopfsalat roh'],
    ['rucola', 'Rucola roh'],
  ])('Blattsalat „%s“: „%s“ ist kein Gericht und steht oben', (query, name) => {
    expect(dishMarkers(name)).toEqual([])
    expect(names(query)[0]).toBe(name)
  })

  it('Blattsalat mit „Salat“ als eigenem Wort ist kein Gericht', () => {
    expect(dishMarkers('Römischer Salat/Romanasalat, roh')).toEqual([])
  })

  it.each(['Gurkensalat', 'Salat aus Eierteigwaren', 'Kopfsalat mit Dressing', 'Griechischer Salat'])('„%s“ bleibt ein Gericht', (name) => {
    expect(dishMarkers(name).length).toBeGreaterThan(0)
  })

  it('jeder Treffer entspricht einem Datensatz der Quelle: Name und Nährwerte unverändert', () => {
    const source = new Set(
      (raw as { n: string; k: number; p: number; c: number; f: number }[]).map((r) => JSON.stringify([r.n.trim(), r.k, r.p, r.c, r.f])),
    )
    expect(source.size).toBeGreaterThan(7000)
    for (const query of ['topfen', 'rahm', 'palatschinke', 'romana', 'erdäpfel', 'paradeiser', 'faschiertes', 'marillen', 'tb topfen', 'obers']) {
      const hits = searchCatalog(query, all)
      expect(hits.length, query).toBeGreaterThan(0)
      const foreign = hits.filter((h) => !source.has(JSON.stringify([h.name, h.kcal, h.protein, h.carbs, h.fat])))
      expect(foreign, query).toEqual([])
    }
  })
})
