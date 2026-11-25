import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import {
  deleteBodyWeight,
  getAllBodyWeights,
  getBodyWeightByDate,
  upsertBodyWeightByDate,
} from './bodyWeights'
import { InvalidDateError } from './errors'
import { makeBodyWeight, resetDb } from './testing'

beforeEach(resetDb)

describe('Körpergewicht', () => {
  it('upsert legt an', async () => {
    const id = await upsertBodyWeightByDate('2026-01-15', 82.5)
    expect(await getBodyWeightByDate('2026-01-15')).toEqual({ id, date: '2026-01-15', kg: 82.5 })
    expect(await getBodyWeightByDate('2026-01-16')).toBeUndefined()
  })

  it('upsert überschreibt den Tag: gleiche id, genau ein Eintrag', async () => {
    const first = await upsertBodyWeightByDate('2026-01-15', 82.5)
    const second = await upsertBodyWeightByDate('2026-01-15', 81.9)
    expect(second).toBe(first)
    expect(await db.bodyWeights.count()).toBe(1)
    expect((await getBodyWeightByDate('2026-01-15'))?.kg).toBe(81.9)
  })

  it('zwei verschiedene Tage ergeben zwei Einträge', async () => {
    const a = makeBodyWeight({ date: '2026-01-15', kg: 82.5 })
    const b = makeBodyWeight({ date: '2026-01-16', kg: 82.1 })
    await upsertBodyWeightByDate(a.date, a.kg)
    await upsertBodyWeightByDate(b.date, b.kg)
    expect(await db.bodyWeights.count()).toBe(2)
    expect((await getBodyWeightByDate('2026-01-16'))?.kg).toBe(82.1)
    expect((await getBodyWeightByDate('2026-01-15'))?.kg).toBe(82.5)
  })

  it('ungültiges Datum wird mit InvalidDateError abgelehnt', async () => {
    await expect(upsertBodyWeightByDate('2026-02-30', 80)).rejects.toBeInstanceOf(InvalidDateError)
    await expect(upsertBodyWeightByDate('heute', 80)).rejects.toBeInstanceOf(InvalidDateError)
    await expect(getBodyWeightByDate('2026-2-3')).rejects.toBeInstanceOf(InvalidDateError)
    expect(await db.bodyWeights.count()).toBe(0)
  })

  it('Unique-Index auf date verhindert Duplikate auch bei direktem add', async () => {
    await upsertBodyWeightByDate('2026-01-15', 82)
    await expect(db.bodyWeights.add({ date: '2026-01-15', kg: 83 })).rejects.toThrow()
  })

  it('getAll aufsteigend nach Datum', async () => {
    await upsertBodyWeightByDate('2026-03-01', 80)
    await upsertBodyWeightByDate('2026-01-01', 82)
    await upsertBodyWeightByDate('2026-02-01', 81)
    expect((await getAllBodyWeights()).map((b) => b.date)).toEqual(['2026-01-01', '2026-02-01', '2026-03-01'])
  })

  it('delete entfernt den Eintrag', async () => {
    const id = await upsertBodyWeightByDate('2026-01-15', 82)
    await deleteBodyWeight(id)
    expect(await getBodyWeightByDate('2026-01-15')).toBeUndefined()
  })
})
