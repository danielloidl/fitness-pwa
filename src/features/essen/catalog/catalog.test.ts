import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  addFood,
  addFoodEntry,
  db,
  getAllFoodEntries,
  getAllFoods,
  getAllTableData,
  getFoodEntriesByDate,
  replaceAllTableData,
} from '../../../db'
import { makeFood, resetDb } from '../../../db/testing'
import type { Food } from '../../../types'
import { daySummary } from '../nutrition'
import {
  CatalogLoadError,
  FoodTakeoverError,
  createCatalogLoader,
  ensureFoodFromCatalog,
  loadCatalog,
  removeFoodIfUnused,
  mapRawCatalog,
  normalize,
  searchCatalog,
  searchFoods,
} from './index'
import type { CatalogItem } from './index'
import testdaten from './testdaten.json'

const ITEMS = mapRawCatalog(testdaten)
const item = (name: string): CatalogItem => {
  const found = ITEMS.find((i) => i.name === name)
  if (!found) throw new Error('Testdatum fehlt: ' + name)
  return found
}
const names = (list: CatalogItem[]) => list.map((i) => i.name)

beforeEach(async () => {
  await resetDb()
})
afterEach(async () => {
  vi.restoreAllMocks()
  if (!db.isOpen()) await db.open()
})

describe('normalize', () => {
  it.each([
    ['Äpfel', 'apfel'],
    ['aepfel', 'apfel'],
    ['APFEL', 'apfel'],
    ['Käse', 'kase'],
    ['kaese', 'kase'],
    ['Müsli', 'musli'],
    ['Muesli', 'musli'],
    ['Größe', 'grosse'],
    ['Straße', 'strasse'],
    ['Strasse', 'strasse'],
    ['Crème brûlée', 'creme brulee'],
    ['  Apfel,   roh  ', 'apfel roh'],
    ['', ''],
    ['   ', ''],
  ])('%j → %j', (input, expected) => {
    expect(normalize(input)).toBe(expected)
  })
})

describe('Katalogdaten (Testliste)', () => {
  it('mapRawCatalog übernimmt Name und Nährwerte unverändert (Feld i wird ignoriert)', () => {
    expect(item('Apfel, roh')).toEqual({ name: 'Apfel, roh', kcal: 52, protein: 0.3, carbs: 11.4, fat: 0.4 })
    expect(ITEMS).toHaveLength(30)
  })

  it('mapRawCatalog lässt ungültige Einträge aus und wirft bei falscher Gesamtform', () => {
    const raw = [
      { n: 'Gut', k: 1, p: 2, c: 3, f: 4 },
      { n: '  ', k: 1, p: 2, c: 3, f: 4 },
      { n: 'Negativ', k: -1, p: 2, c: 3, f: 4 },
      { n: 'NaN', k: NaN, p: 2, c: 3, f: 4 },
      { n: 'Text', k: '5', p: 2, c: 3, f: 4 },
      { n: 'Zu groß', k: 10_001, p: 2, c: 3, f: 4 },
      { n: 'Fehlt', k: 1, p: 2, c: 3 },
      null,
      42,
    ]
    expect(mapRawCatalog(raw)).toEqual([{ name: 'Gut', kcal: 1, protein: 2, carbs: 3, fat: 4 }])
    expect(() => mapRawCatalog({})).toThrow(TypeError)
  })
})

