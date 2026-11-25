import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { InvalidDateError, ReferenceNotFoundError } from './errors'
import {
  addSet,
  addWorkout,
  deleteSet,
  deleteWorkout,
  getAllWorkouts,
  getLastSetsForExercise,
  getSetsByWorkout,
  getSetsForExercise,
  getWorkoutById,
  getWorkoutsByDate,
  updateSet,
  updateWorkout,
} from './workouts'
import { addExercise } from './exercises'
import { makeExercise, makeSet, makeWorkout, resetDb } from './testing'

beforeEach(resetDb)

describe('Workouts', () => {
  it('legt an, liest und ändert', async () => {
    const id = await addWorkout(makeWorkout({ name: 'Push', note: 'gut' }))
    expect(await getWorkoutById(id)).toMatchObject({ id, name: 'Push', date: '2026-01-15' })
    expect(await updateWorkout(id, { endedAt: 5_000, note: 'sehr gut' })).toBe(1)
    expect(await getWorkoutById(id)).toMatchObject({ endedAt: 5_000, note: 'sehr gut', name: 'Push' })
  })

  it('getByDate liefert nur den Tag, neueste Startzeit zuerst', async () => {
    const a = await addWorkout(makeWorkout({ date: '2026-02-01', startedAt: 100 }))
    const b = await addWorkout(makeWorkout({ date: '2026-02-01', startedAt: 200 }))
    await addWorkout(makeWorkout({ date: '2026-02-02' }))
    expect((await getWorkoutsByDate('2026-02-01')).map((w) => w.id)).toEqual([b, a])
    expect(await getWorkoutsByDate('2000-01-01')).toEqual([])
  })

  it('getAll sortiert absteigend nach Datum und startedAt', async () => {
    const old = await addWorkout(makeWorkout({ date: '2025-12-31', startedAt: 999 }))
    const midA = await addWorkout(makeWorkout({ date: '2026-01-01', startedAt: 100 }))
    const midB = await addWorkout(makeWorkout({ date: '2026-01-01', startedAt: 200 }))
    const newest = await addWorkout(makeWorkout({ date: '2026-01-02', startedAt: 1 }))
    expect((await getAllWorkouts()).map((w) => w.id)).toEqual([newest, midB, midA, old])
  })

  it('delete löscht Training und seine Sätze, andere Sätze bleiben', async () => {
    const ex = await addExercise(makeExercise())
    const w1 = await addWorkout(makeWorkout())
    const w2 = await addWorkout(makeWorkout({ date: '2026-01-16' }))
    await addSet(makeSet(w1, ex))
    await addSet(makeSet(w1, ex, { order: 1 }))
    await addSet(makeSet(w2, ex))

    await deleteWorkout(w1)
    expect(await getWorkoutById(w1)).toBeUndefined()
    expect(await getSetsByWorkout(w1)).toEqual([])
    expect(await getSetsByWorkout(w2)).toHaveLength(1)
    expect(await db.workoutSets.count()).toBe(1)
  })
})

describe('Sätze', () => {
  it('legt an, ändert und löscht', async () => {
    const ex = await addExercise(makeExercise())
    const w = await addWorkout(makeWorkout())
    const id = await addSet(makeSet(w, ex, { weightKg: 82.5, reps: 5 }))
    expect((await getSetsByWorkout(w))[0]).toMatchObject({ id, weightKg: 82.5, reps: 5 })
    expect(await updateSet(id, { weightKg: 85, reps: 4 })).toBe(1)
    expect((await getSetsByWorkout(w))[0]).toMatchObject({ weightKg: 85, reps: 4 })
    await deleteSet(id)
    expect(await getSetsByWorkout(w)).toEqual([])
  })

  it('getByWorkout sortiert nach order', async () => {
    const ex = await addExercise(makeExercise())
    const w = await addWorkout(makeWorkout())
    await addSet(makeSet(w, ex, { order: 2, reps: 3 }))
    await addSet(makeSet(w, ex, { order: 0, reps: 1 }))
    await addSet(makeSet(w, ex, { order: 1, reps: 2 }))
    expect((await getSetsByWorkout(w)).map((s) => s.reps)).toEqual([1, 2, 3])
  })
})

