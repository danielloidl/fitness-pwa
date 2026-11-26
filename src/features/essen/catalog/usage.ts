import type { Food, FoodEntry } from '../../../types'

/** Nach so vielen Tagen zählt eine Benutzung nur noch halb. */
export const HALF_LIFE_DAYS = 14
const HALF_LIFE_MS = HALF_LIFE_DAYS * 24 * 60 * 60 * 1000

export type UsageEntry = Pick<FoodEntry, 'foodId' | 'createdAt'>

export interface FoodUsage {
  /** Anzahl der Essenseinträge. */
  count: number
  /** Zeitpunkt (ms) des neuesten Eintrags. */
  lastUsed: number
  /** Häufigkeit, gewichtet nach Alter (Halbwertszeit HALF_LIFE_DAYS). */
  weight: number
}

/**
 * Nutzung je Lebensmittel. Das Alter wird zum neuesten Eintrag insgesamt gemessen, nicht zur Uhrzeit: so ist das
 * Ergebnis nur von den Einträgen abhängig (die Reihenfolge wäre mit „jetzt“ als Bezug dieselbe).
 */
export function foodUsage(entries: readonly UsageEntry[]): Map<number, FoodUsage> {
  const newest = entries.reduce((max, e) => Math.max(max, e.createdAt), 0)
  const usage = new Map<number, FoodUsage>()
  for (const e of entries) {
    const u = usage.get(e.foodId) ?? { count: 0, lastUsed: 0, weight: 0 }
    u.count++
    u.lastUsed = Math.max(u.lastUsed, e.createdAt)
    u.weight += 0.5 ** ((newest - e.createdAt) / HALF_LIFE_MS)
    usage.set(e.foodId, u)
  }
  return usage
}

/**
 * Zuletzt und häufig genutzte Lebensmittel zuerst: höheres Gewicht (siehe foodUsage), dann neuere Benutzung, dann Name.
 * Nie benutzte folgen alphabetisch. Die Eingabeliste bleibt unverändert.
 */
export function orderFoodsByUsage(foods: readonly Food[], entries: readonly UsageEntry[]): Food[] {
  const usage = foodUsage(entries)
  return [...foods].sort((a, b) => {
    const ua = usage.get(a.id)
    const ub = usage.get(b.id)
    return (
      (ub?.weight ?? 0) - (ua?.weight ?? 0) || (ub?.lastUsed ?? 0) - (ua?.lastUsed ?? 0) || a.name.localeCompare(b.name, 'de')
    )
  })
}
