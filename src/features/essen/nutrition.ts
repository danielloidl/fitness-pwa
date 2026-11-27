import type { DateString, Food, FoodEntry, FoodEntryWithFood } from '../../types'
import { toDateString } from '../../db'

/**
 * Reine Fachlogik für die Essen-Seite (ohne React, ohne Datenbank).
 * Alle Nährwerte eines Lebensmittels gelten PRO 100 g; die Menge eines Eintrags ist in g.
 */

export interface Nutrition {
  kcal: number
  protein: number
  carbs: number
  fat: number
}

export const ZERO_NUTRITION: Nutrition = { kcal: 0, protein: 0, carbs: 0, fat: 0 }

/** kcal auf ganze Zahlen, Makros auf eine Nachkommastelle. */
export function roundKcal(n: number): number {
  return Math.round(n)
}

export function roundMacro(n: number): number {
  return Math.round((n + Number.EPSILON) * 10) / 10
}

export function roundNutrition(n: Nutrition): Nutrition {
  return { kcal: roundKcal(n.kcal), protein: roundMacro(n.protein), carbs: roundMacro(n.carbs), fat: roundMacro(n.fat) }
}

/** Ungerundete Nährwerte einer Menge: Wert pro 100 g × Menge / 100. */
export function rawNutrition(food: Pick<Food, 'kcal' | 'protein' | 'carbs' | 'fat'>, amountG: number): Nutrition {
  const f = amountG / 100
  return { kcal: food.kcal * f, protein: food.protein * f, carbs: food.carbs * f, fat: food.fat * f }
}

/** Gerundete Nährwerte eines Eintrags (kcal ganzzahlig, Makros 1 Nachkommastelle). */
export function entryNutrition(food: Pick<Food, 'kcal' | 'protein' | 'carbs' | 'fat'>, amountG: number): Nutrition {
  return roundNutrition(rawNutrition(food, amountG))
}

/**
 * Tagessumme: addiert die UNGERUNDETEN Werte aller Einträge mit bekanntem Lebensmittel und rundet erst das Ergebnis.
 * Die Zeilen werden dagegen einzeln gerundet. Die Summe weicht deshalb von der Summe der angezeigten Zeilen ab, und
 * die Abweichung wächst mit der Zahl der Einträge (bis ca. 0,5 kcal bzw. 0,05 g je Eintrag; z. B. 10 × 2,4 kcal:
 * Zeilen je „2“, Summe 24 statt 20). Bewusst so entschieden: die Summe ist die
 * genauere Zahl. Einträge ohne Lebensmittel (inkonsistente Daten) zählen nicht mit und werden in `unknownCount` gemeldet.
 */
export function daySummary(items: FoodEntryWithFood[]): { total: Nutrition; unknownCount: number } {
  let sum = { ...ZERO_NUTRITION }
  let unknownCount = 0
  for (const { entry, food } of items) {
    if (!food) {
      unknownCount++
      continue
    }
    const n = rawNutrition(food, entry.amountG)
    sum = { kcal: sum.kcal + n.kcal, protein: sum.protein + n.protein, carbs: sum.carbs + n.carbs, fat: sum.fat + n.fat }
  }
  return { total: roundNutrition(sum), unknownCount }
}

/** Der zuletzt erfasste Eintrag zu einem Lebensmittel, sonst undefined. */
export function lastEntryFor<T extends Pick<FoodEntry, 'foodId' | 'createdAt' | 'id'>>(foodId: number, entries: T[]): T | undefined {
  let best: T | undefined
  for (const e of entries) {
    if (e.foodId !== foodId) continue
    if (!best || e.createdAt > best.createdAt || (e.createdAt === best.createdAt && e.id > best.id)) best = e
  }
  return best
}

/** Menge des zuletzt erfassten Eintrags zu einem Lebensmittel, sonst undefined. */
export function lastAmountFor(foodId: number, entries: Pick<FoodEntry, 'foodId' | 'createdAt' | 'id' | 'amountG'>[]): number | undefined {
  return lastEntryFor(foodId, entries)?.amountG
}

/** Groß-/Kleinschreibung egal, führende/nachfolgende Leerzeichen egal; leere Suche = alle. */
export function filterFoods(foods: Food[], query: string): Food[] {
  const q = query.trim().toLocaleLowerCase('de')
  if (q === '') return foods
  return foods.filter((f) => f.name.toLocaleLowerCase('de').includes(q))
}

// ---------------------------------------------------------------------------
// Datum
// ---------------------------------------------------------------------------

function parseDay(date: DateString): Date {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1)
}

/** Verschiebt einen Kalendertag um `days` (negativ = zurück), in lokaler Zeit (Monats-/Jahreswechsel korrekt). */
export function shiftDate(date: DateString, days: number): DateString {
  const d = parseDay(date)
  d.setDate(d.getDate() + days)
  return toDateString(d)
}

/** „Donnerstag, 12. November 2026“. */
export function formatDateDe(date: DateString): string {
  return parseDay(date).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

/** Kurzform mit Wochentag: „Do., 12.11.2026“. */
export function formatDateShortDe(date: DateString): string {
  return parseDay(date).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })
}

/** „12.11.“, außerhalb des laufenden Jahres (von `today`) mit Jahr: „31.12.2025“. */
export function formatDayMonthDe(date: DateString, today: DateString): string {
  const year = date.slice(0, 4)
  return `${date.slice(8)}.${date.slice(5, 7)}.${year === today.slice(0, 4) ? '' : year}`
}

/** „Heute“, „Gestern“, „Morgen“, sonst der Wochentag. */
export function dayLabel(date: DateString, today: DateString): string {
  if (date === today) return 'Heute'
  if (date === shiftDate(today, -1)) return 'Gestern'
  if (date === shiftDate(today, 1)) return 'Morgen'
  return parseDay(date).toLocaleDateString('de-DE', { weekday: 'long' })
}
