import Dexie from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import { buildExport, parseImport, serializeExport } from '../features/einstellungen/exportImport'
import { daySummary } from '../features/essen/nutrition'
import type { EntryPortion, Portion } from '../types'
import { db, FitnessDb } from './db'
import { InvalidTableDataError, ValidationError } from './errors'
import { addFoodEntry, getAllFoodEntries, getFoodEntriesByDate, updateFoodEntry } from './foodEntries'
import { addFood, getFoodById, updateFood } from './foods'
import { MAX_FOOD_PORTIONS, MAX_PORTION_COUNT, MAX_PORTION_GRAMS, MAX_PORTION_LABEL } from './rules'
import { getAllTableData, replaceAllTableData, validateTableData } from './tables'
import { makeFood, makeFoodEntry, resetDb } from './testing'

beforeEach(resetDb)

const SLICE: Portion = { label: 'Scheibe', grams: 50 }
const TWO: EntryPortion = { label: 'Stück', grams: 60, count: 2 }

async function expectValidation(p: Promise<unknown>, field: string): Promise<ValidationError> {
  const err = await p.then(
    () => undefined,
    (e: unknown) => e,
  )
  expect(err).toBeInstanceOf(ValidationError)
  expect((err as ValidationError).field).toBe(field)
  return err as ValidationError
}

const entryById = async (id: number) => (await getAllFoodEntries()).find((e) => e.id === id)!

describe('K30: anlegen, lesen, ändern', () => {
  it('Food ohne portions hat den Schlüssel nicht; mit portions bleiben Reihenfolge und Werte, Labels getrimmt', async () => {
    const plain = await addFood(makeFood())
    expect(Object.keys((await getFoodById(plain))!)).not.toContain('portions')
    const id = await addFood(makeFood({ portions: [{ label: '  Scheibe ', grams: 50 }, { label: 'Laib', grams: 750 }] }))
    expect((await getFoodById(id))!.portions).toEqual([SLICE, { label: 'Laib', grams: 750 }])
  })

  it('gespeichert wird eine Kopie: spätere Änderungen am übergebenen Objekt wirken nicht', async () => {
    const portions = [{ ...SLICE }]
    const portion = { ...TWO }
    const pending = [addFood(makeFood({ portions })), addFood(makeFood())] as const
    portions[0]!.grams = -1
    const [food, other] = await Promise.all(pending)
    const entryPending = addFoodEntry(makeFoodEntry(other, { amountG: 120, portion }))
    portion.count = -1
    expect((await getFoodById(food))!.portions).toEqual([SLICE])
    expect((await entryById(await entryPending)).portion).toEqual(TWO)
  })

  it('updateFood: portions setzen, ersetzen, mit null und mit [] wieder entfernen; andere Felder bleiben', async () => {
    const id = await addFood(makeFood())
    expect(await updateFood(id, { portions: [SLICE] })).toBe(1)
    expect((await getFoodById(id))!.portions).toEqual([SLICE])
    await updateFood(id, { portions: [{ label: 'EL', grams: 10 }] })
    expect((await getFoodById(id))!.portions).toEqual([{ label: 'EL', grams: 10 }])
    for (const none of [null, []]) {
      await updateFood(id, { portions: [SLICE] })
      expect(await updateFood(id, { portions: none })).toBe(1)
      const food = (await getFoodById(id))!
      expect(Object.keys(food)).not.toContain('portions')
      expect(food.name).toBe('Haferflocken')
    }
  })

  it('updateFood ohne portions lässt vorhandene stehen (die Oberfläche speichert nur Name und Nährwerte)', async () => {
    const id = await addFood(makeFood({ portions: [SLICE] }))
    await updateFood(id, { name: 'Neu', kcal: 1, protein: 1, carbs: 1, fat: 1 })
    expect((await getFoodById(id))!.portions).toEqual([SLICE])
  })

  it('addFood mit leerer Liste speichert kein Feld', async () => {
    const id = await addFood(makeFood({ portions: [] }))
    expect(Object.keys((await getFoodById(id))!)).not.toContain('portions')
  })

  it('Eintrag mit portion anlegen, auf andere Menge ändern, portion mit null entfernen (Schlüssel ist weg)', async () => {
    const food = await addFood(makeFood())
    const id = await addFoodEntry(makeFoodEntry(food, { amountG: 120, portion: TWO }))
    expect((await entryById(id)).portion).toEqual(TWO)
    await updateFoodEntry(id, { amountG: 180, portion: { ...TWO, count: 3 } })
    expect(await entryById(id)).toMatchObject({ amountG: 180, portion: { count: 3 } })
    expect(await updateFoodEntry(id, { amountG: 150, portion: null })).toBe(1)
    const after = await entryById(id)
    expect(after.amountG).toBe(150)
    expect(Object.keys(after)).not.toContain('portion')
  })

  it('portion nachträglich zu einem alten Eintrag hinzufügen; null bei einem Eintrag ohne portion ist harmlos', async () => {
    const food = await addFood(makeFood())
    const id = await addFoodEntry(makeFoodEntry(food, { amountG: 100 }))
    expect(await updateFoodEntry(id, { portion: null })).toBe(1)
    await updateFoodEntry(id, { portion: { label: 'Portion', grams: 100, count: 1 } })
    expect((await entryById(id)).portion).toEqual({ label: 'Portion', grams: 100, count: 1 })
  })

  it('Änderung eines nicht vorhandenen Eintrags liefert 0, auch mit portion', async () => {
    expect(await updateFoodEntry(999, { amountG: 5 })).toBe(0)
    expect(await updateFoodEntry(999, { portion: TWO })).toBe(0)
    expect(await getAllFoodEntries()).toEqual([])
  })
})

