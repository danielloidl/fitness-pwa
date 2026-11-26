import { beforeAll, describe, expect, it } from 'vitest'
import type { Food } from '../../../types'
import { loadCatalog, normalize, searchCatalog, searchFoods } from './index'
import type { CatalogItem } from './index'
import { SYNONYME, expandTerm } from './synonyme'

/**
 * Alle Tests laufen gegen die ECHTE BLS-Liste. N = 10: so viele Treffer sieht man im Suchblatt auf dem iPhone mit
 * höchstens einmal Wischen; ein Begriff gilt nur als gefunden, wenn die deutsche Entsprechung darunter ist.
 */
const N = 10

let all: CatalogItem[]
beforeAll(async () => {
  loadCatalog.reset()
  all = await loadCatalog()
})

const top = (query: string, limit = N) => searchCatalog(query, all, { limit }).map((i) => i.name)

/** Suchbegriff → Muster, das der erste oder ein früher Treffer erfüllen muss. */
const BEGRIFFE: [string, RegExp][] = [
  ['Topfen', /^Speisequark .*stufe/],
  ['Speisetopfen', /^Speisequark .*stufe/],
  ['Magertopfen', /^Speisequark Magerstufe/],
  ['Paradeiser', /^Tomate roh$/],
  ['Paradeis', /^Tomate roh$/],
  ['Erdäpfel', /^Kartoffel geschält, roh$/],
  ['Erdapfel', /^Kartoffel geschält, roh$/],
  ['Schlagobers', /^Schlagsahne mind\. \d+ % Fett$/],
  ['Kaffeeobers', /^Kaffeesahne /],
  ['Obers', /^Schlagsahne mind\. \d+ % Fett$/],
  ['Sauerrahm', /^Sauerrahm\/Saure Sahne/],
  ['Faschiertes', /Hackfleisch.*, roh$/],
  ['faschiert', /Hackfleisch/],
  ['Semmel', /^Weizenbrötchen$/],
  ['Semmeln', /^Weizenbrötchen$/],
  ['Marille', /^Aprikose roh$/],
  ['Marillen', /^Aprikose roh$/],
  ['Karfiol', /^Blumenkohl roh$/],
  ['Kren', /^Meerrettich roh$/],
  ['Fisolen', /^Grüne Bohnen /],
  ['Eierschwammerl', /^Pfifferling roh$/],
  ['Schwammerl', /^Mischpilze roh$/],
  ['Zwetschke', /^Zwetschge roh$/],
  ['Zwetschken', /^Pflaume roh$/],
  ['Ribisel', /^Johannisbeere rot, roh$/],
  ['Melanzani', /^Aubergine roh$/],
  ['Vogerlsalat', /^Feldsalat\/Rapunzel, roh$/],
  ['Häuptelsalat', /^Kopfsalat roh$/],
  ['Kukuruz', /^Mais roh$/],
  ['Germ', /^Backhefe frisch/],
  ['Kohlsprossen', /^Rosenkohl roh$/],
  ['Kletzen', /^Birne getrocknet$/],
  ['Powidl', /^Pflaumenmus$/],
  ['Rote Rübe', /^Rote Rübe\/Rote Bete, roh$/],
  ['Rote Rüben', /^Rote Rübe\/Rote Bete, roh$/],
  ['Stelze', /^Schweinshaxe /],
  ['Beiried', /^Rind Roastbeef \(Rücken\) roh$/],
  ['Lungenbraten', /^Rind Filet\/Lende, roh$/],
  ['Rahm', /^Sauerrahm\/Saure Sahne/],
  ['Hendl', /^Hähnchen Brust, ohne Haut, roh$/],
  ['Palatschinke', /^Pfannkuchen\/Eierkuchen, ungesüßt/],
  ['Palatschinken', /^Pfannkuchen\/Eierkuchen, ungesüßt/],
  ['Schwarzbeeren', /^Heidelbeere roh$/],
  ['Schwarzbeere', /^Heidelbeere roh$/],
  ['Kipferl', /^Hörnchen \(Blätterteig\)$/],
  ['Weckerl', /^Weizenbrötchen$/],
  ['Brösel', /^Paniermehl\/Semmelbrösel/],
  ['Ringlotte', /^Reineclaude/],
  ['Kohl', /^Wirsing roh$/],
  // Beugungsformen
  ['Roten Rüben', /^Rote Rübe\/Rote Bete, roh$/],
  ['Kletze', /^Birne getrocknet$/],
  ['Kohlsprosse', /^Rosenkohl roh$/],
  ['Stelzen', /^Schweinshaxe /],
]

