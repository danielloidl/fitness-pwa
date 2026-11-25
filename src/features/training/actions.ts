import { addSet, addWorkout, getAllWorkouts, getSetsForExercise, todayDateString, updateWorkout } from '../../db'
import { isFutureDate } from './dates'
import type { Workout, WorkoutSet } from '../../types'
import { FutureDateError, RunningWorkoutError } from './errors'
import { recordSetIds } from './records'
import { nextOrder } from './workoutBlocks'

/** Serialisiert startWorkout-Aufrufe, damit „Prüfen + Anlegen“ nie parallel läuft (kein zweites laufendes Training). */
let startQueue: Promise<unknown> = Promise.resolve()

/**
 * Legt ein Training an.
 * - Datum in der Zukunft → FutureDateError (heute ist erlaubt).
 * - Datum heute (Standard): laufendes Training (ohne endedAt). Läuft schon eines → RunningWorkoutError.
 * - anderes Datum (nachträglich): sofort abgeschlossen (endedAt = startedAt), startet also nicht „laufend“.
 */
export function startWorkout(options: { templateId?: number; date?: string } = {}): Promise<number> {
  const result = startQueue.then(() => startWorkoutNow(options))
  startQueue = result.catch(() => undefined)
  return result
}

async function startWorkoutNow(options: { templateId?: number; date?: string }): Promise<number> {
  const today = todayDateString()
  const date = options.date ?? today
  if (isFutureDate(date, today)) throw new FutureDateError()
  const now = Date.now()
  const template = options.templateId === undefined ? {} : { templateId: options.templateId }
  if (date === today) {
    const running = (await getAllWorkouts()).find((w) => w.endedAt === undefined)
    if (running) throw new RunningWorkoutError(running.id)
    return addWorkout({ date, startedAt: now, ...template })
  }
  return addWorkout({ date, startedAt: now, endedAt: now, ...template })
}

/** Speichert einen neuen Satz am Ende des Trainings; `isRecord` sagt, ob er (rückblickend betrachtet) ein Rekord ist. */
export async function addSetToWorkout(input: {
  workoutId: number
  exerciseId: number
  existingSets: WorkoutSet[]
  weightKg: number
  reps: number
}): Promise<{ id: number; isRecord: boolean }> {
  const id = await addSet({
    workoutId: input.workoutId,
    exerciseId: input.exerciseId,
    order: nextOrder(input.existingSets),
    weightKg: input.weightKg,
    reps: input.reps,
    createdAt: Date.now(),
  })
  const isRecord = recordSetIds(await getSetsForExercise(input.exerciseId)).has(id)
  return { id, isRecord }
}

/** Beendet das Training (endedAt = jetzt, mindestens startedAt). */
export async function finishWorkout(workout: Workout): Promise<void> {
  await updateWorkout(workout.id, { endedAt: Math.max(Date.now(), workout.startedAt) })
}

/** Ändert das Datum eines Trainings; Zukunftsdaten werden abgelehnt (heute ist erlaubt). */
export async function changeWorkoutDate(workoutId: number, date: string): Promise<void> {
  if (isFutureDate(date, todayDateString())) throw new FutureDateError()
  await updateWorkout(workoutId, { date })
}
