import { beforeEach, describe, expect, it } from 'vitest'
import { addFood, countFoodUsage, deleteFood, getAllFoods, getFoodById, updateFood } from './foods'
import { addFoodEntry, deleteFoodEntry } from './foodEntries'
import { FoodInUseError } from './errors'
import { makeFood, makeFoodEntry, resetDb } from './testing'

beforeEach(resetDb)

describe('Lebensmittel', () => {
  it('legt an und liest per id', async () => {
    const id = await addFood(makeFood({ name: 'Reis', kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 }))
    expect(await getFoodById(id)).toMatchObject({ id, name: 'Reis', kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 })
    expect(await getFoodById(9999)).toBeUndefined()
  })

  it('getAll sortiert nach Name', async () => {
    await addFood(makeFood({ name: 'Zucker' }))
    await addFood(makeFood({ name: 'Apfel' }))
    await addFood(makeFood({ name: 'Milch' }))
    expect((await getAllFoods()).map((f) => f.name)).toEqual(['Apfel', 'Milch', 'Zucker'])
  })

  it('update ändert nur übergebene Felder', async () => {
    const id = await addFood(makeFood({ name: 'Quark', kcal: 67 }))
    expect(await updateFood(id, { kcal: 70 })).toBe(1)
    expect(await getFoodById(id)).toMatchObject({ name: 'Quark', kcal: 70 })
  })

  it('löscht ein unbenutztes Lebensmittel', async () => {
    const id = await addFood(makeFood())
    await deleteFood(id)
    expect(await getFoodById(id)).toBeUndefined()
  })

  it('lehnt Löschen ab, solange Einträge existieren, und erlaubt es danach', async () => {
    const id = await addFood(makeFood())
    const e1 = await addFoodEntry(makeFoodEntry(id))
    const e2 = await addFoodEntry(makeFoodEntry(id, { date: '2026-01-16' }))

    const err = await deleteFood(id).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(FoodInUseError)
    expect((err as FoodInUseError).usageCount).toBe(2)
    expect(await getFoodById(id)).toBeDefined()
    expect(await countFoodUsage(id)).toBe(2)

    await deleteFoodEntry(e1)
    await deleteFoodEntry(e2)
    expect(await countFoodUsage(id)).toBe(0)
    await deleteFood(id)
    expect(await getFoodById(id)).toBeUndefined()
  })
})