describe('K30: amountG und portion müssen zusammenpassen', () => {
  it.each([
    ['genau', 120],
    ['0,5 g darüber', 120.5],
    ['0,5 g darunter', 119.5],
  ])('%s wird angenommen', async (_n, amountG) => {
    const food = await addFood(makeFood())
    await addFoodEntry(makeFoodEntry(food, { amountG, portion: TWO }))
    expect(await db.foodEntries.count()).toBe(1)
  })

  it('Gleitkommareste an der Grenze stören nicht (3 × 0,4 g ist 1,2000000000000002; 0,7 g liegt genau 0,5 g darunter)', async () => {
    expect(Math.abs(0.7 - 3 * 0.4)).toBeGreaterThan(0.5)
    const food = await addFood(makeFood())
    await addFoodEntry(makeFoodEntry(food, { amountG: 0.7, portion: { label: 'Prise', grams: 0.4, count: 3 } }))
    expect(await db.foodEntries.count()).toBe(1)
  })

  it.each([120.51, 119.49, 60, 12_000])('amountG %d passt nicht zu 2 × 60 g und wird abgelehnt, nichts geschrieben', async (amountG) => {
    const food = await addFood(makeFood())
    const err = await expectValidation(addFoodEntry(makeFoodEntry(food, { amountG, portion: TWO })), 'portion')
    expect(err.message).toContain('Anzahl × Gramm ergibt 120 g')
    expect(await db.foodEntries.count()).toBe(0)
  })

  it.each([150, 120.51, 119.49])('nur amountG auf %d ändern: die nicht mehr passende portion wird entfernt', async (amountG) => {
    const food = await addFood(makeFood())
    const id = await addFoodEntry(makeFoodEntry(food, { amountG: 120, portion: TWO }))
    expect(await updateFoodEntry(id, { amountG })).toBe(1)
    const after = await entryById(id)
    expect(after.amountG).toBe(amountG)
    expect(Object.keys(after)).not.toContain('portion')
  })

  it.each([120, 120.5, 119.5])('nur amountG auf %d ändern: die noch passende portion bleibt', async (amountG) => {
    const food = await addFood(makeFood())
    const id = await addFoodEntry(makeFoodEntry(food, { amountG: 120, portion: TWO }))
    await updateFoodEntry(id, { amountG })
    expect(await entryById(id)).toMatchObject({ amountG, portion: TWO })
  })

  it('amountG und portion gemeinsam bleiben streng (120,51 g zu 2 × 60 g), Eintrag unverändert', async () => {
    const food = await addFood(makeFood())
    const id = await addFoodEntry(makeFoodEntry(food, { amountG: 120, portion: TWO }))
    await expectValidation(updateFoodEntry(id, { amountG: 120.51, portion: TWO }), 'portion')
    expect(await entryById(id)).toMatchObject({ amountG: 120, portion: TWO })
  })

  it('Eintrag mit unpassender portion (Fremdänderung): Datum und Lebensmittel lassen sich ändern', async () => {
    const food = await addFood(makeFood())
    const other = await addFood(makeFood({ name: 'Anderes' }))
    const id = (await db.foodEntries.add(makeFoodEntry(food, { amountG: 500, portion: TWO }) as never)) as number
    expect(await updateFoodEntry(id, { date: '2026-02-01' })).toBe(1)
    expect(await updateFoodEntry(id, { foodId: other })).toBe(1)
    expect(await entryById(id)).toMatchObject({ date: '2026-02-01', foodId: other, amountG: 500, portion: TWO })
  })

  it('nur portion ändern, die nicht zur gespeicherten Menge passt: abgelehnt', async () => {
    const food = await addFood(makeFood())
    const id = await addFoodEntry(makeFoodEntry(food, { amountG: 100 }))
    await expectValidation(updateFoodEntry(id, { portion: TWO }), 'portion')
    expect(Object.keys(await entryById(id))).not.toContain('portion')
  })

  it('Änderungen ohne Mengenbezug (Datum) gehen bei Einträgen mit portion', async () => {
    const food = await addFood(makeFood())
    const id = await addFoodEntry(makeFoodEntry(food, { amountG: 120, portion: TWO }))
    expect(await updateFoodEntry(id, { date: '2026-02-01' })).toBe(1)
    expect(await entryById(id)).toMatchObject({ date: '2026-02-01', portion: TWO })
  })
})

