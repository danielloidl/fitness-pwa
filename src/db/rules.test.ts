import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { InvalidDateError, ValidationError } from './errors'
import { addExercise, updateExercise } from './exercises'
import { addFood, updateFood } from './foods'
import { addFoodEntry, getFoodEntriesByDate, updateFoodEntry } from './foodEntries'
import { addSet, addWorkout, getSetsByWorkout, getWorkoutById, updateSet, updateWorkout } from './workouts'
import { addTemplate, getTemplateById, updateTemplate } from './templates'
import { upsertBodyWeightByDate } from './bodyWeights'
import { getDailyGoal, getSetting, setDailyGoal, setSetting } from './settings'
import { getAllTableData, replaceAllTableData } from './tables'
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

/** Erwartet ValidationError, dessen Meldung das Feld nennt. */
async function expectInvalid(promise: Promise<unknown>, field: string): Promise<void> {
  const err = await promise.then(
    () => undefined,
    (e: unknown) => e,
  )
  expect(err).toBeInstanceOf(ValidationError)
  expect((err as ValidationError).field).toBe(field)
  expect((err as ValidationError).message).toContain(`"${field}"`)
}

describe('Schreib-API: Wertebereiche (ValidationError)', () => {
  it('Übungen', async () => {
    await expectInvalid(addExercise(makeExercise({ name: '   ' })), 'name')
    await expectInvalid(addExercise(makeExercise({ muscleGroup: 'Nacken' as never })), 'muscleGroup')
    await expectInvalid(addExercise(makeExercise({ createdAt: -1 })), 'createdAt')
    const id = await addExercise(makeExercise())
    await expectInvalid(updateExercise(id, { name: '' }), 'name')
    await expectInvalid(updateExercise(id, { muscleGroup: 'x' as never }), 'muscleGroup')
    expect(await db.exercises.count()).toBe(1)
    expect((await db.exercises.get(id))?.name).toBe('Bankdrücken')
  })

  it('Lebensmittel', async () => {
    await expectInvalid(addFood(makeFood({ name: '' })), 'name')
    await expectInvalid(addFood(makeFood({ kcal: -1 })), 'kcal')
    await expectInvalid(addFood(makeFood({ protein: NaN })), 'protein')
    await expectInvalid(addFood(makeFood({ carbs: Infinity })), 'carbs')
    await expectInvalid(addFood(makeFood({ fat: -0.5 })), 'fat')
    const id = await addFood(makeFood())
    await expectInvalid(updateFood(id, { kcal: -5 }), 'kcal')
    expect(await db.foods.count()).toBe(1)
    expect((await db.foods.get(id))?.kcal).toBe(372)
  })

  it('Trainings: Zeitstempel und endedAt ≥ startedAt', async () => {
    await expectInvalid(addWorkout(makeWorkout({ startedAt: -1 })), 'startedAt')
    await expectInvalid(addWorkout(makeWorkout({ startedAt: 2_000, endedAt: 1_000 })), 'endedAt')
    await expectInvalid(addWorkout(makeWorkout({ endedAt: NaN })), 'endedAt')
    const id = await addWorkout(makeWorkout({ startedAt: 2_000 }))
    await expectInvalid(updateWorkout(id, { endedAt: 1_000 }), 'endedAt') // gegen das gespeicherte startedAt
    await expectInvalid(updateWorkout(id, { startedAt: -5 }), 'startedAt')
    expect(await updateWorkout(id, { endedAt: 2_000 })).toBe(1)
    await expectInvalid(updateWorkout(id, { startedAt: 3_000 }), 'endedAt') // startedAt hinter gespeichertem endedAt
    expect(await db.workouts.count()).toBe(1)
    expect(await getWorkoutById(id)).toMatchObject({ startedAt: 2_000, endedAt: 2_000 })
  })

  it('Trainings: ungültiges Datum bleibt InvalidDateError', async () => {
    await expect(addWorkout(makeWorkout({ date: '1899-12-31' }))).rejects.toBeInstanceOf(InvalidDateError)
  })

  it('Sätze', async () => {
    const ex = await addExercise(makeExercise())
    const w = await addWorkout(makeWorkout())
    await expectInvalid(addSet(makeSet(w, ex, { weightKg: -1 })), 'weightKg')
    await expectInvalid(addSet(makeSet(w, ex, { reps: 7.5 })), 'reps')
    await expectInvalid(addSet(makeSet(w, ex, { reps: -1 })), 'reps')
    await expectInvalid(addSet(makeSet(w, ex, { order: -1 })), 'order')
    await expectInvalid(addSet(makeSet(w, ex, { order: 1.5 })), 'order')
    await expectInvalid(addSet(makeSet(w, ex, { createdAt: -1 })), 'createdAt')
    const id = await addSet(makeSet(w, ex))
    await expectInvalid(updateSet(id, { weightKg: -2 }), 'weightKg')
    await expectInvalid(updateSet(id, { reps: 0.5 }), 'reps')
    expect(await getSetsByWorkout(w)).toHaveLength(1)
    expect((await getSetsByWorkout(w))[0]).toMatchObject({ weightKg: 60, reps: 8 })
  })

  it('Vorlagen', async () => {
    const ex = await addExercise(makeExercise())
    await expectInvalid(addTemplate(makeTemplate({ name: ' ' })), 'name')
    await expectInvalid(addTemplate(makeTemplate({ items: [{ exerciseId: ex, sets: 0 }] })), 'items[0].sets')
    await expectInvalid(addTemplate(makeTemplate({ items: [{ exerciseId: ex, sets: 2.5 }] })), 'items[0].sets')
    await expectInvalid(addTemplate(makeTemplate({ items: [{ exerciseId: 0, sets: 3 }] })), 'items[0].exerciseId')
    await expectInvalid(addTemplate(makeTemplate({ items: 'x' as never })), 'items')
    const id = await addTemplate(makeTemplate({ items: [{ exerciseId: ex, sets: 3 }] }))
    await expectInvalid(updateTemplate(id, { name: '' }), 'name')
    await expectInvalid(updateTemplate(id, { items: [{ exerciseId: ex, sets: -1 }] }), 'items[0].sets')
    expect(await db.templates.count()).toBe(1)
    expect((await getTemplateById(id))?.items).toEqual([{ exerciseId: ex, sets: 3 }])
  })

  it('Essenseinträge', async () => {
    const f = await addFood(makeFood())
    await expectInvalid(addFoodEntry(makeFoodEntry(f, { amountG: 0 })), 'amountG')
    await expectInvalid(addFoodEntry(makeFoodEntry(f, { amountG: -10 })), 'amountG')
    await expectInvalid(addFoodEntry(makeFoodEntry(f, { createdAt: -1 })), 'createdAt')
    const id = await addFoodEntry(makeFoodEntry(f))
    await expectInvalid(updateFoodEntry(id, { amountG: 0 }), 'amountG')
    expect(await db.foodEntries.count()).toBe(1)
    expect((await db.foodEntries.get(id))?.amountG).toBe(100)
  })

  it('Körpergewicht', async () => {
    await expectInvalid(upsertBodyWeightByDate('2026-01-15', 0), 'kg')
    await expectInvalid(upsertBodyWeightByDate('2026-01-15', -80), 'kg')
    await expectInvalid(upsertBodyWeightByDate('2026-01-15', NaN), 'kg')
    expect(await db.bodyWeights.count()).toBe(0)
  })

  it('Einstellungen: leerer Schlüssel, Funktionen, dailyGoal', async () => {
    await expectInvalid(setSetting('', 1), 'key')
    await expectInvalid(setSetting('x', () => 1), 'value')
    await expectInvalid(setSetting('x', { f: () => 1 }), 'value.f')
    await expectInvalid(setSetting('x', undefined), 'value')
    await expectInvalid(setSetting('x', NaN), 'value')
    await expectInvalid(setDailyGoal({ kcal: -1, protein: 1, carbs: 1, fat: 1 }), 'dailyGoal.kcal')
    await expectInvalid(setDailyGoal({ kcal: 1, protein: NaN, carbs: 1, fat: 1 }), 'dailyGoal.protein')
    await expectInvalid(setSetting('dailyGoal', 'viel'), 'dailyGoal')
    expect(await db.settings.count()).toBe(0)
  })

  it('getDailyGoal liefert bei kaputt gespeichertem Wert undefined statt Müll', async () => {
    await db.settings.put({ key: 'dailyGoal', value: { kcal: 'viel' } })
    expect(await getDailyGoal()).toBeUndefined()
    await db.settings.put({ key: 'dailyGoal', value: 42 })
    expect(await getDailyGoal()).toBeUndefined()
    await setDailyGoal({ kcal: 2000, protein: 100, carbs: 200, fat: 60 })
    expect(await getDailyGoal()).toEqual({ kcal: 2000, protein: 100, carbs: 200, fat: 60 })
  })

  it('setDailyGoal speichert nur die vier Felder', async () => {
    await setDailyGoal({ kcal: 1, protein: 2, carbs: 3, fat: 4, extra: 'x' } as never)
    expect(await getSetting('dailyGoal')).toEqual({ kcal: 1, protein: 2, carbs: 3, fat: 4 })
  })
})

