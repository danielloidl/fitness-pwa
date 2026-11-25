import type { BodyWeight } from '../types'
import { db } from './db'
import { assertValidDateString } from './dates'
import { addWithIdLimit } from './ids'
import { prepareNew } from './rules'

/** Legt den Tageseintrag an oder überschreibt ihn (pro Tag genau ein Eintrag). Gibt die id zurück. */
export async function upsertBodyWeightByDate(date: string, kg: number): Promise<number> {
  const clean = prepareNew('bodyWeights', { date, kg }) // InvalidDateError bzw. ValidationError (kg > 0)
  return db.transaction('rw', db.bodyWeights, async () => {
    const existing = await db.bodyWeights.where('date').equals(date).first()
    if (existing) {
      await db.bodyWeights.update(existing.id, { kg: clean['kg'] as number })
      return existing.id
    }
    return addWithIdLimit(db.bodyWeights, clean)
  })
}

export async function deleteBodyWeight(id: number): Promise<void> {
  await db.bodyWeights.delete(id)
}

export async function getBodyWeightByDate(date: string): Promise<BodyWeight | undefined> {
  assertValidDateString(date)
  return db.bodyWeights.where('date').equals(date).first()
}

/** Alle Einträge, aufsteigend nach Datum. */
export async function getAllBodyWeights(): Promise<BodyWeight[]> {
  return db.bodyWeights.orderBy('date').toArray()
}