const inherited = Object.create({ label: 'Erbe', grams: 5 }) as unknown
const withProtoKey = JSON.parse('{"label":"x","grams":5,"__proto__":{"a":1}}') as unknown

/** [Beschreibung, ungültiger Wert für EINE Portion, Feldpfad hinter der Portion] */
const BAD_PORTION: [string, unknown, string][] = [
  ['grams 0', { label: 'x', grams: 0 }, '.grams'],
  ['grams negativ', { label: 'x', grams: -1 }, '.grams'],
  ['grams NaN', { label: 'x', grams: Number.NaN }, '.grams'],
  ['grams Infinity', { label: 'x', grams: Number.POSITIVE_INFINITY }, '.grams'],
  ['grams als Text', { label: 'x', grams: '5' }, '.grams'],
  ['grams zu groß', { label: 'x', grams: MAX_PORTION_GRAMS + 1 }, '.grams'],
  ['grams fehlt', { label: 'x' }, '.grams'],
  ['label leer', { label: '', grams: 5 }, '.label'],
  ['label nur Leerzeichen', { label: '   ', grams: 5 }, '.label'],
  ['label zu lang', { label: 'x'.repeat(MAX_PORTION_LABEL + 1), grams: 5 }, '.label'],
  ['label keine Zeichenkette', { label: 7, grams: 5 }, '.label'],
  ['Zusatzschlüssel', { label: 'x', grams: 5, extra: 1 }, '.extra'],
  ['eigener Schlüssel __proto__', withProtoKey, '.__proto__'],
  ['geerbte Eigenschaften (Prototyp-Trick)', inherited, ''],
  ['kein Objekt', 'Scheibe', ''],
  ['null', null, ''],
  ['Liste', ['x', 5], ''],
]

