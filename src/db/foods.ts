import type { Food, NewRecord, Portion } from '../types'
import { db } from './db'
import { FoodInUseError } from './errors'
import { addWithIdLimit } from './ids'
import { prepareChanges, prepareNew } from './rules'

/** Wirft ValidationError bei Regelverstoß (Name nicht leer, Nährwerte endlich und ≥ 0). */
export async function addFood(data: NewRecord<Food>): Promise<number> {
  return addWithIdLimit(db.foods, prepareNew('foods', data))
}

/** Änderungen an einem Lebensmittel; `portions: null` (oder `[]`) entfernt die eigenen Portionen. */
export type FoodChanges = Partial<Omit<NewRecord<Food>, 'portions'>> & { portions?: Portion[] | null }

export async function updateFood(id: number, changes: FoodChanges): Promise<number> {
  return db.foods.update(id, prepareChanges('foods', changes) as Partial<Food>)
}

export async function getFoodById(id: number): Promise<Food | undefined> {
  return db.foods.get(id)
}

/** Alle Lebensmittel, nach Name sortiert. */
export async function getAllFoods(): Promise<Food[]> {
  const all = await db.foods.toArray()
  return all.sort((a, b) => a.name.localeCompare(b.name, 'de'))
}

/** Anzahl Essenseinträge, die das Lebensmittel verwenden. */
export async function countFoodUsage(id: number): Promise<number> {
  return db.foodEntries.where('foodId').equals(id).count()
}

/** Löscht das Lebensmittel; wird es noch verwendet, wirft die Funktion FoodInUseError und ändert nichts. */
export async function deleteFood(id: number): Promise<void> {
  await db.transaction('rw', db.foods, db.foodEntries, async () => {
    const usage = await countFoodUsage(id)
    if (usage > 0) throw new FoodInUseError(id, usage)
    await db.foods.delete(id)
  })
}
