import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import {
  addFoodEntry,
  deleteFoodEntry,
  getAllFoodEntries,
  getFoodEntriesByDate,
  updateFoodEntry,
} from './foodEntries'
import { addFood } from './foods'
import { InvalidDateError, ReferenceNotFoundError } from './errors'
import { makeFood, makeFoodEntry, resetDb } from './testing'

beforeEach(resetDb)

describe('Essenseinträge', () => {
  it('getByDate liefert nur den Tag, mit Lebensmittel, in Erfassungsreihenfolge', async () => {
    const oats = await addFood(makeFood({ name: 'Haferflocken' }))
    const milk = await addFood(makeFood({ name: 'Milch', kcal: 64 }))
    await addFoodEntry(makeFoodEntry(milk, { createdAt: 200, amountG: 250 }))
    await addFoodEntry(makeFoodEntry(oats, { createdAt: 100, amountG: 80 }))
    await addFoodEntry(makeFoodEntry(oats, { date: '2026-01-16' }))

    const list = await getFoodEntriesByDate('2026-01-15')
    expect(list.map((x) => [x.entry.amountG, x.food?.name])).toEqual([
      [80, 'Haferflocken'],
      [250, 'Milch'],
    ])
    expect(await getFoodEntriesByDate('2000-01-01')).toEqual([])
  })

  it('food ist undefined bei fehlendem Lebensmittel (inkonsistente Daten)', async () => {
    await db.foodEntries.add(makeFoodEntry(4242))
    const [item] = await getFoodEntriesByDate('2026-01-15')
    expect(item?.food).toBeUndefined()
  })

  it('addFoodEntry mit unbekanntem Lebensmittel wird abgelehnt', async () => {
    const err = await addFoodEntry(makeFoodEntry(9999)).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ReferenceNotFoundError)
    expect(err).toMatchObject({ table: 'foods', id: 9999 })
    expect(await db.foodEntries.count()).toBe(0)
  })

  it('updateFoodEntry prüft geänderte foodId und Datum und lässt den Eintrag unverändert', async () => {
    const f = await addFood(makeFood())
    const id = await addFoodEntry(makeFoodEntry(f))
    await expect(updateFoodEntry(id, { foodId: 9999 })).rejects.toBeInstanceOf(ReferenceNotFoundError)
    await expect(updateFoodEntry(id, { date: '2026-02-30' })).rejects.toBeInstanceOf(InvalidDateError)
    expect(await db.foodEntries.get(id)).toMatchObject({ foodId: f, date: '2026-01-15' })
  })

  it('ungültiges Datum wird mit InvalidDateError abgelehnt', async () => {
    const f = await addFood(makeFood())
    await expect(addFoodEntry(makeFoodEntry(f, { date: '2026-02-30' }))).rejects.toBeInstanceOf(InvalidDateError)
    await expect(addFoodEntry(makeFoodEntry(f, { date: '2026-1-5' }))).rejects.toBeInstanceOf(InvalidDateError)
    await expect(getFoodEntriesByDate('gestern')).rejects.toBeInstanceOf(InvalidDateError)
    expect(await db.foodEntries.count()).toBe(0)
  })

  it('update, delete und getAll', async () => {
    const f = await addFood(makeFood())
    const a = await addFoodEntry(makeFoodEntry(f, { amountG: 50 }))
    const b = await addFoodEntry(makeFoodEntry(f, { date: '2026-02-01' }))
    expect(await updateFoodEntry(a, { amountG: 75.5 })).toBe(1)
    expect((await getAllFoodEntries()).find((e) => e.id === a)?.amountG).toBe(75.5)
    await deleteFoodEntry(b)
    expect((await getAllFoodEntries()).map((e) => e.id)).toEqual([a])
  })
})
