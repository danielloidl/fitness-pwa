import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { InvalidTableDataError, ValidationError } from './errors'
import { addExercise, updateExercise } from './exercises'
import { addFood, updateFood } from './foods'
import { addFoodEntry, updateFoodEntry } from './foodEntries'
import { addSet, addWorkout, updateSet, updateWorkout } from './workouts'
import { addTemplate, updateTemplate } from './templates'
import { upsertBodyWeightByDate } from './bodyWeights'
import { setDailyGoal, setSetting } from './settings'
import { getAllTableData, replaceAllTableData } from './tables'
import { MAX_ID } from './rules'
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

interface Ctx {
  ex: number
  workout: number
  food: number
  set: number
  template: number
  entry: number
}

async function fixtures(): Promise<Ctx> {
  const ex = await addExercise(makeExercise())
  const workout = await addWorkout(makeWorkout())
  const set = await addSet(makeSet(workout, ex))
  const template = await addTemplate(makeTemplate({ items: [{ exerciseId: ex, sets: 3 }] }))
  const food = await addFood(makeFood())
  const entry = await addFoodEntry(makeFoodEntry(food))
  await upsertBodyWeightByDate('2026-01-15', 82.5)
  await setDailyGoal({ kcal: 2500, protein: 150, carbs: 280, fat: 70 })
  await setSetting('theme', 'dark')
  return { ex, workout, food, set, template, entry }
}

async function expectValidation(p: Promise<unknown>, field: string): Promise<void> {
  const err = await p.then(
    () => undefined,
    (e: unknown) => e,
  )
  expect(err).toBeInstanceOf(ValidationError)
  expect((err as ValidationError).field).toBe(field)
}

async function roundTrip(): Promise<void> {
  const before = await getAllTableData()
  const viaJson = JSON.parse(JSON.stringify(before)) as unknown
  await resetDb()
  await replaceAllTableData(viaJson)
  expect(await getAllTableData()).toEqual(before)
}

// [Name, valide Daten, add-Funktion]
type AddCase = [string, (c: Ctx) => Record<string, unknown>, (data: never) => Promise<unknown>]
const addCases: AddCase[] = [
  ['addExercise', () => makeExercise(), addExercise],
  ['addWorkout', () => makeWorkout(), addWorkout],
  ['addSet', (c) => makeSet(c.workout, c.ex), addSet],
  ['addTemplate', (c) => makeTemplate({ items: [{ exerciseId: c.ex, sets: 2 }] }), addTemplate],
  ['addFood', () => makeFood(), addFood],
  ['addFoodEntry', (c) => makeFoodEntry(c.food), addFoodEntry],
]

describe('Schreib-API (a): add nimmt nur bekannte Felder', () => {
  it.each(addCases)('%s: Zusatzfeld wird mit ValidationError abgelehnt', async (_n, data, add) => {
    const c = await fixtures()
    const before = await getAllTableData()
    await expectValidation(add({ ...data(c), zusatz: 'x'.repeat(500) } as never), 'zusatz')
    expect(await getAllTableData()).toEqual(before)
  })

  it.each(addCases)('%s: mitgegebene id wird mit ValidationError abgelehnt (kein ConstraintError)', async (_n, data, add) => {
    const c = await fixtures()
    const before = await getAllTableData()
    await expectValidation(add({ ...data(c), id: 1 } as never), 'id')
    expect(await getAllTableData()).toEqual(before)
  })

  it.each(addCases)('%s: null und Nicht-Objekte werden mit ValidationError abgelehnt', async (_n, _d, add) => {
    await fixtures()
    for (const bad of [null, undefined, 5, 'x', []]) {
      await expect(add(bad as never)).rejects.toBeInstanceOf(ValidationError)
    }
  })

  it('addExercise(vorhandene Übung) scheitert mit ValidationError', async () => {
    const id = await addExercise(makeExercise())
    const existing = await db.exercises.get(id)
    await expectValidation(addExercise(existing as never), 'id')
  })

  it('geerbte Eigenschaften zählen nicht', async () => {
    const proto = makeExercise()
    const inheriting = Object.create(proto) as never
    await expect(addExercise(inheriting)).rejects.toBeInstanceOf(ValidationError)
  })
})

type UpdateCase = [string, (c: Ctx) => number, (id: number, changes: never) => Promise<unknown>, string, unknown]
const updateCases: UpdateCase[] = [
  ['updateExercise', (c) => c.ex, updateExercise, 'name', 'Neu'],
  ['updateWorkout', (c) => c.workout, updateWorkout, 'note', 'Neu'],
  ['updateSet', (c) => c.set, updateSet, 'reps', 9],
  ['updateTemplate', (c) => c.template, updateTemplate, 'name', 'Neu'],
  ['updateFood', (c) => c.food, updateFood, 'name', 'Neu'],
  ['updateFoodEntry', (c) => c.entry, updateFoodEntry, 'amountG', 9],
]