describe('K30: ungültige Werte werden abgelehnt und nichts geschrieben', () => {
  it.each(BAD_PORTION)('Food.portions: %s', async (_n, bad, path) => {
    await expectValidation(addFood(makeFood({ portions: [SLICE, bad as Portion] })), `portions[1]${path}`)
    expect(await db.foods.count()).toBe(0)
    const id = await addFood(makeFood({ portions: [SLICE] }))
    await expectValidation(updateFood(id, { portions: [bad as Portion] }), `portions[0]${path}`)
    expect((await getFoodById(id))!.portions).toEqual([SLICE])
  })

  // null heißt beim Ändern „entfernen“ und ist dort gültig; beim Anlegen nicht
  it.each(BAD_PORTION)('FoodEntry.portion: %s', async (_n, bad, path) => {
    const food = await addFood(makeFood())
    const value = typeof bad === 'object' && bad !== null && !Array.isArray(bad) && bad !== inherited && bad !== withProtoKey ? { count: 1, ...bad } : bad
    await expectValidation(addFoodEntry(makeFoodEntry(food, { amountG: 5, portion: value as EntryPortion })), `portion${path}`)
    expect(await db.foodEntries.count()).toBe(0)
    const id = await addFoodEntry(makeFoodEntry(food, { amountG: 5 }))
    if (bad !== null) await expectValidation(updateFoodEntry(id, { portion: value as EntryPortion }), `portion${path}`)
    expect(Object.keys(await entryById(id))).not.toContain('portion')
  })

  it.each([
    ['0', 0],
    ['negativ', -2],
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['fehlt', undefined],
    ['zu groß', MAX_PORTION_COUNT + 1],
  ])('FoodEntry.portion.count %s', async (_n, count) => {
    const food = await addFood(makeFood())
    await expectValidation(addFoodEntry(makeFoodEntry(food, { portion: { label: 'x', grams: 1, count: count as number } })), 'portion.count')
    expect(await db.foodEntries.count()).toBe(0)
  })

  it.each([
    ['Objekt statt Liste', { label: 'x', grams: 5 }, 'portions'],
    ['Text statt Liste', 'Scheibe', 'portions'],
    ['doppelte Labels', [SLICE, { label: 'Scheibe', grams: 40 }], 'portions[1].label'],
    ['doppelt bis auf Groß/klein und Leerzeichen', [SLICE, { label: ' SCHEIBE ', grams: 40 }], 'portions[1].label'],
    // eslint-disable-next-line no-sparse-arrays
    ['Lücke in der Liste', [SLICE, , { label: 'EL', grams: 1 }], 'portions[1]'],
    ['zu viele', Array.from({ length: MAX_FOOD_PORTIONS + 1 }, (_, i) => ({ label: `p${i}`, grams: 1 })), 'portions'],
  ])('Food.portions: %s', async (_n, portions, field) => {
    await expectValidation(addFood(makeFood({ portions: portions as Portion[] })), field)
    expect(await db.foods.count()).toBe(0)
  })

  it('Grenzwerte werden angenommen', async () => {
    const portions = Array.from({ length: MAX_FOOD_PORTIONS }, (_, i) => ({ label: `${i}`.padEnd(MAX_PORTION_LABEL, 'x'), grams: MAX_PORTION_GRAMS }))
    const food = await addFood(makeFood({ portions }))
    await addFoodEntry(makeFoodEntry(food, { amountG: MAX_PORTION_COUNT, portion: { label: 'g', grams: 1, count: MAX_PORTION_COUNT } }))
    expect((await getFoodById(food))!.portions).toHaveLength(MAX_FOOD_PORTIONS)
  })

  it('beim Anlegen ist portions: null ungültig, portions: undefined gilt als nicht gesetzt', async () => {
    await expectValidation(addFood(makeFood({ portions: null as never })), 'portions')
    const id = await addFood(makeFood({ portions: undefined }))
    expect(Object.keys((await getFoodById(id))!)).not.toContain('portions')
    await expectValidation(updateFood(id, { portions: undefined }), 'portions')
  })

  it('null entfernt nur die Portionsfelder; bei anderen Feldern bleibt es ein Fehler', async () => {
    const id = await addFood(makeFood())
    await expectValidation(updateFood(id, { name: null as never }), 'name')
  })
})

