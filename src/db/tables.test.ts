import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from './db'
import { InvalidTableDataError } from './errors'
import { ALL_TABLES, TABLE_NAMES, getAllTableData, replaceAllTableData, validateTableData } from './tables'
import type { TableData } from './tables'
import { addExercise } from './exercises'
import { addSet, addWorkout } from './workouts'
import { addTemplate } from './templates'
import { addFood } from './foods'
import { addFoodEntry } from './foodEntries'
import { upsertBodyWeightByDate } from './bodyWeights'
import { setDailyGoal } from './settings'
import {
  makeExercise,
  makeFood,
  makeFoodEntry,
  makeSet,
  makeTemplate,
  makeWorkout,
  resetDb,
} from './testing'

beforeEach(resetDb)

async function seed() {
  const ex = await addExercise(makeExercise())
  const w = await addWorkout(makeWorkout())
  await addSet(makeSet(w, ex, { weightKg: 82.5 }))
  await addTemplate(makeTemplate({ items: [{ exerciseId: ex, sets: 3 }] }))
  const f = await addFood(makeFood())
  await addFoodEntry(makeFoodEntry(f))
  await upsertBodyWeightByDate('2026-01-15', 82.5)
  await setDailyGoal({ kcal: 2500, protein: 150, carbs: 280, fat: 70 })
}

/** Tiefe Kopie eines gültigen Exports, die ein Test gezielt kaputt macht. */
async function validExport(): Promise<TableData> {
  await seed()
  return JSON.parse(JSON.stringify(await getAllTableData())) as TableData
}

describe('Tabellenliste', () => {
  it('TABLE_NAMES entspricht exakt den Tabellen der Datenbank', () => {
    expect([...TABLE_NAMES].sort()).toEqual(db.tables.map((t) => t.name).sort())
    expect(ALL_TABLES).toBe(TABLE_NAMES)
  })
})

describe('getAllTableData', () => {
  it('liefert alle Tabellen, leer als leere Arrays', async () => {
    const data = await getAllTableData()
    expect(Object.keys(data).sort()).toEqual([...TABLE_NAMES].sort())
    for (const name of TABLE_NAMES) expect(data[name]).toEqual([])
  })
})

describe('replaceAllTableData', () => {
  it('Round-Trip: Export, Leeren, Import stellt alles inkl. originaler ids wieder her', async () => {
    // ids künstlich verschieben, damit "neu vergeben" auffallen würde
    await db.exercises.add({ name: 'Wegwerf', muscleGroup: 'Bauch', createdAt: 1 })
    await db.exercises.clear()
    await seed()
    const before = await getAllTableData()
    expect(before.exercises[0]?.id).toBeGreaterThan(1)

    await resetDb()
    expect((await getAllTableData()).exercises).toEqual([])

    await replaceAllTableData(JSON.parse(JSON.stringify(before)))
    expect(await getAllTableData()).toEqual(before)

    // Auto-Increment läuft nach dem Import hinter der höchsten id weiter
    const newId = await addExercise(makeExercise({ name: 'Neu' }))
    expect(newId).toBeGreaterThan(before.exercises[0]!.id)
  })

  it('ersetzt vorhandene Daten vollständig', async () => {
    await seed()
    const snapshot = await getAllTableData()
    await addExercise(makeExercise({ name: 'Überzählig' }))
    await replaceAllTableData(snapshot)
    expect(await getAllTableData()).toEqual(snapshot)
  })

  it('ein leerer Bestand ist gültig und leert die Datenbank', async () => {
    await seed()
    const empty = Object.fromEntries(TABLE_NAMES.map((n) => [n, []]))
    await replaceAllTableData(empty)
    const after = await getAllTableData()
    for (const name of TABLE_NAMES) expect(after[name]).toEqual([])
  })

  it('Rollback in der Transaktion: ein Fehler beim Schreiben der letzten Tabelle macht auch das Leeren und frühere Tabellen rückgängig', async () => {
    await seed()
    const before = await getAllTableData()
    // Inhaltlich gültig, aber das Schreiben der letzten Tabelle (settings) schlägt in der Transaktion fehl –
    // simuliert (z. B. Speicher voll), nachdem alle Tabellen schon geleert und die vorherigen neu befüllt sind.
    const replacement: TableData = {
      exercises: [{ id: 77, name: 'Neu', muscleGroup: 'Brust', createdAt: 1 }],
      workouts: [],
      workoutSets: [],
      templates: [],
      foods: [],
      foodEntries: [],
      bodyWeights: [],
      settings: [{ key: 'theme', value: 'dark' }],
    }
    expect(() => validateTableData(replacement)).not.toThrow()
    // Innerhalb einer Transaktion liefert db.table() eine transaktionsgebundene Kopie, daher auf dem gemeinsamen Prototyp abfangen.
    type Bulk = { bulkAdd: (this: { name: string }, ...args: unknown[]) => Promise<unknown> }
    const proto = Object.getPrototypeOf(db.settings) as Bulk
    const original = proto.bulkAdd
    let failedOnce = false
    const spy = vi.spyOn(proto, 'bulkAdd').mockImplementation(function (this: { name: string }, ...args: unknown[]) {
      if (this.name === 'settings' && !failedOnce) {
        failedOnce = true
        return Promise.reject(new Error('Speicher voll'))
      }
      return original.apply(this, args)
    })
    try {
      const err = await replaceAllTableData(replacement).catch((e: unknown) => e)
      expect(failedOnce).toBe(true)
      expect(err).toMatchObject({ message: 'Speicher voll' })
    } finally {
      spy.mockRestore()
    }
    expect(await getAllTableData()).toEqual(before) // Leeren und erste Tabellen wurden zurückgerollt
    // Ohne den simulierten Fehler klappt derselbe Import
    await replaceAllTableData(replacement)
    expect((await getAllTableData()).exercises.map((e) => e.id)).toEqual([77])
  })
})