describe('Positive Schreibpfade', () => {
  it('updateFoodEntry mit gültiger neuer foodId', async () => {
    const a = await addFood(makeFood({ name: 'A' }))
    const b = await addFood(makeFood({ name: 'B' }))
    const id = await addFoodEntry(makeFoodEntry(a))
    expect(await updateFoodEntry(id, { foodId: b, date: '2026-01-20', amountG: 55.5 })).toBe(1)
    expect((await getFoodEntriesByDate('2026-01-20'))[0]).toMatchObject({
      entry: { id, foodId: b, amountG: 55.5 },
      food: { name: 'B' },
    })
  })

  it('updateSet mit gültiger neuer exerciseId', async () => {
    const a = await addExercise(makeExercise({ name: 'A' }))
    const b = await addExercise(makeExercise({ name: 'B' }))
    const w = await addWorkout(makeWorkout())
    const id = await addSet(makeSet(w, a))
    expect(await updateSet(id, { exerciseId: b, weightKg: 0 })).toBe(1)
    expect((await getSetsByWorkout(w))[0]).toMatchObject({ exerciseId: b, weightKg: 0 })
  })

  it('addTemplate mit leeren items', async () => {
    const id = await addTemplate(makeTemplate({ items: [] }))
    expect((await getTemplateById(id))?.items).toEqual([])
  })

  it('updateWorkout einer unbekannten id liefert 0', async () => {
    expect(await updateWorkout(9999, { note: 'x' })).toBe(0)
  })

  it('Grenzwerte sind erlaubt: 0 für Gewicht, Wiederholungen, Reihenfolge, Nährwerte, Zeitstempel', async () => {
    const ex = await addExercise(makeExercise({ createdAt: 0 }))
    const w = await addWorkout(makeWorkout({ startedAt: 0, endedAt: 0 }))
    await addSet(makeSet(w, ex, { weightKg: 0, reps: 0, order: 0, createdAt: 0 }))
    await addFood(makeFood({ kcal: 0, protein: 0, carbs: 0, fat: 0 }))
    expect(await db.workoutSets.count()).toBe(1)
    expect(await db.foods.count()).toBe(1)
  })
})

