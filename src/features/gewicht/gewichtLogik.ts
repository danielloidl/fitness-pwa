import type { BodyWeight } from '../../types'
import type { LineChartPoint } from '../../ui'

/** Zerlegt „YYYY-MM-DD“ in Teile. Kein new Date(string): das parst als UTC und verschiebt den Tag. */
function splitDate(date: string): { y: string; m: string; d: string } {
  const [y = '', m = '', d = ''] = date.split('-')
  return { y, m, d }
}

/** „2026-11-04“ → „04.11.“ (mit withYear: „04.11.26“). */
export function formatDateShort(date: string, withYear = false): string {
  const { y, m, d } = splitDate(date)
  return withYear ? `${d}.${m}.${y.slice(-2)}` : `${d}.${m}.`
}

/** „2026-11-04“ → „04.11.2026“. */
export function formatDateFull(date: string): string {
  const { y, m, d } = splitDate(date)
  return `${d}.${m}.${y}`
}

/** Einträge neueste zuerst (Kopie, Eingabe bleibt unverändert). */
export function sortNewestFirst(entries: readonly BodyWeight[]): BodyWeight[] {
  return [...entries].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
}

/** Letzter Eintrag nach Datum (nicht nach id), sonst undefined. */
export function latestEntry(entries: readonly BodyWeight[]): BodyWeight | undefined {
  return sortNewestFirst(entries)[0]
}

/**
 * Diagrammdaten: aufsteigend nach Datum, x = „TT.MM.“; liegen die Einträge in mehr als einem Jahr,
 * bekommen ALLE Beschriftungen „TT.MM.JJ“, damit gleiche Tage verschiedener Jahre unterscheidbar bleiben.
 */
export function buildChartData(entries: readonly BodyWeight[]): LineChartPoint[] {
  const asc = [...entries].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  const years = new Set(asc.map((e) => e.date.slice(0, 4)))
  const withYear = years.size > 1
  return asc.map((e) => ({ x: formatDateShort(e.date, withYear), y: e.kg }))
}

/**
 * 82.4 → „82,4“ (Vorbelegung des Eingabefelds, ohne Einheit und ohne Tausenderpunkt).
 * Rundet nicht auf Nachkommastellen (82,45 bleibt 82,45), bereinigt nur Gleitkomma-Artefakte.
 */
export function weightToInput(kg: number): string {
  return String(Number(kg.toPrecision(12))).replace('.', ',')
}

/** Obergrenze der Plausibilitätsprüfung in kg. */
export const MAX_WEIGHT_KG = 500

export type WeightParse = { ok: true; kg: number } | { ok: false; error: string }

/** Prüft die Eingabe aus dem Feld (Komma oder Punkt). Leer, Text, ≤ 0 oder > 500 kg → verständlicher Fehler. */
export function parseWeight(input: string, parse: (s: string) => number | null): WeightParse {
  if (input.trim() === '') return { ok: false, error: 'Bitte ein Gewicht eingeben.' }
  const kg = parse(input)
  if (kg === null) return { ok: false, error: 'Bitte eine Zahl eingeben, z. B. 82,4.' }
  if (kg <= 0) return { ok: false, error: 'Das Gewicht muss größer als 0 sein.' }
  if (kg > MAX_WEIGHT_KG) {
    return { ok: false, error: `Das Gewicht darf höchstens ${MAX_WEIGHT_KG} kg betragen. Tippfehler?` }
  }
  return { ok: true, kg }
}

const DAY_MS = 86_400_000

/** Montag der Kalenderwoche (Mo–So) als Zeitwert; UTC, damit Zeitumstellungen nichts verschieben. */
function mondayOf(date: string): number {
  const d = new Date(`${date}T00:00:00Z`)
  return d.getTime() - ((d.getUTCDay() + 6) % 7) * DAY_MS
}

/**
 * Veränderung zur Vorwoche: letzter Eintrag minus der letzte Eintrag der Kalenderwoche (Mo–So) VOR der Woche des
 * letzten Eintrags, auf 0,1 kg gerundet. Gibt es in dieser Vorwoche keinen Eintrag, gibt es keinen Vergleich
 * (undefined) – ältere Werte werden nicht als „Vorwoche“ ausgegeben.
 */
export function changeToPreviousWeek(entries: readonly BodyWeight[]): number | undefined {
  const newest = sortNewestFirst(entries)
  const last = newest[0]
  if (!last) return undefined
  const previousMonday = mondayOf(last.date) - 7 * DAY_MS
  const reference = newest.find((e) => mondayOf(e.date) === previousMonday)
  if (!reference) return undefined
  return Math.round((last.kg - reference.kg) * 10) / 10 || 0
}
