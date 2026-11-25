import type { Exercise, NewRecord } from '../types'
import { db } from './db'
import { ExerciseInUseError } from './errors'
import { addWithIdLimit } from './ids'
import { prepareChanges, prepareNew } from './rules'

/** Wirft ValidationError bei Regelverstoß (Name nicht leer, gültige Muskelgruppe, createdAt ≥ 0). */
export async function addExercise(data: NewRecord<Exercise>): Promise<number> {
  return addWithIdLimit(db.exercises, prepareNew('exercises', data))
}

export async function updateExercise(id: number, changes: Partial<NewRecord<Exercise>>): Promise<number> {
  return db.exercises.update(id, prepareChanges('exercises', changes))
}

export async function getExerciseById(id: number): Promise<Exercise | undefined> {
  return db.exercises.get(id)
}

/** Alle Übungen, nach Name sortiert. */
export async function getAllExercises(): Promise<Exercise[]> {
  const all = await db.exercises.toArray()
  return all.sort((a, b) => a.name.localeCompare(b.name, 'de'))
}

/** Anzahl Verwendungen: Sätze plus Vorlagen-Positionen, die die Übung nennen. */
export async function countExerciseUsage(id: number): Promise<number> {
  const sets = await db.workoutSets.where('exerciseId').equals(id).count()
  const templates = await db.templates.toArray()
  const inTemplates = templates.filter((t) => t.items.some((i) => i.exerciseId === id)).length
  return sets + inTemplates
}

/** Löscht die Übung; wird sie noch verwendet, wirft die Funktion ExerciseInUseError und ändert nichts. */
export async function deleteExercise(id: number): Promise<void> {
  await db.transaction('rw', db.exercises, db.workoutSets, db.templates, async () => {
    const usage = await countExerciseUsage(id)
    if (usage > 0) throw new ExerciseInUseError(id, usage)
    await db.exercises.delete(id)
  })
}
