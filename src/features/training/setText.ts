import { formatUnit, formatValue } from '../../ui'

/** Trainingsgewichte zeigen bis zu 2 Nachkommastellen (61,25 kg); Essen und Körpergewicht bleiben bei 1. */
const KG = { maxDecimals: 2 }

/** Nur die Zahl, z. B. für die Spalte „kg“. */
export function kgValue(weightKg: number): string {
  return formatValue(weightKg, KG)
}

/** „61,25 kg“ (geschütztes Leerzeichen). */
export function kgText(weightKg: number): string {
  return formatUnit(weightKg, 'kg', KG)
}

/** „62,5 kg × 8“ (geschütztes Leerzeichen zwischen Zahl und Einheit). */
export function setLine(set: { weightKg: number; reps: number }): string {
  return `${kgText(set.weightKg)} × ${set.reps}`
}

/** „Letztes Mal: 60 kg × 8 · 62,5 kg × 6“ oder `undefined` ohne frühere Sätze. */
export function lastTimeText(sets: Array<{ weightKg: number; reps: number }>): string | undefined {
  return sets.length ? `Letztes Mal: ${sets.map(setLine).join(' · ')}` : undefined
}
