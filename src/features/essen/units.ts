/**
 * Menge + Einheit (K27/K28/K31), ohne React. Maßgeblich bleibt immer die Menge in g (FoodEntry.amountG); die Portion
 * eines Eintrags hält nur fest, wie die Menge eingegeben wurde.
 */
import { portionMatchesAmount } from '../../db'
import { formatUnit, formatValue } from '../../ui'
import type { EntryPortion, Food, FoodEntry } from '../../types'
import { MAX_AMOUNT_G, toInput, validateAmount } from './forms'
import { entryNutrition, lastEntryFor, roundMacro } from './nutrition'
import { pluralLabel, portionsFor } from './portions'

export const GRAM_KEY = 'g'

export interface Unit {
  /** Eindeutig je Lebensmittel: Portionsname klein geschrieben, bzw. „g“. */
  key: string
  label: string
  /** Gewicht EINER Einheit in g. */
  grams: number
  /** Durchschnittswert aus der Portionstabelle (in der Oberfläche „ca.“). */
  approx: boolean
}

export const GRAM_UNIT: Unit = { key: GRAM_KEY, label: 'g', grams: 1, approx: false }

type UnitFood = Pick<Food, 'name' | 'portions'>

const keyOf = (label: string) => label.trim().toLowerCase()

/**
 * Wählbare Einheiten: eigene Portionen (sie hat der Nutzer selbst festgelegt, deshalb zuerst und mit Vorrang bei gleichem
 * Namen), dann die der Tabelle, dann immer g. `entryPortion` (beim Bearbeiten) behält das Gewicht, mit dem der Eintrag
 * erfasst wurde, auch wenn die Portion inzwischen geändert oder gelöscht ist.
 */
export function unitsFor(food: UnitFood, entryPortion?: EntryPortion): Unit[] {
  const table = portionsFor(food.name)
  const units: Unit[] = []
  const add = (label: string, grams: number, approx: boolean) => {
    const key = keyOf(label)
    if (key === GRAM_KEY || units.some((u) => u.key === key)) return
    units.push({ key, label, grams, approx })
  }
  for (const p of food.portions ?? []) add(p.label, p.grams, false)
  for (const p of table) add(p.label, p.grams, true)
  if (entryPortion) {
    const { label, grams } = entryPortion
    const unit = { key: keyOf(label), label, grams, approx: table.some((p) => p.label === label && p.grams === grams) }
    const i = units.findIndex((u) => u.key === unit.key)
    if (i >= 0) units[i] = unit
    else if (unit.key !== GRAM_KEY) units.push(unit)
  }
  return [...units, GRAM_UNIT]
}

type HistoryEntry = Pick<FoodEntry, 'foodId' | 'createdAt' | 'id' | 'amountG' | 'portion'>

/**
 * Vorauswahl beim Hinzufügen: die Einheit des letzten Eintrags (ohne Portion = g). Ohne früheren Eintrag, oder wenn es
 * dessen Portion nicht mehr gibt: die erste Portion, sonst g.
 */
export function preselectedUnit(units: Unit[], foodId: number | undefined, entries: HistoryEntry[]): Unit {
  const last = foodId === undefined ? undefined : lastEntryFor(foodId, entries)
  if (last) {
    const key = last.portion && portionMatchesAmount(last.amountG, last.portion) ? keyOf(last.portion.label) : GRAM_KEY
    const match = units.find((u) => u.key === key)
    if (match) return match
  }
  return units[0]!
}

/** Vorbelegte Menge: 1 bei einer Portion, bei g die zuletzt erfasste Grammzahl (sonst leer). */
export function defaultAmount(unit: Unit, foodId: number | undefined, entries: HistoryEntry[]): string {
  if (unit.key !== GRAM_KEY) return '1'
  const last = foodId === undefined ? undefined : lastEntryFor(foodId, entries)
  return last ? toInput(roundMacro(last.amountG)) : ''
}