describe('searchCatalog', () => {
  it('„apfel“ trifft Apfel, Äpfel und Teilwörter (Apfelmus, Apfelsaft)', () => {
    // Reihenfolge: ganzes Wort vor Wortanfang, innerhalb davon kürzerer Name zuerst
    expect(names(searchCatalog('apfel', ITEMS))).toEqual(['Apfel, roh', 'Äpfel, getrocknet', 'Apfelsaft', 'Apfelmus, ungezuckert'])
  })

  it.each(['apfel', 'ÄPFEL', 'äpfel', 'aepfel', 'AePfEl'])('Schreibweise %j findet dieselben Einträge', (q) => {
    expect(names(searchCatalog(q, ITEMS)).sort()).toEqual(['Apfel, roh', 'Apfelmus, ungezuckert', 'Apfelsaft', 'Äpfel, getrocknet'].sort())
  })

  it('ß: „strass“ und „straß“ finden „Straßburger Bratwurst“; „grosser“ findet „Großer Salat“', () => {
    expect(names(searchCatalog('strass', ITEMS))).toEqual(['Straßburger Bratwurst'])
    expect(names(searchCatalog('STRAß', ITEMS))).toEqual(['Straßburger Bratwurst'])
    expect(names(searchCatalog('grosser', ITEMS))).toEqual(['Großer Salat, gemischt'])
  })

  it('Umlaut-Umschreibung: „kaese“, „muesli“, „suess“', () => {
    expect(names(searchCatalog('kaese', ITEMS))).toEqual(['Käse, Gouda, 48% Fett i.Tr.'])
    expect(names(searchCatalog('muesli', ITEMS))).toEqual(['Müsli, Schoko'])
    expect(names(searchCatalog('suesskartoffel', ITEMS))).toEqual(['Süßkartoffel, roh'])
  })

  it('Teilwort mitten im Namen: „kartoff“ (Wortanfang und mitten im Wort) und „skartof“ (nur Teilstring)', () => {
    expect(names(searchCatalog('kartoff', ITEMS)).sort()).toEqual(['Kartoffel, gekocht', 'Süßkartoffel, roh'])
    expect(names(searchCatalog('skartof', ITEMS))).toEqual(['Süßkartoffel, roh'])
  })

  it('mehrere Suchwörter: Treffer mit allen Wörtern zuerst (Reihenfolge egal), danach unvollständige', () => {
    // nur „Apfel, roh“ hat beide Wörter; weil das weniger als 5 sind, folgen die Einwort-Treffer (Namensanfang zuerst)
    const rohApfel = [
      'Apfel, roh',
      'Äpfel, getrocknet',
      'Apfelsaft',
      'Apfelmus, ungezuckert',
      'Birne, roh',
      'Gurke, roh',
      'Lachs, roh',
      'Banane, roh',
      'Orange, roh',
      'Tomate, roh',
      'Süßkartoffel, roh',
      'Hähnchenbrust, roh',
      'Hühnerei, Vollei, roh',
    ]
    expect(names(searchCatalog('roh apfel', ITEMS))).toEqual(rohApfel)
    expect(names(searchCatalog('apfel roh', ITEMS))).toEqual(rohApfel)
    // kein Name enthält beide Wörter → nur Einwort-Treffer (K24: ein Wort leert die Suche nicht)
    expect(names(searchCatalog('apfel gekocht', ITEMS))).toEqual([
      'Apfel, roh',
      'Äpfel, getrocknet',
      'Apfelsaft',
      'Apfelmus, ungezuckert',
      'Kartoffel, gekocht',
      'Reis, Langkorn, gekocht',
    ])
  })

  it('Ranking: Wortanfang vor Teilstring', () => {
    const list: CatalogItem[] = [
      { name: 'Ananasapfel', kcal: 1, protein: 0, carbs: 0, fat: 0 },
      { name: 'Apfel', kcal: 2, protein: 0, carbs: 0, fat: 0 },
      { name: 'Roter Apfelbaum', kcal: 3, protein: 0, carbs: 0, fat: 0 },
    ]
    // „Apfel“ (Wortanfang, kürzer) vor „Roter Apfelbaum“ (Wortanfang, länger) vor „Ananasapfel“ (nur Teilstring)
    expect(names(searchCatalog('apfel', list))).toEqual(['Apfel', 'Roter Apfelbaum', 'Ananasapfel'])
  })

  it('Ranking: bei gleichem Rang kürzerer Name zuerst, bei Gleichstand bleibt die Quellreihenfolge', () => {
    const list: CatalogItem[] = [
      { name: 'Brot mit Nüssen', kcal: 1, protein: 0, carbs: 0, fat: 0 },
      { name: 'Brot B', kcal: 2, protein: 0, carbs: 0, fat: 0 },
      { name: 'Brot A', kcal: 3, protein: 0, carbs: 0, fat: 0 },
    ]
    expect(names(searchCatalog('brot', list))).toEqual(['Brot B', 'Brot A', 'Brot mit Nüssen'])
  })

  it('Ranking: ohne Leerzeichen zusammengeschrieben gefunden (mitten im Namen) kommt nach echten Wortübereinstimmungen', () => {
    const list: CatalogItem[] = [
      { name: 'Mischung Hafer Flocken', kcal: 1, protein: 0, carbs: 0, fat: 0 },
      { name: 'Sonst Haferflocken', kcal: 2, protein: 0, carbs: 0, fat: 0 },
    ]
    expect(names(searchCatalog('haferflocken', list))).toEqual(['Sonst Haferflocken', 'Mischung Hafer Flocken'])
  })

  it('echte BLS-Liste: „apfel“ liefert „Apfel roh“ ganz oben, „haferflocken“ findet „Hafer Flocken“, „aepfel“ = „äpfel“ = „apfel“', async () => {
    loadCatalog.reset()
    const all = await loadCatalog()
    const top = names(searchCatalog('apfel', all, { limit: 5 }))
    expect(top[0]).toBe('Apfel roh')
    expect(top.every((n) => /apfel/i.test(n))).toBe(true)
    expect(names(searchCatalog('haferflocken', all, { limit: 50 }))).toContain('Hafer Flocken')
    const umlaut = names(searchCatalog('äpfel', all, { limit: 50 }))
    expect(names(searchCatalog('aepfel', all, { limit: 50 }))).toEqual(umlaut)
    expect(names(searchCatalog('apfel', all, { limit: 50 }))).toEqual(umlaut)
    expect(searchCatalog('   ', all)).toEqual([])
    expect(searchCatalog('apfel', all)).toHaveLength(50)
  })

  it('Ranking-Stufen gegeneinander: Namensanfang (ganzes Wort, Wortanfang) vor später im Namen vor Teilstring', () => {
    const mk = (name: string): CatalogItem => ({ name, kcal: 1, protein: 0, carbs: 0, fat: 0 })
    const list = [mk('Bratapfel'), mk('Quark und Apfel'), mk('Apfelbaum'), mk('Apfel Sorte'), mk('Roter Apfelsaft'), mk('Apfel')]
    // Namen ohne Gerichtsmerkmal (die wertet K25 ab, eigene Tests in ranking.test.ts), damit hier nur die Position zählt
    // Apfel (0, kurz) < Apfel Sorte (0, länger) < Apfelbaum (1) < Quark und Apfel (2) < Roter Apfelsaft (3) < Bratapfel (4)
    expect(names(searchCatalog('apfel', list))).toEqual(['Apfel', 'Apfel Sorte', 'Apfelbaum', 'Quark und Apfel', 'Roter Apfelsaft', 'Bratapfel'])
  })

  it('Ranking bei mehreren Suchwörtern: die Summe der Wortgüten entscheidet (nicht nur Treffer ja/nein)', () => {
    const mk = (name: string): CatalogItem => ({ name, kcal: 1, protein: 0, carbs: 0, fat: 0 })
    const list = [mk('Bratapfel roh'), mk('Roter Apfel, roh'), mk('Apfelmus roh'), mk('Apfel roh')]
    // „Apfel roh“ 0+0, „Apfelmus roh“ 1+? (roh ganzes Wort später = 2) → 3, „Roter Apfel, roh“ 2+2 = 4, „Bratapfel roh“ 4+2 = 6
    expect(names(searchCatalog('apfel roh', list))).toEqual(['Apfel roh', 'Apfelmus roh', 'Roter Apfel, roh', 'Bratapfel roh'])
    // Reihenfolge der Suchwörter ändert das Ergebnis nicht
    expect(names(searchCatalog('roh apfel', list))).toEqual(['Apfel roh', 'Apfelmus roh', 'Roter Apfel, roh', 'Bratapfel roh'])
  })

  it('kein Treffer → leere Liste', () => {
    expect(searchCatalog('xyzqq', ITEMS)).toEqual([])
  })

  it.each(['', ' ', '   ', ' , ', '\t'])('leere Eingabe %j → leeres Ergebnis (nie der ganze Katalog)', (q) => {
    expect(searchCatalog(q, ITEMS)).toEqual([])
  })

  it('Limit: Standard 50, eigenes Limit wird eingehalten', () => {
    const many: CatalogItem[] = Array.from({ length: 120 }, (_, i) => ({ name: `Testbrot ${i}`, kcal: i, protein: 0, carbs: 0, fat: 0 }))
    expect(searchCatalog('testbrot', many)).toHaveLength(50)
    expect(searchCatalog('testbrot', many, { limit: 7 })).toHaveLength(7)
    expect(searchCatalog('testbrot', many, { limit: 500 })).toHaveLength(120)
  })

  it('Nährwerte des Treffers = Datensatz (unverändert, nicht gerundet)', () => {
    const [hit] = searchCatalog('haferflocken', ITEMS)
    expect(hit).toEqual({ name: 'Haferflocken', kcal: 372, protein: 13.5, carbs: 58.7, fat: 7 })
  })

  it('7.140 Einträge: Namen werden einmalig normalisiert (Zugriffe auf name bleiben bei mehreren Suchen konstant)', () => {
    let reads = 0
    const big: CatalogItem[] = Array.from({ length: 7140 }, (_, i) => {
      const o = { kcal: i % 900, protein: 1, carbs: 1, fat: 1 } as CatalogItem
      Object.defineProperty(o, 'name', {
        enumerable: true,
        get() {
          reads++
          return i % 100 === 0 ? `Apfel Sorte ${i}` : `Lebensmittel ${i}`
        },
      })
      return o
    })
    expect(searchCatalog('apfel', big, { limit: 10 })).toHaveLength(10)
    const afterFirst = reads
    expect(afterFirst).toBeLessThanOrEqual(7140 + 10) // Normalisierung einmal je Eintrag (+ evtl. Lesen der Treffer)
    searchCatalog('sorte', big)
    searchCatalog('lebensmittel 71', big)
    expect(reads - afterFirst).toBeLessThanOrEqual(100) // danach nur noch Lesen der Treffer, keine erneute Normalisierung
  })
})

