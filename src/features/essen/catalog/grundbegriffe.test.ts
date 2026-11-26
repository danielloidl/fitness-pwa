import { beforeAll, describe, expect, it } from 'vitest'
import { loadCatalog, mapRawCatalog, searchCatalog, searchFoods } from './index'
import type { CatalogItem } from './index'
import type { Food } from '../../../types'

/** K25 für deutsche Grundbegriffe: wie „topfen“ muss auch das deutsche Wort das Grundprodukt vorn haben. */
let all: CatalogItem[]
beforeAll(async () => {
  loadCatalog.reset()
  all = await loadCatalog()
})

const names = (query: string) => searchCatalog(query, all, { limit: 5000 }).map((i) => i.name)

/** Position des ersten Treffers, der passt; Fehler, wenn keiner passt (sonst wäre ein „vor“-Vergleich leer wahr). */
function pos(list: string[], pattern: RegExp): number {
  const i = list.findIndex((n) => pattern.test(n))
  expect(i, String(pattern)).toBeGreaterThanOrEqual(0)
  return i
}

describe('echte BLS-Liste: Grundprodukt oben', () => {
  it.each<[string, string[]]>([
    [
      'quark',
      [
        'Speisequark Rahmstufe, 50 % Fett i. Tr.',
        'Speisequark Fettstufe, 40 % Fett i. Tr.',
        'Speisequark Halbfettstufe, 20 % Fett i. Tr.',
        'Speisequark Viertelfettstufe, 10 % Fett i. Tr.',
        'Speisequark Magerstufe, Magerquark < 10 % Fett i. Tr.',
      ],
    ],
    ['sahne', ['Schlagsahne mind. 36 % Fett', 'Schlagsahne mind. 30 % Fett', 'Kaffeesahne mind. 10 % Fett']],
    ['kartoffel', ['Kartoffel geschält, roh', 'Kartoffel ungeschält, roh', 'Kartoffel geschält, gekocht']],
    // roh vorn, danach verarbeitet und gegart (Reihenfolge bei gleichem Rang: kürzerer Name)
    ['tomate', ['Tomate roh', 'Tomate Pulver', 'Tomate gekocht']],
    ['hackfleisch', ['Rind Hackfleisch, roh', 'Kalb Hackfleisch, roh', 'Schwein Hackfleisch, roh']],
  ])('„%s“: ganz oben stehen %j', (query, expected) => {
    expect(names(query).slice(0, expected.length)).toEqual(expected)
  })

  it.each<[string, RegExp, RegExp]>([
    ['quark', /^Speisequark Magerstufe/, /^Quarkauflauf/],
    ['quark', /^Speisequark Magerstufe/, /^Quarkremoulade$/],
    ['quark', /^Speisequark Magerstufe/, /^Vanillequark$/],
    ['sahne', /^Schlagsahne /, /^Sahne-Eclairs/],
    ['sahne', /^Kaffeesahne /, /^Sahnekaramelle$/],
    ['kartoffel', /^Kartoffel ungeschält, gekocht$/, /^Kartoffel-Schupfnudeln/],
    ['kartoffel', /^Kartoffel geschält, roh$/, /^Kartoffelsalat/],
    ['tomate', /^Tomate roh$/, /^Tomatensauce/],
    ['hackfleisch', /^Rind Hackfleisch, roh$/, /^Hackfleisch-Kohlpudding$/],
  ])('„%s“: %s steht vor %s', (query, basic, dish) => {
    const list = names(query)
    expect(pos(list, basic)).toBeLessThan(pos(list, dish))
  })

  it('„rahm“: Sauerrahm zuerst; „Saure Sahne“ und „Schmand“ vor der Sauerrahmbutter; Schlagsahne nach dem Sauerrahm', () => {
    const list = names('rahm')
    expect(list[0]).toBe('Sauerrahm/Schmand, mind. 20 % Fett')
    const butter = pos(list, /^Sauerrahmbutter$/)
    expect(pos(list, /^Sauerrahm\/Saure Sahne/)).toBeLessThan(butter)
    expect(pos(list, /^Sauerrahm\/Schmand/)).toBeLessThan(butter)
    expect(pos(list, /^Sauerrahm\/Saure Sahne/)).toBeLessThan(pos(list, /^Schlagsahne /))
  })

  it('Wörter, mit denen die Liste selbst benennt („Rind Filet“, „Mais Mehl“, „Wein alkoholfrei“), bleiben beim Wortanfang', () => {
    expect(names('filet').slice(1, 3)).toEqual(['Rind Filet/Lende, roh', 'Kalb Filet/Lende, roh'])
    expect(names('mehl')[0]).toBe('Mehlmischung glutenfrei')
    expect(names('wein')[0]).toBe('Wein alkoholfrei')
  })

  it.each<[string, string[]]>([
    // „Cola-Misch-Getränk“ ist ein Misch-Getränk: hinter den Colagetränken
    ['cola', ['Colagetränk koffeinfrei', 'Colagetränk koffeinhaltig', 'Cola-Misch-Getränk Orange']],
    // „Soja-Bolognese“ und „Soja-Streichwurstalternative“ stehen hinter Bohne, Öl und Mehl
    ['soja', ['Sojabohne unreif (Edamame) roh', 'Sojabohnensprossen/Sojabohnenkeimlinge, roh', 'Sojaöl']],
  ])('Bindestrich-Namen („%s“): ganz oben stehen %j', (query, expected) => {
    expect(names(query).slice(0, expected.length)).toEqual(expected)
  })

  it.each<[string, string, string]>([
    ['tomate', 'Tomate gedünstet', 'Tomaten gedünstet (mit Fett und Salz)'],
    ['kartoffel', 'Kartoffel geschält, gebraten ohne Fett (Pfanne)', 'Kartoffeln geschält, roh gebraten'],
  ])('„%s“: der schlichte gegarte Eintrag „%s“ steht vor der X/Y-Variante „%s“', (query, plain, variant) => {
    const list = names(query)
    expect(list).toContain(plain)
    expect(list).toContain(variant)
    expect(list.indexOf(plain)).toBeLessThan(list.indexOf(variant))
  })

  it('„hühnerbrühe“ (selbst X/Y) beim Namen gesucht: ohne Abzug an erster Stelle', () => {
    expect(names('hühnerbrühe')[0]).toBe('Hühnerbrühe')
  })

  it('wer eine zubereitete Speise beim Namen sucht, bekommt sie ohne Abzug', () => {
    expect(names('vanillequark')[0]).toBe('Vanillequark')
    expect(names('quarkremoulade')[0]).toBe('Quarkremoulade')
  })
})

