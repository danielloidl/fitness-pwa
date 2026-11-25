import { FoodInUseError, InvalidDateError, ReferenceNotFoundError, ValidationError } from '../../db'
import { parseDecimal } from '../../ui'
import type { DailyGoal, Food } from '../../types'

/** Obergrenzen der Plausibilitätsprüfung. */
export const MAX_AMOUNT_G = 100_000
export const MAX_NUTRIENT = 10_000

const NUTRIENT_TOO_BIG = 'Der Wert darf höchstens 10.000 betragen.'

/** Zahl für ein Eingabefeld: 82.5 → „82,5“ (deutsche Schreibweise, ohne Tausenderpunkt). */
export function toInput(n: number): string {
  return String(n).replace('.', ',')
}

export interface FoodFields {
  name: string
  kcal: string
  protein: string
  carbs: string
  fat: string
}

export type FoodErrors = Partial<Record<keyof FoodFields, string>>

/** Prüft die Eingaben für ein Lebensmittel. kcal ist Pflicht; leere Makros zählen als 0. */
export function validateFood(f: FoodFields): { errors: FoodErrors } | { value: Omit<Food, 'id'> } {
  const errors: FoodErrors = {}
  const name = f.name.trim()
  if (name === '') errors.name = 'Bitte einen Namen eingeben.'

  const num = (s: string, required: boolean): number | null | 'invalid' => {
    if (s.trim() === '') return required ? 'invalid' : 0
    const n = parseDecimal(s)
    return n === null || n < 0 ? 'invalid' : n
  }
  const tooBig = (v: number | null | 'invalid') => typeof v === 'number' && v > MAX_NUTRIENT
  const kcal = num(f.kcal, true)
  const protein = num(f.protein, false)
  const carbs = num(f.carbs, false)
  const fat = num(f.fat, false)
  if (kcal === 'invalid') errors.kcal = 'Bitte eine Zahl ab 0 eingeben.'
  else if (tooBig(kcal)) errors.kcal = NUTRIENT_TOO_BIG
  if (protein === 'invalid') errors.protein = 'Bitte eine Zahl ab 0 eingeben.'
  else if (tooBig(protein)) errors.protein = NUTRIENT_TOO_BIG
  if (carbs === 'invalid') errors.carbs = 'Bitte eine Zahl ab 0 eingeben.'
  else if (tooBig(carbs)) errors.carbs = NUTRIENT_TOO_BIG
  if (fat === 'invalid') errors.fat = 'Bitte eine Zahl ab 0 eingeben.'
  else if (tooBig(fat)) errors.fat = NUTRIENT_TOO_BIG
  if (Object.keys(errors).length > 0) return { errors }
  return { value: { name, kcal: kcal as number, protein: protein as number, carbs: carbs as number, fat: fat as number } }
}

/** Menge in g: Zahl größer 0 und höchstens 100.000. */
export function validateAmount(s: string): { error: string } | { value: number } {
  const n = parseDecimal(s)
  if (n === null || n <= 0) return { error: 'Bitte eine Menge größer 0 eingeben.' }
  if (n > MAX_AMOUNT_G) return { error: 'Die Menge darf höchstens 100.000 g betragen.' }
  return { value: n }
}

export interface GoalFields {
  kcal: string
  protein: string
  carbs: string
  fat: string
}

export type GoalErrors = Partial<Record<keyof GoalFields, string>>

/** Alle vier Werte sind Pflicht und müssen Zahlen ≥ 0 sein. */
export function validateGoal(f: GoalFields): { errors: GoalErrors } | { value: DailyGoal } {
  const errors: GoalErrors = {}
  const out = {} as DailyGoal
  for (const key of ['kcal', 'protein', 'carbs', 'fat'] as const) {
    const n = parseDecimal(f[key])
    if (n === null || n < 0) errors[key] = 'Bitte eine Zahl ab 0 eingeben.'
    else if (n > MAX_NUTRIENT) errors[key] = NUTRIENT_TOO_BIG
    else out[key] = n
  }
  return Object.keys(errors).length > 0 ? { errors } : { value: out }
}

/** Verständliche deutsche Meldung für Fehler der Datenschicht. */
export function errorMessage(e: unknown, fallback = 'Das hat nicht geklappt. Bitte versuche es noch einmal.'): string {
  if (e instanceof FoodInUseError) {
    return `Dieses Lebensmittel wird noch in ${e.usageCount} ${e.usageCount === 1 ? 'Eintrag' : 'Einträgen'} verwendet und kann nicht gelöscht werden. Lösche zuerst diese Einträge.`
  }
  if (e instanceof ReferenceNotFoundError) return 'Das Lebensmittel gibt es nicht mehr. Bitte lade die Seite neu.'
  if (e instanceof InvalidDateError) return 'Das Datum ist ungültig.'
  if (e instanceof ValidationError) return 'Die Eingabe ist ungültig. Bitte prüfe die Werte.'
  return fallback
}