describe('K30: bestehende Daten', () => {
  it('Summen: alte (nur g) und neue Einträge mit portion rechnen gleich nur mit amountG', async () => {
    const food = await addFood(makeFood({ kcal: 100, protein: 10, carbs: 20, fat: 5 }))
    await addFoodEntry(makeFoodEntry(food, { amountG: 80 }))
    // 0,4 g Abweichung: gerechnet wird mit amountG (120,4), nicht mit count × grams
    await addFoodEntry(makeFoodEntry(food, { amountG: 120.4, portion: TWO, createdAt: 2_000 }))
    const items = await getFoodEntriesByDate('2026-01-15')
    expect(Object.keys(items[0]!.entry)).not.toContain('portion')
    expect(daySummary(items).total).toEqual({ kcal: 200, protein: 20, carbs: 40.1, fat: 10 })
  })

  it('eine Datenbank im Stand vor K30 (Schema 1, ohne die Felder) wird unverändert geöffnet und lässt sich ergänzen', async () => {
    const name = 'k30-alt'
    await Dexie.delete(name)
    const old = new Dexie(name)
    // wörtliche Kopie des bisherigen Schemas
    old.version(1).stores({
      exercises: '++id, name',
      workouts: '++id, date',
      workoutSets: '++id, workoutId, exerciseId, [workoutId+exerciseId]',
      templates: '++id',
      foods: '++id, name',
      foodEntries: '++id, date, foodId',
      bodyWeights: '++id, &date',
      settings: 'key',
    })
    await old.open()
    const oldFood = { id: 4, name: 'Quark', kcal: 67, protein: 12, carbs: 4, fat: 0.3 }
    const oldEntry = { id: 9, date: '2026-01-05', foodId: 4, amountG: 80, createdAt: 1 }
    await old.table('foods').add(oldFood)
    await old.table('foodEntries').add(oldEntry)
    old.close()

    const now = new FitnessDb(name)
    await now.open()
    expect(now.verno).toBe(1)
    expect(await now.foods.toArray()).toEqual([oldFood])
    expect(await now.foodEntries.toArray()).toEqual([oldEntry])
    await now.foods.update(4, { portions: [SLICE] })
    expect((await now.foods.get(4))!.portions).toEqual([SLICE])
    now.close()
    await Dexie.delete(name)
  })
})

