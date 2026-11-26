import type { DateString } from '../../types'
import { formatDayLong } from './dates'

/** Reine Hilfen für die Übersicht (Hero-Untertitel, Verlaufs- und Vorlagenkarten). */

const dayNumber = (date: DateString) => {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  return Date.UTC(y, m - 1, d) / 86_400_000
}

/** „heute“, „gestern“, „vor 3 Tagen“; nach dem Kalendertag, nicht nach Zeitstempeln. Zukunft (Import): das Datum. */
export function daysAgoText(date: DateString, today: DateString): string {
  const days = dayNumber(today) - dayNumber(date)
  if (days < 0) return formatDayLong(date)
  if (days === 0) return 'heute'
  if (days === 1) return 'gestern'
  return `vor ${days} Tagen`
}

/** Die ersten zwei Namen und die Zahl der übrigen. */
export function shortNames(names: string[]): { shown: string; more: number } {
  return { shown: names.slice(0, 2).join(' · '), more: Math.max(0, names.length - 2) }
}

export function repCountText(n: number): string {
  return n === 1 ? '1 Wiederholung' : `${n} Wiederholungen`
}

/** Zielvorgabe aus einer Vorlage, auch für 0 ohne „Noch keine“. */
export function plannedSetsText(n: number): string {
  return n === 1 ? '1 Satz' : `${n} Sätze`
}

export function setCountText(n: number): string {
  return n === 0 ? 'Noch keine Sätze' : n === 1 ? '1 Satz' : `${n} Sätze`
}

export function exerciseCountText(n: number): string {
  return n === 1 ? '1 Übung' : `${n} Übungen`
}
