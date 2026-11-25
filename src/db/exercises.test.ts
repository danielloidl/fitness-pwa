import { beforeEach, describe, expect, it } from 'vitest'
import {
  addExercise,
  countExerciseUsage,
  deleteExercise,
  getAllExercises,
  getExerciseById,
  updateExercise,
} from './exercises'
import { ExerciseInUseError } from './errors'
import { addSet, addWorkout, deleteSet } from './workouts'
import { addTemplate, deleteTemplate } from './templates'
import { makeExercise, makeSet, makeTemplate, makeWorkout, resetDb } from './testing'

beforeEach(resetDb)

describe('Übungen', () => {
  it('legt an und liest per id', async () => {
    const id = await addExercise(makeExercise({ name: 'Kniebeuge', muscleGroup: 'Beine' }))
    const ex = await getExerciseById(id)
    expect(ex).toMatchObject({ id, name: 'Kniebeuge', muscleGroup: 'Beine' })
    expect(await getExerciseById(9999)).toBeUndefined()
  })

  it('getAll sortiert nach Name', async () => {
    await addExercise(makeExercise({ name: 'Rudern' }))
    await addExercise(makeExercise({ name: 'Bankdrücken' }))
    await addExercise(makeExercise({ name: 'Klimmzug' }))
    expect((await getAllExercises()).map((e) => e.name)).toEqual(['Bankdrücken', 'Klimmzug', 'Rudern'])
  })

  it('update ändert nur die übergebenen Felder', async () => {
    const id = await addExercise(makeExercise({ name: 'Curl', muscleGroup: 'Bizeps' }))
    expect(await updateExercise(id, { name: 'Hammer-Curl' })).toBe(1)
    expect(await getExerciseById(id)).toMatchObject({ name: 'Hammer-Curl', muscleGroup: 'Bizeps' })
    expect(await updateExercise(9999, { name: 'x' })).toBe(0)
  })

  it('löscht eine unbenutzte Übung', async () => {
    const id = await addExercise(makeExercise())
    await deleteExercise(id)
    expect(await getExerciseById(id)).toBeUndefined()
  })

  it('lehnt Löschen ab, wenn Sätze die Übung verwenden, und lässt alles unverändert', async () => {
    const id = await addExercise(makeExercise())
    const w = await addWorkout(makeWorkout())
    await addSet(makeSet(w, id))
    await addSet(makeSet(w, id, { order: 1 }))

    const err = await deleteExercise(id).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ExerciseInUseError)
    expect((err as ExerciseInUseError).usageCount).toBe(2)
    expect(await getExerciseById(id)).toBeDefined()
    expect(await countExerciseUsage(id)).toBe(2)
  })

  it('lehnt Löschen ab, wenn eine Vorlage die Übung verwendet; zählt Sätze und Vorlagen', async () => {
    const id = await addExercise(makeExercise())
    const other = await addExercise(makeExercise({ name: 'Andere' }))
    await addTemplate(makeTemplate({ items: [{ exerciseId: id, sets: 3 }, { exerciseId: other, sets: 2 }] }))
    await addTemplate(makeTemplate({ name: 'Zweite', items: [{ exerciseId: other, sets: 2 }] }))

    await expect(deleteExercise(id)).rejects.toBeInstanceOf(ExerciseInUseError)
    expect(await countExerciseUsage(id)).toBe(1)
    expect(await countExerciseUsage(other)).toBe(2)

    const w = await addWorkout(makeWorkout())
    await addSet(makeSet(w, id))
    expect(await countExerciseUsage(id)).toBe(2)
  })

  it('eine Vorlage, die die Übung zweimal enthält, zählt einmal', async () => {
    const id = await addExercise(makeExercise())
    await addTemplate(makeTemplate({ items: [{ exerciseId: id, sets: 3 }, { exerciseId: id, sets: 2 }] }))
    expect(await countExerciseUsage(id)).toBe(1)
  })

  it('ist wieder löschbar, nachdem Sätze und Vorlagen entfernt wurden', async () => {
    const id = await addExercise(makeExercise())
    const w = await addWorkout(makeWorkout())
    const setId = await addSet(makeSet(w, id))
    const tplId = await addTemplate(makeTemplate({ items: [{ exerciseId: id, sets: 3 }] }))
    await expect(deleteExercise(id)).rejects.toBeInstanceOf(ExerciseInUseError)

    await deleteSet(setId)
    await expect(deleteExercise(id)).rejects.toBeInstanceOf(ExerciseInUseError) // Vorlage hält sie noch fest
    await deleteTemplate(tplId)
    expect(await countExerciseUsage(id)).toBe(0)
    await deleteExercise(id)
    expect(await getExerciseById(id)).toBeUndefined()
  })
})