describe('K24: österreichische Begriffe (echte BLS-Liste)', () => {
  it.each(BEGRIFFE)(`„%s“ findet die deutsche Entsprechung unter den ersten ${N}`, (query, expected) => {
    expect(top(query)).toEqual(expect.arrayContaining([expect.stringMatching(expected)]))
  })

  it('jede österreichische Form der Liste ist oben geprüft (neue Einträge brauchen einen Test)', () => {
    const geprueft = new Set(BEGRIFFE.map(([q]) => normalize(q)))
    // Beugungsformen derselben Wortgruppe sind durch eine geprüfte Form mit abgedeckt
    const ungeprueft = SYNONYME.filter((s) => !s.at.some((at) => geprueft.has(normalize(at)))).map((s) => s.at[0])
    expect(ungeprueft).toEqual([])
  })

  it('jedes deutsche Ziel steht wirklich in der Liste (nichts erfunden)', () => {
    const namen = all.map((i) => ` ${normalize(i.name)} `)
    const ziele = SYNONYME.flatMap((s) => [...s.de, ...(s.auch ?? [])])
    expect(ziele.filter((z) => !namen.some((n) => n.includes(normalize(z))))).toEqual([])
  })

  it.each([
    ['Topfen', /^Speisequark /],
    ['Obers', /^Schlagsahne /],
    ['Germ', /^Backhefe /],
  ])('„%s“: das Grundprodukt steht ganz oben, vor dem Oberbegriff', (query, expected) => {
    expect(top(query)[0]).toMatch(expected)
  })

  it.each(['Erdäpfel', 'ERDÄPFEL', 'erdaepfel', 'Erdapfel'])('Schreibweise %j liefert dasselbe', (query) => {
    expect(top(query)).toEqual(top('erdäpfel'))
    expect(top(query)).toContain('Kartoffel geschält, roh')
  })

  it.each([
    ['obers', /Oberschale|Oberschenkel/],
    ['germ', /Magermilch|Germain|Pilgermuschel/],
  ])('zufällige Wortteile („%s“) stehen hinter allen Treffern der Entsprechung', (query, noise) => {
    const hits = top(query, 10_000)
    // Namen, die mit der Entsprechung beginnen (spätere Wortteil-Treffer sind selbst nachrangig)
    const entsprechung = query === 'obers' ? /^(Schlag)?[Ss]ahne/ : /^(Back)?[Hh]efe/
    const ersteStoerung = hits.findIndex((n) => noise.test(n) && !entsprechung.test(n))
    const letzteEntsprechung = hits.reduce((last, n, i) => (entsprechung.test(n) && !noise.test(n) ? i : last), -1)
    expect(ersteStoerung).toBeGreaterThanOrEqual(0) // Vorbedingung: es gibt solche Namen überhaupt
    expect(letzteEntsprechung).toBeGreaterThanOrEqual(0)
    expect(letzteEntsprechung).toBeLessThan(ersteStoerung)
  })

  it.each([
    ['Topfenstrudel', /^Quarkstrudel/],
    ['Paradeisersauce', /^Tomatensauce/],
    ['Paradeisersalat', /^Tomatensalat/],
    ['Erdäpfelsalat', /^Kartoffelsalat/],
    ['Fisolensalat', /^Grüne-Bohnen-Salat/],
    ['Ribiselsaft', /^Johannisbeersaft/],
  ])('Zusammensetzung „%s“ findet über den Wortteil', (query, expected) => {
    expect(top(query)[0]).toMatch(expected)
  })

  it('Zusammensetzung ohne passendes Gericht („Topfenknödel“) zeigt wenigstens den Grundstoff', () => {
    expect(top('Topfenknödel')[0]).toMatch(/^Speisequark /)
  })

  it('deutsche Zusammensetzungen, die es gibt, werden nicht verfälscht („Semmelknödel“, „Germknödel“)', () => {
    expect(top('Semmelknödel')[0]).toBe('Semmelknödel')
    expect(top('Germknödel')).toEqual(['Germknödel'])
  })

  it('Synonym plus weiteres Wort: beide müssen passen und stehen vorne', () => {
    expect(top('Erdäpfel gekocht')[0]).toBe('Kartoffel geschält, gekocht')
    expect(top('Topfen Magerstufe')[0]).toMatch(/^Speisequark Magerstufe/)
  })

  it('die Synonyme stehen nicht in den Daten: 7.090 Einträge, kein österreichischer Begriff als neues Wort im Namen', () => {
    expect(all).toHaveLength(7090)
    // Diese Formen verwendet die BLS selbst („Sauerrahm“, „Rote Rübe“, „Semmelknödel“, „Germknödel“, „…kipferl“, „…brösel“, „…rahm…“, „Backhendl“)
    const inDerQuelle = ['Sauerrahm', 'Semmel', 'Germ', 'Rote Rübe', 'Rahm'].map(normalize)
    const woerter = all.map((i) => ` ${normalize(i.name)} `)
    const gefunden = SYNONYME.flatMap((s) => s.at)
      .map(normalize)
      .filter((form) => !inDerQuelle.includes(form) && woerter.some((n) => n.includes(` ${form} `)))
    expect(gefunden).toEqual([])
  })

  it.each<[string, RegExp]>([
    ['Sauerrahmdressing', /^Saure-Sahne-Dressing/],
    ['Stelzenfleisch', /^(Eisbein|Schweinshaxe)/],
    ['Beiriedschnitte', /^Rind Roastbeef/],
    ['Lungenbratenmedaillons', /^Rinderfiletmedaillons/],
    ['Roten Rübensalat', /^Rote-Bete-Salat/],
    ['Hendlbrust', /^Hähnchen Brust/],
  ])('Stamm bzw. Beugung: „%s“', (query, expected) => {
    expect(top(query)[0]).toMatch(expected)
  })

  it('jeder Wortstamm findet etwas, auch wenn der Rest der Zusammensetzung unbekannt ist', () => {
    const leer = SYNONYME.filter((s) => !s.nurGanzesWort && s.at[0] !== 'Kletze')
      .map((s) => s.at[0]!)
      .filter((at) => top(`${at}xyzqq`).length === 0)
    expect(leer).toEqual([])
  })

  it('„Kohl“ meint Wirsing, lässt aber Kohlrabi und Rotkohl in Ruhe', () => {
    expect(top('kohl')[0]).toBe('Wirsing roh')
    expect(top('kohl', 100)).toContain('Kohlrabi roh')
    expect(top('kohlrabi')[0]).toBe('Kohlrabi roh')
    expect(top('kohlrabi', 100).filter((n) => n.includes('Wirsing'))).toEqual([])
    expect(top('rotkohl', 100).filter((n) => n.includes('Wirsing'))).toEqual([])
    expect(expandTerm('kohlrabi')).toBeNull()
  })

  it('„Grammeln“ gibt es in der Liste nicht und wird nicht erfunden', () => {
    expect(top('Grammeln')).toEqual([])
    expect(all.filter((i) => /grammel|griebe/i.test(i.name))).toEqual([])
  })

  it('Synonyme gelten auch für eigene Lebensmittel', () => {
    const own: Food[] = [{ id: 1, name: 'Mein Speisequark', kcal: 1, protein: 1, carbs: 1, fat: 1 }]
    expect(searchFoods('topfen', own, all)[0]).toEqual({ kind: 'own', food: own[0] })
  })

  it('expandTerm: kurze Reste und fremde Wörter sind keine Synonyme', () => {
    expect(expandTerm('kre')).toBeNull()
    expect(expandTerm('krenx')).toBeNull()
    expect(expandTerm('apfel')).toBeNull()
  })
})

