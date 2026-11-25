import type { FoodEntry, FoodEntryWithFood, NewRecord } from '../types'
import { db } from './db'
import { assertValidDateString } from './dates'
import { assertReference } from './references'
import { addWithIdLimit } from './ids'
import { prepareChanges, prepareNew } from './rules'

/** Wirft InvalidDateError bei ungültigem Datum und ReferenceNotFoundError, wenn das Lebensmittel nicht existiert. */
export async function addFoodEntry(data: NewRecord<FoodEntry>): Promise<number> {
  const clean = prepareNew('foodEntries', data) // InvalidDateError bzw. ValidationError (amountG > 0, ...)
  return db.transaction('rw', db.foodEntries, db.foods, async () => {
    await assertReference('foods', clean['foodId'] as number)
    return addWithIdLimit(db.foodEntries, clean)
  })
}

/** Geändertes Datum und geänderte foodId werden geprüft wie bei addFoodEntry. */
export async function updateFoodEntry(id: number, changes: Partial<NewRecord<FoodEntry>>): Promise<number> {
  const clean = prepareChanges('foodEntries', changes)
  return db.transaction('rw', db.foodEntries, db.foods, async () => {
    if (clean['foodId'] !== undefined) await assertReference('foods', clean['foodId'] as number)
    return db.foodEntries.update(id, clean)
  })
}

export async function deleteFoodEntry(id: number): Promise<void> {
  await db.foodEntries.delete(id)
}

export async function getAllFoodEntries(): Promise<FoodEntry[]> {
  return db.foodEntries.toArray()
}

/** Einträge eines Tages (in Erfassungsreihenfolge) jeweils mit ihrem Lebensmittel. */
export async function getFoodEntriesByDate(date: string): Promise<FoodEntryWithFood[]> {
  assertValidDateString(date)
  const entries = await db.foodEntries.where('date').equals(date).toArray()
  entries.sort((a, b) => a.createdAt - b.createdAt || a.id - b.id)
  const foods = await db.foods.bulkGet(entries.map((e) => e.foodId))
  return entries.map((entry, i) => ({ entry, food: foods[i] }))
}
