import Dexie, { type EntityTable } from 'dexie'
import type {
  BodyWeight,
  Exercise,
  Food,
  FoodEntry,
  Setting,
  Workout,
  WorkoutSet,
  WorkoutTemplate,
} from '../types'

export const DB_NAME = 'fitness-tracker'

export class FitnessDb extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>
  workouts!: EntityTable<Workout, 'id'>
  workoutSets!: EntityTable<WorkoutSet, 'id'>
  templates!: EntityTable<WorkoutTemplate, 'id'>
  foods!: EntityTable<Food, 'id'>
  foodEntries!: EntityTable<FoodEntry, 'id'>
  bodyWeights!: EntityTable<BodyWeight, 'id'>
  settings!: EntityTable<Setting, 'key'>

  constructor(name: string = DB_NAME) {
    super(name)
    this.version(1).stores({
      exercises: '++id, name',
      workouts: '++id, date',
      workoutSets: '++id, workoutId, exerciseId, [workoutId+exerciseId]',
      templates: '++id',
      foods: '++id, name',
      foodEntries: '++id, date, foodId',
      bodyWeights: '++id, &date',
      settings: 'key',
    })
  }
}

export const db = new FitnessDb()
