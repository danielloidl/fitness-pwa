import { beforeEach, describe, expect, it } from 'vitest'
import { addExercise } from './exercises'
import { ReferenceNotFoundError } from './errors'
import { addTemplate, deleteTemplate, getAllTemplates, getTemplateById, updateTemplate } from './templates'
import { makeExercise, makeTemplate, resetDb } from './testing'

beforeEach(resetDb)

describe('Vorlagen', () => {
  it('legt an und liest mit Positionen', async () => {
    const e1 = await addExercise(makeExercise())
    const e2 = await addExercise(makeExercise({ name: 'Rudern' }))
    const items = [{ exerciseId: e1, sets: 3 }, { exerciseId: e2, sets: 4 }]
    const id = await addTemplate(makeTemplate({ name: 'Push', items }))
    expect(await getTemplateById(id)).toMatchObject({ id, name: 'Push', items })
    expect(await getTemplateById(9999)).toBeUndefined()
  })

  it('getAll sortiert nach Name', async () => {
    await addTemplate(makeTemplate({ name: 'Pull' }))
    await addTemplate(makeTemplate({ name: 'Beine' }))
    expect((await getAllTemplates()).map((t) => t.name)).toEqual(['Beine', 'Pull'])
  })

  it('update und delete', async () => {
    const e = await addExercise(makeExercise())
    const id = await addTemplate(makeTemplate({ name: 'Alt' }))
    expect(await updateTemplate(id, { name: 'Neu', items: [{ exerciseId: e, sets: 2 }] })).toBe(1)
    expect(await getTemplateById(id)).toMatchObject({ name: 'Neu', items: [{ exerciseId: e, sets: 2 }] })
    await deleteTemplate(id)
    expect(await getTemplateById(id)).toBeUndefined()
  })

  it('addTemplate lehnt Positionen mit unbekannter Übung ab und speichert nichts', async () => {
    const e = await addExercise(makeExercise())
    const err = await addTemplate(
      makeTemplate({ items: [{ exerciseId: e, sets: 3 }, { exerciseId: 9999, sets: 1 }] }),
    ).catch((x: unknown) => x)
    expect(err).toBeInstanceOf(ReferenceNotFoundError)
    expect(err).toMatchObject({ table: 'exercises', id: 9999 })
    expect(await getAllTemplates()).toEqual([])
  })

  it('updateTemplate prüft geänderte Positionen und lässt die Vorlage unverändert', async () => {
    const e = await addExercise(makeExercise())
    const id = await addTemplate(makeTemplate({ items: [{ exerciseId: e, sets: 3 }] }))
    await expect(updateTemplate(id, { items: [{ exerciseId: 9999, sets: 3 }] })).rejects.toBeInstanceOf(
      ReferenceNotFoundError,
    )
    expect((await getTemplateById(id))?.items).toEqual([{ exerciseId: e, sets: 3 }])
    // Umbenennen ohne items braucht keine Prüfung
    expect(await updateTemplate(id, { name: 'Nur Name' })).toBe(1)
  })
})