describe('Round-Trip: alles, was die App speichern kann, lässt sich wieder importieren', () => {
  async function roundTrip(): Promise<void> {
    const before = await getAllTableData()
    const viaJson = JSON.parse(JSON.stringify(before)) as unknown
    await resetDb()
    await replaceAllTableData(viaJson)
    expect(await getAllTableData()).toEqual(before)
  }

  it('typische Daten', async () => {
    const e1 = await addExercise(makeExercise())
    const e2 = await addExercise(makeExercise({ name: 'Kniebeuge', muscleGroup: 'Beine' }))
    const t = await addTemplate(makeTemplate({ items: [{ exerciseId: e1, sets: 3 }, { exerciseId: e2, sets: 5 }] }))
    const w = await addWorkout(makeWorkout({ name: 'Push', note: 'gut', templateId: t, startedAt: 1_700_000_000_000, endedAt: 1_700_003_600_000 }))
    await addSet(makeSet(w, e1, { weightKg: 82.5, reps: 5, order: 0 }))
    await addSet(makeSet(w, e2, { weightKg: 100, reps: 3, order: 1 }))
    const f = await addFood(makeFood())
    await addFoodEntry(makeFoodEntry(f, { amountG: 33.3 }))
    await upsertBodyWeightByDate('2026-01-15', 82.5)
    await setDailyGoal({ kcal: 2500, protein: 150, carbs: 280, fat: 70 })
    await setSetting('theme', { mode: 'dark', accents: ['blue', null, 1] })
    await roundTrip()
  })

  it('Grenzwerte (0-Werte, leere Vorlage, Training ohne Ende, gelöschte Vorlage als templateId)', async () => {
    const ex = await addExercise(makeExercise({ createdAt: 0 }))
    const w = await addWorkout(makeWorkout({ startedAt: 0, endedAt: 0, templateId: 424242, name: '' }))
    await addSet(makeSet(w, ex, { weightKg: 0, reps: 0, order: 0, createdAt: 0 }))
    await addWorkout(makeWorkout({ date: '1900-01-01' }))
    await addWorkout(makeWorkout({ date: '9999-12-31' }))
    await addTemplate(makeTemplate({ items: [] }))
    await addFood(makeFood({ kcal: 0, protein: 0, carbs: 0, fat: 0 }))
    await setDailyGoal({ kcal: 0, protein: 0, carbs: 0, fat: 0 })
    await setSetting('leer', null)
    await roundTrip()
  })

  it('leere Datenbank', async () => {
    await roundTrip()
  })
})
