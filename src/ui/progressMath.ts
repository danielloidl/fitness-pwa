/** Reine Rechenlogik für Kalorien-Ring, Makro-Balken und Wochenstreifen (ohne React). */

export const RING_SIZE = 176
export const RING_STROKE = 14
export const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2
export const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

const clean = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0)

export interface RingState {
  /** gegessen, auf ganze kcal gerundet */
  consumed: number
  /** Ziel, gerundet; null = kein (gültiges) Ziel */
  goal: number | null
  /** Anteil 0…1 (über dem Ziel: 1) */
  fraction: number
  over: boolean
  remaining: number
  excess: number
  /** stroke-dashoffset bei dasharray = Umfang */
  dashOffset: number
}

export function ringState(consumed: number, goal?: number | null): RingState {
  const c = Math.round(clean(consumed))
  const g = goal == null || Math.round(clean(goal)) === 0 ? null : Math.round(goal)
  const over = g !== null && c > g
  const fraction = g === null ? 0 : Math.min(c / g, 1)
  return {
    consumed: c,
    goal: g,
    fraction,
    over,
    remaining: g === null ? 0 : Math.max(g - c, 0),
    excess: g === null ? 0 : Math.max(c - g, 0),
    dashOffset: RING_CIRCUMFERENCE * (1 - fraction),
  }
}

/** Balkenfüllung in Prozent (0…100) und ob das Ziel überschritten ist. Ohne gültiges Ziel: null. */
export function barState(value: number, goal?: number | null): { percent: number; over: boolean; goal: number } | null {
  if (goal == null || clean(goal) === 0) return null
  const v = clean(value)
  return { percent: Math.min((v / goal) * 100, 100), over: v > goal, goal }
}

const parseDay = (date: string) => new Date(`${date}T00:00:00Z`)

/**
 * Die 7 Plätze (Mo…So) der Woche, in der `date` (JJJJ-MM-TT) liegt. UTC, damit Zeitumstellungen nichts verschieben.
 * Tage außerhalb der Jahre 1900–9999 (Grenzen der Datenschicht) sind `null`, ebenso alle bei unlesbarem `date`.
 */
export function weekDays(date: string): (string | null)[] {
  const d = parseDay(date)
  const monday = d.getTime() - ((d.getUTCDay() + 6) % 7) * 86_400_000
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(monday + i * 86_400_000)
    const year = day.getUTCFullYear()
    // Vergleich ist auch bei NaN (ungültiges Datum) falsch, toISOString wirft dann also nie
    return year >= 1900 && year <= 9999 ? day.toISOString().slice(0, 10) : null
  })
}

/** „Montag, 23. November“ */
export function dayLabel(date: string): string {
  return parseDay(date).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
}