export type Quantity = { amountG: number; portion?: EntryPortion }

/** Eingabe (Anzahl bzw. g) → Menge in g (auf 0,1 g gerundet) und bei Portionen deren Kopie. */
export function quantityFor(unit: Unit, text: string): { error: string } | { value: Quantity } {
  const r = validateAmount(text)
  // Eine Anzahl hat dieselben Grenzen wie eine Grammzahl (größer 0, höchstens 100.000)
  if ('error' in r) return r
  if (unit.key === GRAM_KEY) return { value: { amountG: r.value } }
  const amountG = roundMacro(r.value * unit.grams)
  if (amountG <= 0) return { error: 'Bitte eine Menge größer 0 eingeben.' }
  if (amountG > MAX_AMOUNT_G) return { error: 'Die Menge darf höchstens 100.000 g betragen.' }
  return { value: { amountG, portion: { label: unit.label, grams: unit.grams, count: r.value } } }
}

/** Name für die Anzeige ohne Klammern, damit vor dem Gewicht keine zweite folgt: „Stück (S)“ → „Stück S“. */
export function displayLabel(label: string): string {
  return label.replace(/[()]/g, '')
}

/** „52 g“ bzw. bei Tabellenwerten (Durchschnitt) „ca. 52 g“. */
export function weightText(grams: number, approx: boolean): string {
  return `${approx ? 'ca. ' : ''}${formatUnit(grams, 'g')}`
}

/** „2 Stück“; bei eigenen Namen ohne bekannte Mehrzahl „3 × Keks“. */
export function countText(count: number, label: string): string {
  const number = formatValue(count, { maxDecimals: 2 })
  const known = pluralLabel(label, count)
  return known === undefined ? `${number} × ${displayLabel(label)}` : `${number} ${displayLabel(known)}`
}

/**
 * Menge nach einem Einheitenwechsel (Hinzufügen und Bearbeiten gleich). Die Auswahl folgt beim Blättern mit den Pfeilen
 * dem Fokus, deshalb geht dabei nichts verloren: Portion → Portion behält die Anzahl, Portion → g ergibt die
 * gleichwertige Grammzahl (bei ungültiger Eingabe `fallback`), g → Portion beginnt bei 1.
 */
export function amountAfterSwitch(from: Unit, amount: string, to: Unit, fallback: string): string {
  if (to.key !== GRAM_KEY) return from.key === GRAM_KEY ? '1' : amount
  const current = quantityFor(from, amount)
  return 'error' in current ? fallback : toInput(current.value.amountG)
}

/** Tagesliste: „2 Stück (104 g)“, ohne (passende) Portion „150 g“. */
export function entryAmountText(entry: Pick<FoodEntry, 'amountG' | 'portion'>): string {
  const grams = formatUnit(entry.amountG, 'g')
  const p = entry.portion
  return p && portionMatchesAmount(entry.amountG, p) ? `${countText(p.count, p.label)} (${grams})` : grams
}

/**
 * Such- und Zuletzt-Liste: „1 Stück (ca. 52 g) · 81 kcal“. Gezeigt wird die zuletzt benutzte Portion (wie vorausgewählt),
 * sonst die erste; ohne Portion `undefined`.
 */
export function portionSummary(
  food: Pick<Food, 'name' | 'kcal' | 'protein' | 'carbs' | 'fat' | 'portions'>,
  foodId?: number,
  entries: HistoryEntry[] = [],
): string | undefined {
  const units = unitsFor(food)
  const last = preselectedUnit(units, foodId, entries)
  const unit = last.key === GRAM_KEY ? units[0]! : last
  if (unit.key === GRAM_KEY) return undefined
  const kcal = formatUnit(entryNutrition(food, unit.grams).kcal, 'kcal')
  return `${countText(1, unit.label)} (${weightText(unit.grams, unit.approx)}) · ${kcal}`
}
