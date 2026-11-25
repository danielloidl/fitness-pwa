import type { NewRecord, TemplateItem, WorkoutTemplate } from '../types'
import { db } from './db'
import { assertReference } from './references'
import { addWithIdLimit } from './ids'
import { prepareChanges, prepareNew } from './rules'

async function assertItemsExist(items: TemplateItem[]): Promise<void> {
  for (const exerciseId of new Set(items.map((i) => i.exerciseId))) {
    await assertReference('exercises', exerciseId)
  }
}

/**
 * Wirft ValidationError (Name nicht leer, sets ganze Zahl ≥ 1, exerciseId gültig) bzw. ReferenceNotFoundError,
 * wenn eine Position auf eine nicht vorhandene Übung zeigt. Leere `items` sind erlaubt.
 */
export async function addTemplate(data: NewRecord<WorkoutTemplate>): Promise<number> {
  const clean = prepareNew('templates', data)
  return db.transaction('rw', db.templates, db.exercises, async () => {
    await assertItemsExist(clean['items'] as TemplateItem[])
    return addWithIdLimit(db.templates, clean)
  })
}

/** Geänderte Felder werden geprüft wie bei addTemplate. */
export async function updateTemplate(id: number, changes: Partial<NewRecord<WorkoutTemplate>>): Promise<number> {
  const clean = prepareChanges('templates', changes)
  return db.transaction('rw', db.templates, db.exercises, async () => {
    if (clean['items'] !== undefined) await assertItemsExist(clean['items'] as TemplateItem[])
    return db.templates.update(id, clean as Partial<WorkoutTemplate>)
  })
}

export async function deleteTemplate(id: number): Promise<void> {
  await db.templates.delete(id)
}

export async function getTemplateById(id: number): Promise<WorkoutTemplate | undefined> {
  return db.templates.get(id)
}

/** Alle Vorlagen, nach Name sortiert. */
export async function getAllTemplates(): Promise<WorkoutTemplate[]> {
  const all = await db.templates.toArray()
  return all.sort((a, b) => a.name.localeCompare(b.name, 'de'))
}