describe('K30: Import prüft die neuen Felder', () => {
  const food = { id: 1, name: 'Brot', kcal: 250, protein: 8, carbs: 48, fat: 2 }
  const entry = { id: 1, date: '2026-01-05', foodId: 1, amountG: 120, createdAt: 1 }
  const data = (foods: unknown[], foodEntries: unknown[]) => ({
    exercises: [],
    workouts: [],
    workoutSets: [],
    templates: [],
    foods,
    foodEntries,
    bodyWeights: [],
    settings: [],
  })

  it('Rundlauf über die Datenbank behält portions und portion', async () => {
    const id = await addFood(makeFood({ portions: [SLICE] }))
    await addFoodEntry(makeFoodEntry(id, { amountG: 120, portion: TWO }))
    const before = await getAllTableData()
    const viaJson = JSON.parse(JSON.stringify(before)) as unknown
    await resetDb()
    await replaceAllTableData(viaJson)
    expect(await getAllTableData()).toEqual(before)
    expect(before.foods[0]!.portions).toEqual([SLICE])
    expect(before.foodEntries[0]!.portion).toEqual(TWO)
  })

  it('Daten ohne die Felder bekommen sie nicht dazu; eine leere Liste wird weggelassen', () => {
    const out = validateTableData(data([food, { ...food, id: 2, portions: [] }], [entry]))
    expect(out.foods).toEqual([food, { ...food, id: 2 }])
    expect(Object.keys(out.foods[1]!)).not.toContain('portions')
    expect(out.foodEntries).toEqual([entry])
  })

  it('Labels werden auch beim Import getrimmt', () => {
    const out = validateTableData(
      data([{ ...food, portions: [{ label: '  Scheibe ', grams: 50 }] }], [{ ...entry, portion: { label: ' Stück  ', grams: 60, count: 2 } }]),
    )
    expect(out.foods[0]!.portions).toEqual([SLICE])
    expect(out.foodEntries[0]!.portion).toEqual(TWO)
  })

  it('unpassende portion wird verworfen statt die Sicherung abzulehnen; in der Datenbank bleibt kein leerer Schlüssel', async () => {
    const bad = data(
      [food, { ...food, id: 2, portions: [] }],
      [{ ...entry, portion: TWO }, { ...entry, id: 2, amountG: 60, portion: TWO }],
    )
    expect(validateTableData(bad).foodEntries[1]).toEqual({ ...entry, id: 2, amountG: 60 })
    await replaceAllTableData(bad)
    const rows = await getAllTableData()
    expect(rows.foodEntries.map((r) => Object.keys(r).includes('portion'))).toEqual([true, false])
    expect(Object.keys(rows.foods[1]!)).not.toContain('portions')
  })

  it('nach einer Fremdänderung (alter Stand ändert nur amountG) bleibt der Export importierbar', async () => {
    const id = await addFood(makeFood())
    const entryId = await addFoodEntry(makeFoodEntry(id, { amountG: 120, portion: TWO }))
    await db.foodEntries.update(entryId, { amountG: 300 })
    const text = serializeExport(buildExport(await getAllTableData(), new Date(2026, 10, 27)))
    await resetDb()
    await replaceAllTableData(parseImport(text).data)
    const [restored] = await getAllFoodEntries()
    expect(restored!.amountG).toBe(300)
    expect(Object.keys(restored!)).not.toContain('portion')
  })

  it.each([
    ['grams 0', data([{ ...food, portions: [{ label: 'x', grams: 0 }] }], []), /Tabelle "foods", Index 0, Feld "portions\[0\]\.grams"/],
    ['portions null', data([{ ...food, portions: null }], []), /Feld "portions": erwartet eine Liste/],
    ['doppelte Labels', data([{ ...food, portions: [SLICE, SLICE] }], []), /gibt es doppelt/],
    ['Zusatzschlüssel', data([food], [{ ...entry, portion: { ...TWO, x: 1 } }]), /Tabelle "foodEntries", Index 0, Feld "portion\.x": ist kein bekanntes Feld/],
    ['count fehlt', data([food], [{ ...entry, portion: { label: 'Stück', grams: 60 } }]), /Feld "portion\.count"/],
    ['portion null an Index 1', data([food], [entry, { ...entry, id: 2, portion: null }]), /Tabelle "foodEntries", Index 1, Feld "portion"/],
    ['portions null an Index 1', data([food, { ...food, id: 2, portions: null }], []), /Tabelle "foods", Index 1, Feld "portions"/],
    ['Groß/klein-Dubletten', data([{ ...food, portions: [SLICE, { label: ' scheibe ', grams: 1 }] }], []), /Feld "portions\[1\]\.label"/],
  ])('lehnt ab: %s; der alte Bestand bleibt', async (_n, bad, message) => {
    await addFood(makeFood())
    const before = await getAllTableData()
    expect(() => validateTableData(bad)).toThrow(InvalidTableDataError)
    expect(() => validateTableData(bad)).toThrow(message)
    await expect(replaceAllTableData(bad)).rejects.toThrow(InvalidTableDataError)
    expect(await getAllTableData()).toEqual(before)
  })
})
