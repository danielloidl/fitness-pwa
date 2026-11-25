import type { NewRecord, SetWithDate, Workout, WorkoutSet } from '../types'
import { db } from './db'
import { assertValidDateString } from './dates'
import { assertReference } from './references'
import { addWithIdLimit } from './ids'
import { assertConsistent, prepareChanges, prepareNew } from './rules'

/** Chronologischer Vergleich zweier Trainings: Datum, dann Startzeit, dann id. */
function compareChrono(dateA: string, startA: number, idA: number, dateB: string, startB: number, idB: number): number {
  if (dateA !== dateB) return dateA < dateB ? -1 : 1
  return startA - startB || idA - idB
}

function compareWorkoutsDesc(a: Workout, b: Workout): number {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1
  return b.startedAt - a.startedAt || b.id - a.id
}

/** Wirft InvalidDateError bei ungültigem `date`. `templateId` darf bewusst ins Leere zeigen (Vorlagen sind löschbar). */
export async function addWorkout(data: NewRecord<Workout>): Promise<number> {
  // InvalidDateError bzw. ValidationError (u. a. endedAt ≥ startedAt)
  return addWithIdLimit(db.workouts, prepareNew('workouts', data))
}

export async function updateWorkout(id: number, changes: Partial<NewRecord<Workout>>): Promise<number> {
  const clean = prepareChanges('workouts', changes)
  return db.transaction('rw', db.workouts, async () => {
    const existing = await db.workouts.get(id)
    if (!existing) return 0
    assertConsistent('workouts', { ...existing, ...clean })
    return db.workouts.update(id, clean)
  })
}

export async function getWorkoutById(id: number): Promise<Workout | undefined> {
  return db.workouts.get(id)
}

/** Alle Trainings eines Tages, neueste zuerst. */
export async function getWorkoutsByDate(date: string): Promise<Workout[]> {
  assertValidDateString(date)
  const list = await db.workouts.where('date').equals(date).toArray()
  return list.sort(compareWorkoutsDesc)
}

/** Alle Trainings, absteigend nach Datum und Startzeit. */
export async function getAllWorkouts(): Promise<Workout[]> {
  const list = await db.workouts.toArray()
  return list.sort(compareWorkoutsDesc)
}

/** Löscht das Training samt seinen Sätzen in einer Transaktion. */
export async function deleteWorkout(id: number): Promise<void> {
  await db.transaction('rw', db.workouts, db.workoutSets, async () => {
    await db.workoutSets.where('workoutId').equals(id).delete()
    await db.workouts.delete(id)
  })
}

/** Wirft ReferenceNotFoundError, wenn Training oder Übung nicht existieren. */
export async function addSet(data: NewRecord<WorkoutSet>): Promise<number> {
  const clean = prepareNew('workoutSets', data) // ValidationError: weightKg ≥ 0, reps/order ganze Zahlen ≥ 0, ...
  return db.transaction('rw', db.workoutSets, db.workouts, db.exercises, async () => {
    await assertReference('workouts', clean['workoutId'] as number)
    await assertReference('exercises', clean['exerciseId'] as number)
    return addWithIdLimit(db.workoutSets, clean)
  })
}

/** Geänderte Verweise (workoutId, exerciseId) werden geprüft wie bei addSet. */
export async function updateSet(id: number, changes: Partial<NewRecord<WorkoutSet>>): Promise<number> {
  const clean = prepareChanges('workoutSets', changes)
  return db.transaction('rw', db.workoutSets, db.workouts, db.exercises, async () => {
    if (clean['workoutId'] !== undefined) await assertReference('workouts', clean['workoutId'] as number)
    if (clean['exerciseId'] !== undefined) await assertReference('exercises', clean['exerciseId'] as number)
    return db.workoutSets.update(id, clean)
  })
}

export async function deleteSet(id: number): Promise<void> {
  await db.workoutSets.delete(id)
}

/** Sätze eines Trainings, nach `order` (bei Gleichstand nach id). */
export async function getSetsByWorkout(workoutId: number): Promise<WorkoutSet[]> {
  const sets = await db.workoutSets.where('workoutId').equals(workoutId).toArray()
  return sets.sort((a, b) => a.order - b.order || a.id - b.id)
}

/** Alle Sätze einer Übung mit Trainingsdatum, chronologisch aufsteigend (Datum, Startzeit, Satzreihenfolge). */
export async function getSetsForExercise(exerciseId: number): Promise<SetWithDate[]> {
  const sets = await db.workoutSets.where('exerciseId').equals(exerciseId).toArray()
  const workoutIds = [...new Set(sets.map((s) => s.workoutId))]
  const workouts = await db.workouts.bulkGet(workoutIds)
  const byId = new Map<number, Workout>()
  for (const w of workouts) if (w) byId.set(w.id, w)

  const result: SetWithDate[] = []
  for (const set of sets) {
    const w = byId.get(set.workoutId)
    if (!w) continue // verwaister Satz ohne Training: kein Datum, nicht darstellbar
    result.push({ set, workoutId: w.id, date: w.date, workoutStartedAt: w.startedAt })
  }
  return result.sort(
    (a, b) =>
      (a.date === b.date ? 0 : a.date < b.date ? -1 : 1) ||
      a.workoutStartedAt - b.workoutStartedAt ||
      a.workoutId - b.workoutId ||
      a.set.order - b.set.order ||
      a.set.id - b.set.id,
  )
}

/**
 * Sätze der zuletzt trainierten Einheit dieser Übung („Werte vom letzten Mal“).
 * Ohne `excludeWorkoutId`: die chronologisch letzte Einheit. Mit `excludeWorkoutId` (dem aktuellen Training):
 * nur Einheiten, die strikt VOR diesem Training liegen (Datum, dann startedAt, dann id).
 * Existiert das ausgeschlossene Training nicht, wird es nur ausgeschlossen. Leer, wenn es keine gibt.
 */
export async function getLastSetsForExercise(
  exerciseId: number,
  excludeWorkoutId?: number,
): Promise<WorkoutSet[]> {
  let all = await getSetsForExercise(exerciseId)
  if (excludeWorkoutId !== undefined) {
    const current = await db.workouts.get(excludeWorkoutId)
    all = all.filter((s) =>
      current
        ? compareChrono(s.date, s.workoutStartedAt, s.workoutId, current.date, current.startedAt, current.id) < 0
        : s.workoutId !== excludeWorkoutId,
    )
  }
  const last = all[all.length - 1]
  if (!last) return []
  return all.filter((s) => s.workoutId === last.workoutId).map((s) => s.set)
}