const mk = (name: string, extra: Partial<CatalogItem> = {}): CatalogItem => ({ name, kcal: 1, protein: 0, carbs: 0, fat: 0, ...extra })
const order = (query: string, list: CatalogItem[]) => searchCatalog(query, list).map((i) => i.name)

describe('Rangregeln für Grundbegriffe (kleine Listen)', () => {
  it('heißt kein Produkt das Wort selbst: die Sorte („Speisequark“) steht vor dem Wort, das nur damit beginnt („Quarkbrei“)', () => {
    // die Sorte steht vorn, obwohl ihr Name länger ist
    expect(order('quark', [mk('Quarkbrei'), mk('Speisequark in langer Fassung')])).toEqual(['Speisequark in langer Fassung', 'Quarkbrei'])
  })

  it('eine Sorte, die ein Gericht ist („mit“), bekommt trotzdem den Abzug', () => {
    expect(order('quark', [mk('Quarkbrei'), mk('Speisequark mit langem Zusatz')])).toEqual(['Quarkbrei', 'Speisequark mit langem Zusatz'])
  })

  it('ein Name, der wirklich mit dem Wort beginnt, bleibt vor dem Grundwort', () => {
    // zubereitete Speise, aber beim Namen genannt: ohne Abzug, und trotz längeren Namens vorn
    expect(order('quark', [mk('Speisequark'), mk('Quark nach langer Art', { dish: true })])).toEqual(['Quark nach langer Art', 'Speisequark'])
  })

  it('Mehrzahl des Grundworts zählt', () => {
    expect(order('birne', [mk('Birnebrei'), mk('Kochbirnen, lange Fassung')])).toEqual(['Kochbirnen, lange Fassung', 'Birnebrei'])
  })

  it('heißt ein Grundprodukt das Wort selbst, zählt das Grundwort nicht', () => {
    expect(order('wein', [mk('Portwein'), mk('Weinessig'), mk('Wein alkoholfrei')])).toEqual(['Wein alkoholfrei', 'Weinessig', 'Portwein'])
  })

  it.each<[number, string]>([
    [2, 'Doppelfilet'], // zwei „… Filet“ reichen nicht: das Grundwort zählt
    [3, 'Filetsteak'], // drei: die Liste benennt selbst, Wortanfang gewinnt
  ])('%i Grundprodukte mit dem Wort mitten im Namen → vorn steht „%s“', (count, first) => {
    const named = ['Rind Filet', 'Kalb Filet', 'Schaf Filet'].slice(0, count).map((n) => mk(n))
    expect(order('filet', [mk('Filetsteak'), mk('Doppelfilet'), ...named])[0]).toBe(first)
  })

  // Jeder Eintrag beginnt mit dem Wort; zählte er als „heißt selbst so“, stünde „Sahnebonbon“ vor „Schlagsahne“
  it.each<[string, CatalogItem]>([
    ['ein Gericht nach Namensmerkmal („mit“)', mk('Sahne mit Zucker')],
    ['eine zubereitete Speise laut Schlüssel', mk('Sahne Art', { dish: true })],
    ['ein Bindestrich-Wort', mk('Sahne-Eis')],
  ])('%s zählt nicht als „die Liste benennt das Wort selbst“', (_, other) => {
    const list = order('sahne', [mk('Sahnebonbon'), mk('Schlagsahne'), other])
    expect(list.indexOf('Schlagsahne')).toBeLessThan(list.indexOf('Sahnebonbon'))
  })

  it('ein schlichter Eintrag „Sahne …“ zählt: dann bleibt es beim Wortanfang', () => {
    const list = order('sahne', [mk('Sahnebonbon'), mk('Schlagsahne'), mk('Sahne pur')])
    expect(list).toEqual(['Sahne pur', 'Sahnebonbon', 'Schlagsahne'])
  })

  it('mit Bindestrich ist das Wort nur Bestimmungswort: wie ein Wortanfang, nicht wie das ganze Wort', () => {
    // ohne die Regel stünde „Reis-Waffelbruch“ (ganzes Wort) vor dem kürzeren „Reisflocke“
    expect(order('reis', [mk('Reis roh'), mk('Reis-Knäckebrot'), mk('Reisflocke')])).toEqual(['Reis roh', 'Reisflocke', 'Reis-Knäckebrot'])
  })

  it.each<[string[]]>([[['Müsli-Mix', 'Müsli bunt']], [['Müsli bunt', 'Müsli-Mix']]])(
    'eigene Lebensmittel kennen keine Bindestrich-Regel: %j → der kürzere Name „Müsli-Mix“ bleibt vorn',
    (list) => {
      const own = list.map((name, i): Food => ({ id: i + 1, name, kcal: 1, protein: 1, carbs: 1, fat: 1 }))
      expect(searchFoods('müsli', own, []).map((h) => (h.kind === 'own' ? h.food.name : h.item.name))).toEqual(['Müsli-Mix', 'Müsli bunt'])
      // dieselben Namen als Katalog: dort gilt die Regel
      expect(order('müsli', list.map((n) => mk(n)))).toEqual(['Müsli bunt', 'Müsli-Mix'])
    },
  )

  it('zu kurze Wörter und zu kurze Vorsilben sind kein Grundwort („Schwein“, „Brei“)', () => {
    expect(order('wein', [mk('Weinbeere'), mk('Schwein')])).toEqual(['Weinbeere', 'Schwein'])
    expect(order('rei', [mk('Reibekäse'), mk('Hirsebrei')])).toEqual(['Reibekäse', 'Hirsebrei'])
  })

  it('zubereitete Speise: Abzug, außer der Name beginnt mit genau dem gesuchten Wort', () => {
    expect(order('grieß', [mk('Grießspeise Art', { dish: true }), mk('Mais Grieß fein gemahlen')])).toEqual(['Mais Grieß fein gemahlen', 'Grießspeise Art'])
    expect(order('rösti', [mk('Kartoffel Rösti'), mk('Rösti Berner Art', { dish: true })])).toEqual(['Rösti Berner Art', 'Kartoffel Rösti'])
  })

  it.each<[string, boolean]>([
    ['X347350', true],
    ['Y881153', true],
    ['M713100', false],
    ['D540400', false],
  ])('BLS-Schlüssel %s: zubereitete Speise = %s', (i, dish) => {
    const [item] = mapRawCatalog([{ i, n: 'Etwas', k: 1, p: 1, c: 1, f: 1 }])
    expect(item!.dish === true).toBe(dish)
  })
})