describe('K24: unvollständige Treffer (echte BLS-Liste)', () => {
  it('„tb topfen“ findet Speisequark, obwohl „tb“ in keinem davon vorkommt', () => {
    expect(top('tb topfen')[0]).toMatch(/^Speisequark /)
  })

  it('„apfel roh“: Einträge mit beiden Wörtern zuerst, keine Einwort-Treffer darunter', () => {
    const hits = top('apfel roh', 50)
    expect(hits[0]).toBe('Apfel roh')
    expect(hits.filter((n) => !(/apfel|äpfel/i.test(n) && /roh/i.test(n)))).toEqual([])
  })

  it('wenige vollständige Treffer: sie bleiben vorne, unvollständige folgen', () => {
    const list: CatalogItem[] = ['Apfel Zimt', 'Apfel', 'Zimtstern'].map((name) => ({ name, kcal: 1, protein: 0, carbs: 0, fat: 0 }))
    expect(searchCatalog('apfel zimt', list).map((i) => i.name)).toEqual(['Apfel Zimt', 'Apfel', 'Zimtstern'])
  })

  it('ab 5 vollständigen Treffern werden keine unvollständigen angehängt', () => {
    const mk = (name: string): CatalogItem => ({ name, kcal: 1, protein: 0, carbs: 0, fat: 0 })
    const full = Array.from({ length: 5 }, (_, i) => mk(`Apfel Zimt ${i}`))
    expect(searchCatalog('apfel zimt', [...full, mk('Apfel')])).toHaveLength(5)
    expect(searchCatalog('apfel zimt', [...full.slice(1), mk('Apfel')])).toHaveLength(5) // 4 + 1 unvollständiger
  })

  it('mehr passende Wörter zuerst', () => {
    const list: CatalogItem[] = ['Apfel', 'Apfel Zimt Kuchen'].map((name) => ({ name, kcal: 1, protein: 0, carbs: 0, fat: 0 }))
    expect(searchCatalog('apfel zimt xyz', list).map((i) => i.name)).toEqual(['Apfel Zimt Kuchen', 'Apfel'])
  })

  it('nur sehr kurze passende Wörter ergeben keine unvollständigen Treffer: „tb qq“ → nichts', () => {
    expect(top('tb').length).toBeGreaterThan(0) // Vorbedingung: „tb“ allein passt auf viele Namen
    expect(top('tb qq', 10_000)).toEqual([])
  })

  it('searchFoods kennzeichnet unvollständige Treffer mit partial', () => {
    const mk = (name: string): CatalogItem => ({ name, kcal: 1, protein: 0, carbs: 0, fat: 0 })
    const hits = searchFoods('apfel zimt', [], [mk('Apfel Zimt'), mk('Apfel')])
    expect(hits.map((h) => h.partial)).toEqual([undefined, true])
  })

  it('eigener Treffer vollständig, Katalog nur teilweise: eigener zuerst, Katalog als unvollständig dahinter', () => {
    const own: Food = { id: 1, name: 'Apfel Zimt Mus', kcal: 1, protein: 1, carbs: 1, fat: 1 }
    const teil: Food = { id: 2, name: 'Apfelchips', kcal: 1, protein: 1, carbs: 1, fat: 1 }
    const item: CatalogItem = { name: 'Apfel', kcal: 2, protein: 0, carbs: 0, fat: 0 }
    expect(searchFoods('apfel zimt', [own, teil], [item])).toEqual([
      { kind: 'own', food: own },
      { kind: 'catalog', item, partial: true },
    ])
  })

  it('Doppelte zählen einmal: eigenes Lebensmittel und identischer Katalogeintrag erreichen die Schwelle nicht doppelt', () => {
    const mk = (name: string): CatalogItem => ({ name, kcal: 1, protein: 0, carbs: 0, fat: 0 })
    const catalog = [mk('Apfel Zimt 1'), mk('Apfel Zimt 2'), mk('Apfel Zimt 3'), mk('Apfel Zimt 4'), mk('Apfel')]
    const own: Food = { id: 1, ...mk('Apfel Zimt 1') }
    // verschiedene Treffer mit beiden Wörtern: 4 (< 5) → der unvollständige „Apfel“ folgt noch
    const hits = searchFoods('apfel zimt', [own], catalog)
    expect(hits.map((h) => (h.kind === 'own' ? h.food.name : h.item.name))).toEqual(['Apfel Zimt 1', 'Apfel Zimt 2', 'Apfel Zimt 3', 'Apfel Zimt 4', 'Apfel'])
  })

  it('ein Suchwort ohne Treffer bleibt ohne Treffer', () => {
    expect(top('xyzqq')).toEqual([])
    expect(top('xyzqq wwvv')).toEqual([])
  })

  it('unvollständige eigene Treffer stehen nicht vor vollständigen Katalogtreffern', () => {
    const own: Food[] = [{ id: 1, name: 'Apfelmus selbst', kcal: 1, protein: 1, carbs: 1, fat: 1 }]
    expect(searchFoods('apfel roh', own, all).filter((h) => h.kind === 'own')).toEqual([])
    expect(searchFoods('apfel qqqq', own, []).map((h) => h.kind)).toEqual(['own'])
  })
})