describe('searchFoods (eigene + Katalog)', () => {
  const own = (id: number, name: string, extra: Partial<Food> = {}): Food => ({ id, name, kcal: 10, protein: 1, carbs: 2, fat: 3, ...extra })

  it('leere Eingabe → nur eigene Lebensmittel, alphabetisch (Umlaute wie getAllFoods)', () => {
    const foods = [own(1, 'Zwiebel'), own(2, 'Äpfel'), own(3, 'Banane')]
    const hits = searchFoods('  ', foods, ITEMS)
    expect(hits.map((h) => h.kind)).toEqual(['own', 'own', 'own'])
    expect(hits.map((h) => (h.kind === 'own' ? h.food.name : ''))).toEqual(['Äpfel', 'Banane', 'Zwiebel'])
  })

  it('eigene Treffer stehen vor Katalogtreffern, auch wenn der Katalogtreffer besser passt', () => {
    const foods = [own(1, 'Mein großer Apfelkuchen mit Streuseln')]
    const hits = searchFoods('apfel', foods, ITEMS)
    expect(hits[0]).toEqual({ kind: 'own', food: foods[0] })
    expect(hits.slice(1).every((h) => h.kind === 'catalog')).toBe(true)
    expect(hits).toHaveLength(1 + 4)
  })

  it('eigenes Lebensmittel erscheint in derselben Suche (Umlaut-tolerant)', () => {
    const hits = searchFoods('aepfel', [own(1, 'Äpfel selbst')], ITEMS)
    expect(hits[0]).toMatchObject({ kind: 'own' })
  })

  it('Katalogeintrag mit gleichem Namen UND gleichen Werten wie ein eigenes Lebensmittel wird nicht doppelt gezeigt', () => {
    const apfel = item('Apfel, roh')
    const hits = searchFoods('apfel', [own(1, apfel.name, apfel)], ITEMS)
    expect(hits.filter((h) => h.kind === 'catalog' && h.item.name === 'Apfel, roh')).toHaveLength(0)
    expect(hits.filter((h) => h.kind === 'own')).toHaveLength(1)
  })

  it('gleicher Name, aber andere Werte → beide werden gezeigt', () => {
    const apfel = item('Apfel, roh')
    const hits = searchFoods('apfel', [own(1, apfel.name, { ...apfel, kcal: apfel.kcal + 1 })], ITEMS)
    expect(hits.filter((h) => h.kind === 'catalog' && h.item.name === 'Apfel, roh')).toHaveLength(1)
  })

  it('Limit zählt nur Katalogtreffer, nach dem Entfernen von Doppelten', () => {
    const many: CatalogItem[] = Array.from({ length: 20 }, (_, i) => ({ name: `Brot ${i}`, kcal: i, protein: 0, carbs: 0, fat: 0 }))
    const dup = many[0]!
    const hits = searchFoods('brot', [own(1, dup.name, dup)], many, { limit: 5 })
    expect(hits.filter((h) => h.kind === 'catalog')).toHaveLength(5)
    expect(hits.filter((h) => h.kind === 'own')).toHaveLength(1)
  })

  it('veränderte eigene Liste wird neu ausgewertet (kein veralteter Zwischenspeicher)', () => {
    const foods: Food[] = [own(1, 'Birnenkompott')]
    expect(searchFoods('birnen', foods, ITEMS).filter((h) => h.kind === 'own')).toHaveLength(1)
    foods.push(own(2, 'Birnenmus'))
    expect(searchFoods('birnen', foods, ITEMS).filter((h) => h.kind === 'own')).toHaveLength(2)
  })
})