describe('validateTableData', () => {
  it('akzeptiert einen echten Export und gibt ihn getypt zurück', async () => {
    const data = await validExport()
    expect(validateTableData(data)).toEqual(data)
  })

  it('berührt die Datenbank nicht', async () => {
    await seed()
    const before = await getAllTableData()
    validateTableData({ ...Object.fromEntries(TABLE_NAMES.map((n) => [n, []])) })
    expect(await getAllTableData()).toEqual(before)
  })

  it('akzeptiert workouts.templateId, das ins Leere zeigt (ausdrücklich erlaubt)', async () => {
    const data = await validExport()
    data.workouts[0]!.templateId = 4711
    expect(() => validateTableData(data)).not.toThrow()
  })

  // Jede Regel: wirft InvalidTableDataError mit Hinweis auf Tabelle/Index, und replaceAllTableData lässt den Bestand unverändert.
  type Case = [name: string, mutate: (d: TableData) => void, message: RegExp]
  const cases: Case[] = [
    ['fehlende id', (d) => { delete (d.exercises[0] as Partial<typeof d.exercises[0]>).id }, /exercises.*Index 0.*"id"/],
    ['id als String', (d) => { (d.foods[0] as unknown as Record<string, unknown>).id = '1' }, /foods.*Index 0.*"id"/],
    ['id kleiner 1', (d) => { d.templates[0]!.id = 0 }, /templates.*Index 0.*"id"/],
    ['id mit Nachkommastelle', (d) => { d.workouts[0]!.id = 1.5 }, /workouts.*Index 0.*"id"/],
    ['doppelte id', (d) => { d.exercises.push({ ...d.exercises[0]! }) }, /exercises.*Index 1.*doppelte id/],
    ['Eintrag kein Objekt', (d) => { (d.foods as unknown[]).push(42) }, /foods.*Index 1.*kein einfaches Objekt/],
    ['Datum im falschen Format', (d) => { d.workouts[0]!.date = '15.01.2026' }, /workouts.*Index 0.*"date"/],
    ['unmöglicher Kalendertag', (d) => { d.foodEntries[0]!.date = '2026-02-30' }, /foodEntries.*Index 0.*"date"/],
    ['doppelter Tag im Körpergewicht', (d) => { d.bodyWeights.push({ id: Math.max(...d.bodyWeights.map((b) => b.id)) + 1, date: d.bodyWeights[0]!.date, kg: 80 }) }, /bodyWeights.*Index 1.*Tag/],
    ['Zahl als Text', (d) => { (d.workoutSets[0] as unknown as Record<string, unknown>).reps = '8' }, /workoutSets.*Index 0.*"reps"/],
    ['Zahl nicht endlich', (d) => { d.bodyWeights[0]!.kg = Infinity }, /bodyWeights.*"kg"/],
    ['Zahl NaN', (d) => { d.foods[0]!.kcal = NaN }, /foods.*"kcal"/],
    ['leerer Name', (d) => { d.foods[0]!.name = '  ' }, /foods.*"name"/],
    ['Name kein Text', (d) => { (d.exercises[0] as unknown as Record<string, unknown>).name = 5 }, /exercises.*"name"/],
    ['unbekannte Muskelgruppe', (d) => { (d.exercises[0] as unknown as Record<string, unknown>).muscleGroup = 'Nacken' }, /exercises.*"muscleGroup".*Nacken/],
    ['optionales Feld mit falschem Typ', (d) => { (d.workouts[0] as unknown as Record<string, unknown>).endedAt = 'später' }, /workouts.*"endedAt"/],
    ['verwaister Satz (Training)', (d) => { d.workoutSets[0]!.workoutId = 999 }, /workoutSets.*Index 0.*"workoutId".*Training.*999/],
    ['verwaister Satz (Übung)', (d) => { d.workoutSets[0]!.exerciseId = 999 }, /workoutSets.*Index 0.*"exerciseId".*Übung.*999/],
    ['verwaister Essenseintrag', (d) => { d.foodEntries[0]!.foodId = 999 }, /foodEntries.*Index 0.*"foodId".*Lebensmittel.*999/],
    ['Vorlage verweist auf fehlende Übung', (d) => { d.templates[0]!.items.push({ exerciseId: 999, sets: 1 }) }, /templates.*Index 0.*items\[1\].*999/],
    ['Vorlage: items keine Liste', (d) => { (d.templates[0] as unknown as Record<string, unknown>).items = 'x' }, /templates.*"items"/],
    ['Vorlage: Position mit falschem Satzanzahl-Typ', (d) => { (d.templates[0]!.items[0] as unknown as Record<string, unknown>).sets = 'drei' }, /templates.*sets/],
    ['Einstellung ohne Schlüssel', (d) => { d.settings.push({ key: '', value: 1 }) }, /settings.*"key"/],
    ['doppelter Einstellungsschlüssel', (d) => { d.settings.push({ ...d.settings[0]! }) }, /settings.*doppelter Schlüssel/],
    ['Tabelle fehlt', (d) => { delete (d as Partial<TableData>).foods }, /Tabelle "foods" fehlt/],
    ['Tabelle ist kein Array', (d) => { (d as unknown as Record<string, unknown>).workouts = {} }, /Tabelle "workouts".*Array/],
    // Vorlagenpositionen
    ['Position kein Objekt', (d) => { (d.templates[0]!.items as unknown[]).push(5) }, /templates.*Index 0.*items\[1\].*kein Objekt/],
    ['Position: exerciseId als Text', (d) => { (d.templates[0]!.items[0] as unknown as Record<string, unknown>).exerciseId = 'x' }, /items\[0\]\.exerciseId/],
    ['Position: exerciseId 0', (d) => { d.templates[0]!.items[0]!.exerciseId = 0 }, /items\[0\]\.exerciseId/],
    ['Position: sets NaN', (d) => { d.templates[0]!.items[0]!.sets = NaN }, /items\[0\]\.sets/],
    ['Position: sets 0', (d) => { d.templates[0]!.items[0]!.sets = 0 }, /items\[0\]\.sets/],
    ['Position: sets nicht ganzzahlig', (d) => { d.templates[0]!.items[0]!.sets = 2.5 }, /items\[0\]\.sets/],
    // optionale Felder
    ['optionaler Text mit Zahl (note)', (d) => { (d.workouts[0] as unknown as Record<string, unknown>).note = 5 }, /workouts.*"note"/],
    ['optionaler Verweis als Text (templateId)', (d) => { (d.workouts[0] as unknown as Record<string, unknown>).templateId = 'x' }, /workouts.*"templateId"/],
    ['optionaler Verweis 0 (templateId)', (d) => { d.workouts[0]!.templateId = 0 }, /workouts.*"templateId"/],
    ['null statt optionalem Feld', (d) => { (d.workouts[0] as unknown as Record<string, unknown>).endedAt = null }, /workouts.*"endedAt"/],
    // Pflichtfelder und Typen
    ['fehlendes Pflichtfeld', (d) => { delete (d.workoutSets[0] as Partial<typeof d.workoutSets[0]>).weightKg }, /workoutSets.*Index 0.*"weightKg"/],
    ['Datum kein String', (d) => { (d.workouts[0] as unknown as Record<string, unknown>).date = 20260115 }, /workouts.*"date"/],
    ['Datum vor 1900', (d) => { d.bodyWeights[0]!.date = '1899-12-31' }, /bodyWeights.*"date"/],
    ['Einstellungsschlüssel als Zahl', (d) => { (d.settings[0] as unknown as Record<string, unknown>).key = 5 }, /settings.*"key"/],
    // ids
    ['id über 2^53 (unsicher)', (d) => { d.foods[0]!.id = 2 ** 53 }, /foods.*"id"/],
    ['id über 2^31-1', (d) => { d.foods[0]!.id = 2 ** 31 }, /foods.*"id"/],
    // Wertebereiche
    ['weightKg negativ', (d) => { d.workoutSets[0]!.weightKg = -1 }, /workoutSets.*"weightKg"/],
    ['reps nicht ganzzahlig', (d) => { d.workoutSets[0]!.reps = 7.5 }, /workoutSets.*"reps"/],
    ['reps negativ', (d) => { d.workoutSets[0]!.reps = -1 }, /workoutSets.*"reps"/],
    ['order negativ', (d) => { d.workoutSets[0]!.order = -1 }, /workoutSets.*"order"/],
    ['kcal negativ', (d) => { d.foods[0]!.kcal = -1 }, /foods.*"kcal"/],
    ['protein negativ', (d) => { d.foods[0]!.protein = -0.1 }, /foods.*"protein"/],
    ['amountG gleich 0', (d) => { d.foodEntries[0]!.amountG = 0 }, /foodEntries.*"amountG"/],
    ['Körpergewicht gleich 0', (d) => { d.bodyWeights[0]!.kg = 0 }, /bodyWeights.*"kg"/],
    ['createdAt negativ', (d) => { d.exercises[0]!.createdAt = -5 }, /exercises.*"createdAt"/],
    ['startedAt negativ', (d) => { d.workouts[0]!.startedAt = -1 }, /workouts.*"startedAt"/],
    ['endedAt vor startedAt', (d) => { d.workouts[0]!.endedAt = d.workouts[0]!.startedAt - 1 }, /workouts.*"endedAt"/],
    ['leerer Vorlagenname', (d) => { d.templates[0]!.name = '' }, /templates.*"name"/],
    ['dailyGoal mit negativer Zahl', (d) => { d.settings[0] = { key: 'dailyGoal', value: { kcal: -1, protein: 1, carbs: 1, fat: 1 } } }, /settings.*dailyGoal\.kcal/],
    ['dailyGoal unvollständig', (d) => { d.settings[0] = { key: 'dailyGoal', value: { kcal: 2000 } } }, /settings.*dailyGoal\.protein/],
    ['Einstellungswert nicht JSON-tauglich', (d) => { d.settings.push({ key: 'x', value: () => 1 }) }, /settings.*Index 1.*nicht speicherbar/],
    ['Einstellungswert NaN', (d) => { d.settings.push({ key: 'x', value: NaN }) }, /settings.*Index 1/],
  ]

  it.each(cases)('lehnt ab: %s – und der alte Bestand bleibt unverändert', async (_name, mutate, message) => {
    const data = await validExport()
    const before = await getAllTableData()
    mutate(data)
    expect(() => validateTableData(data)).toThrow(InvalidTableDataError)
    expect(() => validateTableData(data)).toThrow(message)
    await expect(replaceAllTableData(data)).rejects.toBeInstanceOf(InvalidTableDataError)
    expect(await getAllTableData()).toEqual(before)
  })

  it('gibt eine bereinigte Kopie zurück: Zusatzfelder und unbekannte Tabellen fallen weg, das Original bleibt unberührt', async () => {
    const data = await validExport()
    const dirty = JSON.parse(JSON.stringify(data)) as Record<string, unknown[]>
    ;(dirty.exercises![0] as Record<string, unknown>).blob = 'x'.repeat(1000)
    ;(dirty.templates![0] as { items: Record<string, unknown>[] }).items[0]!.extra = 1
    ;(dirty.settings![0] as Record<string, unknown>).extra = true
    dirty.fremdeTabelle = [{ id: 1 }]
    const snapshot = JSON.stringify(dirty)

    const clean = validateTableData(dirty)
    expect(clean).toEqual(data)
    expect(Object.keys(clean).sort()).toEqual([...TABLE_NAMES].sort())
    expect(clean.exercises[0]).not.toBe(dirty.exercises![0])
    expect(JSON.stringify(dirty)).toBe(snapshot)

    await replaceAllTableData(dirty)
    const stored = await getAllTableData()
    expect(stored).toEqual(data)
    expect(Object.keys(stored.exercises[0]!).sort()).toEqual(['createdAt', 'id', 'muscleGroup', 'name'])
  })

  it('liest nur eigene Eigenschaften: geerbte Werte zählen nicht', async () => {
    const data = await validExport()
    const proto = { name: 'geerbt', kcal: 1, protein: 1, carbs: 1, fat: 1 }
    const inheriting = Object.create(proto) as Record<string, unknown>
    inheriting.id = 9
    ;(data.foods as unknown[]).push(inheriting)
    expect(() => validateTableData(data)).toThrow(InvalidTableDataError)
  })

  it('lehnt Objekte mit fremdem Prototyp ab, akzeptiert null-Prototyp', async () => {
    class Fremd { id = 5; name = 'X'; kcal = 1; protein = 1; carbs = 1; fat = 1 }
    const data = await validExport()
    ;(data.foods as unknown[]).push(new Fremd())
    expect(() => validateTableData(data)).toThrow(/kein einfaches Objekt/)

    const ok = await validExport()
    const bare = Object.assign(Object.create(null) as object, { id: 50, name: 'Bare', kcal: 1, protein: 1, carbs: 1, fat: 1 })
    ;(ok.foods as unknown[]).push(bare)
    expect(validateTableData(ok).foods.at(-1)).toEqual({ id: 50, name: 'Bare', kcal: 1, protein: 1, carbs: 1, fat: 1 })
  })

  it('Getter werden nur einmal gelesen: geprüft wird exakt, was geschrieben wird (kein TOCTOU)', async () => {
    const data = await validExport()
    let reads = 0
    const tricky = {
      id: 60,
      get name() { reads++; return reads === 1 ? 'Gültig' : '' },
      kcal: 1, protein: 1, carbs: 1, fat: 1,
    }
    ;(data.foods as unknown[]).push(tricky)
    const clean = validateTableData(data)
    expect(clean.foods.at(-1)!.name).toBe('Gültig')
    expect(reads).toBe(1)
  })

  it('__proto__ als Schlüssel in Einstellungswerten wird als gewöhnlicher Schlüssel kopiert, ohne Prototyp zu ändern', async () => {
    const data = await validExport()
    const value = JSON.parse('{"__proto__": {"polluted": true}, "a": 1}') as unknown
    data.settings.push({ key: 'custom', value })
    const clean = validateTableData(data)
    const copy = clean.settings.find((s) => s.key === 'custom')!.value as Record<string, unknown>
    expect(Object.getPrototypeOf(copy)).toBe(Object.prototype)
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
    expect(Object.keys(copy).sort()).toEqual(['__proto__', 'a'])
    expect(copy).not.toBe(value)
  })

  it('Einstellungswerte: JSON-taugliche Strukturen werden akzeptiert und tief kopiert', async () => {
    const data = await validExport()
    const value = { a: [1, 'x', true, null, { b: 2.5 }], s: 'text' }
    data.settings.push({ key: 'custom', value })
    const clean = validateTableData(data)
    const copy = clean.settings.find((s) => s.key === 'custom')!.value
    expect(copy).toEqual(value)
    expect(copy).not.toBe(value)
  })

  it('lehnt zu tief verschachtelte Einstellungswerte ab', async () => {
    const data = await validExport()
    let deep: unknown = 1
    for (let i = 0; i < 100; i++) deep = [deep]
    data.settings.push({ key: 'deep', value: deep })
    expect(() => validateTableData(data)).toThrow(/zu tief/)
  })

  it('lehnt Nicht-Objekte ab (null, Array, Text), ohne etwas zu ändern', async () => {
    await seed()
    const before = await getAllTableData()
    for (const bad of [null, [], 'x', 5, undefined]) {
      await expect(replaceAllTableData(bad)).rejects.toBeInstanceOf(InvalidTableDataError)
    }
    expect(await getAllTableData()).toEqual(before)
  })
})