describe('Verweise und Datum', () => {
  it('addSet für ein gelöschtes Training erzeugt keinen verwaisten Satz', async () => {
    const ex = await addExercise(makeExercise())
    const w = await addWorkout(makeWorkout())
    await deleteWorkout(w)
    const err = await addSet(makeSet(w, ex)).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ReferenceNotFoundError)
    expect(err).toMatchObject({ table: 'workouts', id: w })
    expect(await db.workoutSets.count()).toBe(0)
  })

  it('addSet mit unbekannter Übung wird abgelehnt', async () => {
    const w = await addWorkout(makeWorkout())
    await expect(addSet(makeSet(w, 9999))).rejects.toMatchObject({ name: 'ReferenceNotFoundError', table: 'exercises' })
    expect(await db.workoutSets.count()).toBe(0)
  })

  it('updateSet prüft geänderte Verweise und lässt den Satz unverändert', async () => {
    const ex = await addExercise(makeExercise())
    const w = await addWorkout(makeWorkout())
    const id = await addSet(makeSet(w, ex))
    await expect(updateSet(id, { workoutId: 9999 })).rejects.toBeInstanceOf(ReferenceNotFoundError)
    await expect(updateSet(id, { exerciseId: 9999 })).rejects.toBeInstanceOf(ReferenceNotFoundError)
    expect((await getSetsByWorkout(w))[0]).toMatchObject({ workoutId: w, exerciseId: ex })
    const other = await addWorkout(makeWorkout({ date: '2026-01-16' }))
    expect(await updateSet(id, { workoutId: other })).toBe(1)
    expect(await getSetsByWorkout(other)).toHaveLength(1)
  })

  it('templateId darf ins Leere zeigen (Vorlagen sind löschbar)', async () => {
    const id = await addWorkout(makeWorkout({ templateId: 4711 }))
    expect((await getWorkoutById(id))?.templateId).toBe(4711)
  })

  it('ungültige Daten werden mit InvalidDateError abgelehnt', async () => {
    await expect(addWorkout(makeWorkout({ date: '2026-02-30' }))).rejects.toBeInstanceOf(InvalidDateError)
    await expect(addWorkout(makeWorkout({ date: '15.01.2026' }))).rejects.toBeInstanceOf(InvalidDateError)
    const id = await addWorkout(makeWorkout())
    await expect(updateWorkout(id, { date: '2026-13-01' })).rejects.toBeInstanceOf(InvalidDateError)
    expect((await getWorkoutById(id))?.date).toBe('2026-01-15')
    await expect(getWorkoutsByDate('morgen')).rejects.toBeInstanceOf(InvalidDateError)
    expect(await db.workouts.count()).toBe(1)
  })
})

describe('getSetsForExercise', () => {
  it('liefert nur Sätze der Übung, chronologisch mit Trainingsdatum', async () => {
    const bench = await addExercise(makeExercise())
    const squat = await addExercise(makeExercise({ name: 'Kniebeuge' }))
    // absichtlich in "falscher" Reihenfolge angelegt
    const late = await addWorkout(makeWorkout({ date: '2026-03-10', startedAt: 500 }))
    const early = await addWorkout(makeWorkout({ date: '2026-03-01', startedAt: 900 }))
    const sameDayLater = await addWorkout(makeWorkout({ date: '2026-03-10', startedAt: 800 }))
    await addSet(makeSet(late, bench, { order: 1, reps: 31 }))
    await addSet(makeSet(late, bench, { order: 0, reps: 30 }))
    await addSet(makeSet(early, bench, { reps: 10 }))
    await addSet(makeSet(sameDayLater, bench, { reps: 40 }))
    await addSet(makeSet(early, squat, { reps: 99 }))

    const result = await getSetsForExercise(bench)
    expect(result.map((r) => r.set.reps)).toEqual([10, 30, 31, 40])
    expect(result.map((r) => r.date)).toEqual(['2026-03-01', '2026-03-10', '2026-03-10', '2026-03-10'])
    expect(result[0]?.workoutId).toBe(early)
  })

  it('leer, wenn es keine Sätze gibt', async () => {
    const ex = await addExercise(makeExercise())
    expect(await getSetsForExercise(ex)).toEqual([])
  })
})