describe('createCatalogLoader / loadCatalog', () => {
  const raw = [{ n: 'Apfel', k: 52, p: 0.3, c: 11.4, f: 0.4 }]

  it('ohne Aufruf kein Laden', () => {
    const importer = vi.fn(() => Promise.resolve(raw))
    createCatalogLoader(importer)
    expect(importer).not.toHaveBeenCalled()
  })

  it('lädt einmal und gibt danach dieselbe Liste aus dem Zwischenspeicher (auch bei gleichzeitigen Aufrufen)', async () => {
    const importer = vi.fn(() => Promise.resolve({ default: raw }))
    const load = createCatalogLoader(importer)
    const [a, b] = await Promise.all([load(), load()])
    const c = await load()
    expect(importer).toHaveBeenCalledTimes(1)
    expect(a).toBe(b)
    expect(a).toBe(c)
    expect(a).toEqual([{ name: 'Apfel', kcal: 52, protein: 0.3, carbs: 11.4, fat: 0.4 }])
  })

  it('Fehler → CatalogLoadError mit deutscher Meldung; Wiederholung lädt neu und klappt', async () => {
    const importer = vi.fn<() => Promise<unknown>>().mockRejectedValueOnce(new Error('Netz weg')).mockResolvedValue(raw)
    const load = createCatalogLoader(importer)
    const err = await load().catch((e: unknown) => e)
    expect(err).toBeInstanceOf(CatalogLoadError)
    expect((err as Error).message).toMatch(/Lebensmittelliste konnte nicht geladen werden/)
    expect((err as Error).cause).toBeInstanceOf(Error)
    await expect(load()).resolves.toHaveLength(1)
    expect(importer).toHaveBeenCalledTimes(2)
  })

  it('unbekannter Fehlertyp und kaputtes Format werden ebenfalls zu CatalogLoadError', async () => {
    await expect(createCatalogLoader(() => Promise.reject('Text'))()).rejects.toBeInstanceOf(CatalogLoadError)
    await expect(createCatalogLoader(() => Promise.resolve({ default: { kaputt: true } }))()).rejects.toBeInstanceOf(CatalogLoadError)
    await expect(createCatalogLoader(() => Promise.resolve(null))()).rejects.toBeInstanceOf(CatalogLoadError)
  })

  it('der echte Lader liefert die BLS-Liste (7.090 Einträge), gecacht', async () => {
    loadCatalog.reset()
    const list = await loadCatalog()
    expect(list).toHaveLength(7090)
    expect(await loadCatalog()).toBe(list)
    expect(list.find((i) => i.name === 'Apfel roh')).toMatchObject({ kcal: 58 })
    expect(list.every((i) => i.name === i.name.trim() && i.name !== '')).toBe(true)
  })
})

