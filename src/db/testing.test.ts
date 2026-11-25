import { describe, expect, it } from 'vitest'
import { addExercise } from './exercises'
import { addFood } from './foods'
import { addFoodEntry } from './foodEntries'
import { upsertBodyWeightByDate } from './bodyWeights'
import { addSet, addWorkout } from './workouts'
import { addTemplate } from './templates'
import { setDailyGoal } from './settings'
import { getAllTableData, TABLE_NAMES } from './tables'
import { db, DB_NAME } from './db'
import { makeExercise, makeFood, makeFoodEntry, makeSet, makeTemplate, makeWorkout, resetDb } from './testing'

describe('Test-Helfer und Schema', () => {
  it('resetDb leert wirklich alle Tabellen', async () => {
    const ex = await addExercise(makeExercise())
    const w = await addWorkout(makeWorkout())
    await addSet(makeSet(w, ex))
    await addTemplate(makeTemplate())
    const f = await addFood(makeFood())
    await addFoodEntry(makeFoodEntry(f))
    await upsertBodyWeightByDate('2026-01-15', 80)
    await setDailyGoal({ kcal: 1, protein: 1, carbs: 1, fat: 1 })
    const filled = await getAllTableData()
    for (const name of TABLE_NAMES) expect(filled[name].length).toBeGreaterThan(0)

    await resetDb()
    const empty = await getAllTableData()
    for (const name of TABLE_NAMES) expect(empty[name]).toEqual([])
  })

  it('Datenbank heißt "fitness-tracker" und hat Version 1', () => {
    expect(DB_NAME).toBe('fitness-tracker')
    expect(db.name).toBe('fitness-tracker')
    expect(db.verno).toBe(1)
  })

  it('Schema enthält die geforderten Indizes', () => {
    const idx = (table: string) => db.table(table).schema.indexes.map((i) => i.name).sort()
    expect(idx('exercises')).toEqual(['name'])
    expect(idx('workouts')).toEqual(['date'])
    expect(idx('workoutSets')).toEqual(['[workoutId+exerciseId]', 'exerciseId', 'workoutId'])
    expect(idx('foods')).toEqual(['name'])
    expect(idx('foodEntries')).toEqual(['date', 'foodId'])
    expect(db.table('bodyWeights').schema.idxByName['date']?.unique).toBe(true)
    expect(db.table('settings').schema.primKey.name).toBe('key')
  })
})
