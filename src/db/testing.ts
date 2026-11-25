import type { BodyWeight, Exercise, Food, FoodEntry, NewRecord, Workout, WorkoutSet, WorkoutTemplate } from '../types'
import { db } from './db'
import { TABLE_NAMES } from './tables'

/** Test-Helfer: leert alle Tabellen. Nur in Tests verwenden. */
export async function resetDb(): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(TABLE_NAMES.map((name) => db.table(name).clear()))
  })
}

export function makeExercise(overrides: Partial<NewRecord<Exercise>> = {}): NewRecord<Exercise> {
  return { name: 'Bankdrücken', muscleGroup: 'Brust', createdAt: 1_000, ...overrides }
}

export function makeWorkout(overrides: Partial<NewRecord<Workout>> = {}): NewRecord<Workout> {
  return { date: '2026-01-15', startedAt: 1_000, ...overrides }
}

export function makeSet(
  workoutId: number,
  exerciseId: number,
  overrides: Partial<NewRecord<WorkoutSet>> = {},
): NewRecord<WorkoutSet> {
  return { workoutId, exerciseId, order: 0, weightKg: 60, reps: 8, createdAt: 1_000, ...overrides }
}

export function makeTemplate(overrides: Partial<NewRecord<WorkoutTemplate>> = {}): NewRecord<WorkoutTemplate> {
  return { name: 'Push-Tag', items: [], createdAt: 1_000, ...overrides }
}

export function makeFood(overrides: Partial<NewRecord<Food>> = {}): NewRecord<Food> {
  return { name: 'Haferflocken', kcal: 372, protein: 13.5, carbs: 58.7, fat: 7, ...overrides }
}

export function makeFoodEntry(foodId: number, overrides: Partial<NewRecord<FoodEntry>> = {}): NewRecord<FoodEntry> {
  return { date: '2026-01-15', foodId, amountG: 100, createdAt: 1_000, ...overrides }
}

export function makeBodyWeight(overrides: Partial<NewRecord<BodyWeight>> = {}): NewRecord<BodyWeight> {
  return { date: '2026-01-15', kg: 82.5, ...overrides }
}