describe('ensureFoodFromCatalog', () => {
  it('legt das Lebensmittel mit den Werten des Katalogeintrags an (created: true)', async () => {
    const { id, created } = await ensureFoodFromCatalog(item('Haferflocken'))
    expect(created).toBe(true)
    const foods = await getAllFoods()
    expect(foods).toEqual([{ id, name: 'Haferflocken', kcal: 372, protein: 13.5, carbs: 58.7, fat: 7 }])
  })

  it('zweites Mal: dieselbe id, created: false, kein zweites Food', async () => {
    const first = await ensureFoodFromCatalog(item('Banane, roh'))
    const second = await ensureFoodFromCatalog(item('Banane, roh'))
    expect(second).toEqual({ id: first.id, created: false })
    expect(await getAllFoods()).toHaveLength(1)
  })

  it('vorhandenes eigenes Lebensmittel mit gleichem Namen UND gleichen Werten wird wiederverwendet (created: false)', async () => {
    const own = await addFood(makeFood({ name: 'Haferflocken', kcal: 372, protein: 13.5, carbs: 58.7, fat: 7 }))
    expect(await ensureFoodFromCatalog(item('Haferflocken'))).toEqual({ id: own, created: false })
    expect(await getAllFoods()).toHaveLength(1)
  })

  it('eigenes Food mit gleichem Namen, aber anderen Werten → neues Food (das eigene bleibt unverändert)', async () => {
    const own = await addFood(makeFood({ name: 'Haferflocken', kcal: 400 }))
    const { id, created } = await ensureFoodFromCatalog(item('Haferflocken'))
    expect(created).toBe(true)
    expect(id).not.toBe(own)
    const foods = await getAllFoods()
    expect(foods).toHaveLength(2)
    expect(foods.find((f) => f.id === own)?.kcal).toBe(400)
    expect(foods.find((f) => f.id === id)?.kcal).toBe(372)
  })

  it('eigenes Food mit gleichen Werten, aber anderem Namen → neues Food', async () => {
    const own = await addFood(makeFood({ name: 'Hafer Mix', kcal: 372, protein: 13.5, carbs: 58.7, fat: 7 }))
    const { id, created } = await ensureFoodFromCatalog(item('Haferflocken'))
    expect(created).toBe(true)
    expect(id).not.toBe(own)
    expect(await getAllFoods()).toHaveLength(2)
  })

  it('Doppeltippen (gleichzeitige Aufrufe): ein Food, gleiche id, db.foods.add genau einmal', async () => {
    const add = vi.spyOn(db.foods, 'add')
    const results = await Promise.all([ensureFoodFromCatalog(item('Quark, mager')), ensureFoodFromCatalog(item('Quark, mager')), ensureFoodFromCatalog(item('Quark, mager'))])
    expect(new Set(results.map((r) => r.id)).size).toBe(1)
    expect(add).toHaveBeenCalledTimes(1)
    expect(await getAllFoods()).toHaveLength(1)
  })

  it('verschiedene Einträge gleichzeitig: je ein eigenes Food', async () => {
    const results = await Promise.all([ensureFoodFromCatalog(item('Quark, mager')), ensureFoodFromCatalog(item('Butter'))])
    expect(new Set(results.map((r) => r.id)).size).toBe(2)
    expect(await getAllFoods()).toHaveLength(2)
  })

  it('sehr langer Name (BLS-typisch, > 200 Zeichen) wird ohne Regelkonflikt angelegt', async () => {
    const name = 'Brot, Mischbrot, '.repeat(20) + 'Ende'
    const { id } = await ensureFoodFromCatalog({ name, kcal: 200, protein: 5, carbs: 40, fat: 1 })
    expect((await getAllFoods()).find((f) => f.id === id)?.name).toBe(name.trim())
  })

  it('Regelverstoß → FoodTakeoverError mit deutscher Meldung und Ursache; danach wieder möglich', async () => {
    const bad: CatalogItem = { name: 'Kaputt', kcal: Number.NaN, protein: 0, carbs: 0, fat: 0 }
    const err = await ensureFoodFromCatalog(bad).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(FoodTakeoverError)
    expect((err as Error).message).toMatch(/„Kaputt“ konnte nicht als Lebensmittel übernommen werden/)
    expect((err as Error).cause).toBeInstanceOf(Error)
    expect(await getAllFoods()).toEqual([])
    await expect(ensureFoodFromCatalog(item('Butter'))).resolves.toMatchObject({ created: true })
  })

  it('Datenbankfehler beim Anlegen (db.foods.add einmal abgelehnt): Fehler, kein Rest im Zwischenspeicher – dieselbe Übernahme klappt danach', async () => {
    vi.spyOn(db.foods, 'add').mockRejectedValueOnce(new Error('kaputt'))
    await expect(ensureFoodFromCatalog(item('Butter'))).rejects.toBeInstanceOf(FoodTakeoverError)
    expect(await getAllFoods()).toEqual([])
    const again = await ensureFoodFromCatalog(item('Butter'))
    expect(again.created).toBe(true)
    expect(await getAllFoods()).toHaveLength(1)
  })
})

