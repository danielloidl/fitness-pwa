import { formatUnit } from '../../ui'

/** „62,5 kg × 8“ (geschütztes Leerzeichen zwischen Zahl und Einheit). */
export function setLine(set: { weightKg: number; reps: number }): string {
  return `${formatUnit(set.weightKg, 'kg')} × ${set.reps}`
}

/** „Letztes Mal: 60 kg × 8 · 62,5 kg × 6“ oder `undefined` ohne frühere Sätze. */
export function lastTimeText(sets: Array<{ weightKg: number; reps: number }>): string | undefined {
  return sets.length ? `Letztes Mal: ${sets.map(setLine).join(' · ')}` : undefined
}