describe('Schreib-API (a): update lehnt Unbekanntes ab', () => {
  it.each(updateCases)('%s: Zusatzfeld, id, Keypath, undefined, null', async (_n, id, update, field, value) => {
    const c = await fixtures()
    const before = await getAllTableData()
    const target = id(c)
    await expectValidation(update(target, { [field]: value, zusatz: 1 } as never), 'zusatz')
    await expectValidation(update(target, { id: 99 } as never), 'id')
    await expectValidation(update(target, { 'items.0.sets': 5 } as never), 'items.0.sets')
    await expectValidation(update(target, { [`${field}.x`]: 5 } as never), `${field}.x`)
    await expectValidation(update(target, { [field]: undefined } as never), field)
    await expectValidation(update(target, null as never), 'data')
    await expectValidation(update(target, 5 as never), 'data')
    expect(await getAllTableData()).toEqual(before)
    // gültige Änderung geht weiterhin
    expect(await update(target, { [field]: value } as never)).toBe(1)
  })

  it('updateTemplate: items nie undefined, nur gültige Liste', async () => {
    const c = await fixtures()
    const before = await getAllTableData()
    await expectValidation(updateTemplate(c.template, { items: undefined }), 'items')
    await expectValidation(updateTemplate(c.template, { items: 'x' as never }), 'items')
    expect(await getAllTableData()).toEqual(before)
    await roundTrip()
  })

  it('updateWorkout darf optionale Felder nicht über undefined löschen', async () => {
    const id = await addWorkout(makeWorkout({ endedAt: 5_000, note: 'x' }))
    await expectValidation(updateWorkout(id, { endedAt: undefined }), 'endedAt')
    expect((await db.workouts.get(id))?.endedAt).toBe(5_000)
  })
})

describe('Round-Trip über alle Tabellen mit Randfällen', () => {
  it('nach abgelehnten Schreibversuchen bleibt der Bestand exportier- und importierbar', async () => {
    const c = await fixtures()
    await expectValidation(addExercise({ ...makeExercise(), id: 7 } as never), 'id')
    await expectValidation(addSet({ ...makeSet(c.workout, c.ex), extra: 1 } as never), 'extra')
    await expectValidation(updateTemplate(c.template, { items: undefined }), 'items')
    await roundTrip()
    const data = await getAllTableData()
    for (const row of data.exercises) expect(Object.keys(row).sort()).toEqual(['createdAt', 'id', 'muscleGroup', 'name'])
  })

  it('Grenzwerte aller Tabellen', async () => {
    const ex = await addExercise(makeExercise({ createdAt: 0 }))
    const w = await addWorkout(makeWorkout({ date: '1900-01-01', startedAt: 0, endedAt: 0 }))
    await addSet(makeSet(w, ex, { weightKg: 0, reps: 0, order: 0, createdAt: 0 }))
    await addTemplate(makeTemplate({ items: [] }))
    const f = await addFood(makeFood({ kcal: 0, protein: 0, carbs: 0, fat: 0 }))
    await addFoodEntry(makeFoodEntry(f, { date: '9999-12-31', amountG: 0.1 }))
    await upsertBodyWeightByDate('2024-02-29', 0.1)
    await setDailyGoal({ kcal: 0, protein: 0, carbs: 0, fat: 0 })
    await roundTrip()
  })
})

describe('(b) id-Obergrenze', () => {
  const exercise = (id: number) => ({ id, name: 'E', muscleGroup: 'Brust', createdAt: 1 })
  const emptyExport = () => Object.fromEntries(['exercises', 'workouts', 'workoutSets', 'templates', 'foods', 'foodEntries', 'bodyWeights', 'settings'].map((n) => [n, []]))

  // resetDb leert Tabellen, setzt aber den ++id-Generator von IndexedDB nicht zurück. Diese Tests bringen ihn gezielt
  // in die Nähe der Grenze, deshalb beginnt jeder mit einer frischen Datenbank.
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  it('MAX_ID ist 2^30', () => {
    expect(MAX_ID).toBe(2 ** 30)
  })

  it('Import: id 2^30 gültig, 2^30 + 1 ungültig', async () => {
    await replaceAllTableData({ ...emptyExport(), exercises: [exercise(2 ** 30)] })
    expect((await getAllTableData()).exercises[0]?.id).toBe(2 ** 30)
    await expect(replaceAllTableData({ ...emptyExport(), exercises: [exercise(2 ** 30 + 1)] })).rejects.toBeInstanceOf(
      InvalidTableDataError,
    )
    expect((await getAllTableData()).exercises[0]?.id).toBe(2 ** 30) // alter Stand bleibt
  })

  it('Bestand mit max. id 2^30: ein weiteres add vergibt KEINE ungültige id, Export bleibt importierbar', async () => {
    await replaceAllTableData({ ...emptyExport(), exercises: [exercise(2 ** 30)] })
    await expectValidation(addExercise(makeExercise({ name: 'Zu viel' })), 'id')
    expect(await db.exercises.count()).toBe(1)
    await roundTrip()
  })

  it('Kette: Import mit max. id 2^30 − 1 → add (2^30) → Export → Import', async () => {
    await replaceAllTableData({ ...emptyExport(), exercises: [exercise(2 ** 30 - 1)] })
    const id = await addExercise(makeExercise({ name: 'Letzte' }))
    expect(id).toBe(2 ** 30)
    await roundTrip()
  })

  it('gilt für alle Tabellen mit ++id, auch für upsertBodyWeightByDate', async () => {
    await replaceAllTableData({
      ...emptyExport(),
      bodyWeights: [{ id: 2 ** 30, date: '2026-01-01', kg: 80 }],
    })
    await expectValidation(upsertBodyWeightByDate('2026-01-02', 81), 'id')
    expect(await db.bodyWeights.count()).toBe(1)
    // Überschreiben eines vorhandenen Tages vergibt keine neue id und bleibt erlaubt
    expect(await upsertBodyWeightByDate('2026-01-01', 79)).toBe(2 ** 30)
    await roundTrip()
  })
})

describe('Fehlermeldungen', () => {
  it('lange Werte werden in Meldungen auf 80 Zeichen gekürzt', async () => {
    const err = await addExercise(makeExercise({ muscleGroup: 'x'.repeat(5_000) as never })).catch((e: unknown) => e)
    const message = (err as Error).message
    expect(message).toContain('x'.repeat(70))
    expect(message).not.toContain('x'.repeat(81))
    expect(message).toContain('…')
  })
})