describe('removeFoodIfUnused', () => {
  it('löscht ein ungenutztes Lebensmittel', async () => {
    const { id } = await ensureFoodFromCatalog(item('Butter'))
    await removeFoodIfUnused(id)
    expect(await getAllFoods()).toEqual([])
  })

  it('lässt ein verwendetes Lebensmittel stehen und wirft nicht', async () => {
    const { id } = await ensureFoodFromCatalog(item('Butter'))
    await addFoodEntry({ date: '2026-11-12', foodId: id, amountG: 10, createdAt: 1 })
    await expect(removeFoodIfUnused(id)).resolves.toBeUndefined()
    expect(await getAllFoods()).toHaveLength(1)
  })

  it('wirft auch bei unbekannter id oder Datenbankfehler nicht', async () => {
    await expect(removeFoodIfUnused(99999)).resolves.toBeUndefined()
    vi.spyOn(db.foods, 'delete').mockRejectedValue(new Error('kaputt'))
    const { id } = await ensureFoodFromCatalog(item('Butter'))
    await expect(removeFoodIfUnused(id)).resolves.toBeUndefined()
  })
})

describe('Loggen aus dem Katalog und Round-Trip', () => {
  const DAY = '2026-11-12'

  it('Treffer → Food + FoodEntry; Tagessumme stimmt (80 g Haferflocken = 298 kcal); zweites Loggen legt kein zweites Food an', async () => {
    const [hit] = searchCatalog('haferflocken', ITEMS)
    const { id: foodId } = await ensureFoodFromCatalog(hit!)
    await addFoodEntry({ date: DAY, foodId, amountG: 80, createdAt: 1 })
    const again = await ensureFoodFromCatalog(hit!)
    await addFoodEntry({ date: DAY, foodId: again.id, amountG: 20, createdAt: 2 })

    expect(again.id).toBe(foodId)
    expect(await getAllFoods()).toHaveLength(1)
    const { total } = daySummary(await getFoodEntriesByDate(DAY))
    expect(total).toEqual({ kcal: 372, protein: 13.5, carbs: 58.7, fat: 7 }) // 100 g insgesamt
    const first = daySummary((await getFoodEntriesByDate(DAY)).slice(0, 1)).total
    expect(first).toEqual({ kcal: 298, protein: 10.8, carbs: 47, fat: 5.6 })
  })

  it('Export → Datenbank leeren → Import ergibt deep-equal denselben Bestand', async () => {
    const { id: foodId } = await ensureFoodFromCatalog(item('Apfel, roh'))
    await addFoodEntry({ date: DAY, foodId, amountG: 150, createdAt: 5 })
    const before = await getAllTableData()
    expect(before.foods).toHaveLength(1)
    expect(before.foodEntries).toHaveLength(1)

    await resetDb()
    expect(await getAllFoodEntries()).toEqual([])
    await replaceAllTableData(JSON.parse(JSON.stringify(before)))
    expect(await getAllTableData()).toEqual(before)
    // und nach dem Import wird das Lebensmittel wiedererkannt statt doppelt angelegt
    expect(await ensureFoodFromCatalog(item('Apfel, roh'))).toEqual({ id: foodId, created: false })
    expect(await getAllFoods()).toHaveLength(1)
  })
})