describe('getLastSetsForExercise', () => {
  it('liefert die Sätze der zuletzt trainierten Einheit (nach order)', async () => {
    const ex = await addExercise(makeExercise())
    const w1 = await addWorkout(makeWorkout({ date: '2026-01-01' }))
    const w2 = await addWorkout(makeWorkout({ date: '2026-01-08' }))
    await addSet(makeSet(w1, ex, { reps: 1 }))
    await addSet(makeSet(w2, ex, { order: 1, reps: 22 }))
    await addSet(makeSet(w2, ex, { order: 0, reps: 21 }))

    expect((await getLastSetsForExercise(ex)).map((s) => s.reps)).toEqual([21, 22])
  })

  it('schließt das angegebene Training aus und nimmt das davor', async () => {
    const ex = await addExercise(makeExercise())
    const w1 = await addWorkout(makeWorkout({ date: '2026-01-01' }))
    const w2 = await addWorkout(makeWorkout({ date: '2026-01-08' }))
    const current = await addWorkout(makeWorkout({ date: '2026-01-15' }))
    await addSet(makeSet(w1, ex, { reps: 1 }))
    await addSet(makeSet(w2, ex, { reps: 2 }))
    await addSet(makeSet(current, ex, { reps: 3 }))

    expect((await getLastSetsForExercise(ex, current)).map((s) => s.reps)).toEqual([2])
    expect((await getLastSetsForExercise(ex)).map((s) => s.reps)).toEqual([3])
  })

  it('ignoriert Trainings ohne diese Übung', async () => {
    const ex = await addExercise(makeExercise())
    const other = await addExercise(makeExercise({ name: 'Andere' }))
    const w1 = await addWorkout(makeWorkout({ date: '2026-01-01' }))
    const w2 = await addWorkout(makeWorkout({ date: '2026-01-08' }))
    await addSet(makeSet(w1, ex, { reps: 1 }))
    await addSet(makeSet(w2, other, { reps: 2 }))
    expect((await getLastSetsForExercise(ex)).map((s) => s.reps)).toEqual([1])
  })

  it('Datumsreihenfolge zählt, nicht die id-Reihenfolge; das vorletzte Training kommt nicht mit', async () => {
    const ex = await addExercise(makeExercise())
    // ids in der Reihenfolge neu, alt, mittel – Datum in der Reihenfolge 2026-03, 2026-01, 2026-02
    const newest = await addWorkout(makeWorkout({ date: '2026-03-01' }))
    const oldest = await addWorkout(makeWorkout({ date: '2026-01-01' }))
    const middle = await addWorkout(makeWorkout({ date: '2026-02-01' }))
    await addSet(makeSet(newest, ex, { reps: 30 }))
    await addSet(makeSet(oldest, ex, { reps: 10 }))
    await addSet(makeSet(middle, ex, { reps: 20 }))
    await addSet(makeSet(middle, ex, { order: 1, reps: 21 }))

    expect((await getLastSetsForExercise(ex)).map((s) => s.reps)).toEqual([30])
    expect((await getLastSetsForExercise(ex, newest)).map((s) => s.reps)).toEqual([20, 21])
  })

  it('Ausschluss eines älteren Trainings: nur Trainings strikt davor zählen, neuere nicht', async () => {
    const ex = await addExercise(makeExercise())
    const a = await addWorkout(makeWorkout({ date: '2026-01-01' }))
    const b = await addWorkout(makeWorkout({ date: '2026-01-08' }))
    const c = await addWorkout(makeWorkout({ date: '2026-01-15' }))
    await addSet(makeSet(a, ex, { reps: 1 }))
    await addSet(makeSet(b, ex, { reps: 2 }))
    await addSet(makeSet(c, ex, { reps: 3 }))

    // b ist das aktuelle Training: das neuere c darf NICHT als „letztes Mal“ erscheinen
    expect((await getLastSetsForExercise(ex, b)).map((s) => s.reps)).toEqual([1])
    // a ist das älteste: davor gibt es nichts
    expect(await getLastSetsForExercise(ex, a)).toEqual([])
  })

  it('zwei Trainings am selben Tag: startedAt entscheidet, dann die id', async () => {
    const ex = await addExercise(makeExercise())
    const lateStart = await addWorkout(makeWorkout({ date: '2026-02-01', startedAt: 900 }))
    const earlyStart = await addWorkout(makeWorkout({ date: '2026-02-01', startedAt: 100 }))
    await addSet(makeSet(lateStart, ex, { reps: 9 }))
    await addSet(makeSet(earlyStart, ex, { reps: 1 }))

    expect((await getLastSetsForExercise(ex)).map((s) => s.reps)).toEqual([9])
    expect((await getLastSetsForExercise(ex, lateStart)).map((s) => s.reps)).toEqual([1])
    expect(await getLastSetsForExercise(ex, earlyStart)).toEqual([])

    // gleiche Startzeit: die kleinere id gilt als früher
    const tieA = await addWorkout(makeWorkout({ date: '2026-02-02', startedAt: 500 }))
    const tieB = await addWorkout(makeWorkout({ date: '2026-02-02', startedAt: 500 }))
    await addSet(makeSet(tieA, ex, { reps: 7 }))
    await addSet(makeSet(tieB, ex, { reps: 8 }))
    expect((await getLastSetsForExercise(ex, tieB)).map((s) => s.reps)).toEqual([7])
    expect((await getLastSetsForExercise(ex, tieA)).map((s) => s.reps)).toEqual([9])
  })

  it('existiert das ausgeschlossene Training nicht, wird nur nichts ausgeschlossen', async () => {
    const ex = await addExercise(makeExercise())
    const w = await addWorkout(makeWorkout())
    await addSet(makeSet(w, ex, { reps: 5 }))
    expect((await getLastSetsForExercise(ex, 9999)).map((s) => s.reps)).toEqual([5])
  })

  it('leer ohne Daten oder wenn nur das ausgeschlossene Training Sätze hat', async () => {
    const ex = await addExercise(makeExercise())
    expect(await getLastSetsForExercise(ex)).toEqual([])
    const w = await addWorkout(makeWorkout())
    await addSet(makeSet(w, ex))
    expect(await getLastSetsForExercise(ex, w)).toEqual([])
  })
})
