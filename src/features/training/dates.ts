import type { DateString } from '../../types'

function parts(date: DateString): { y: number; m: number; d: number } {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  return { y, m, d }
}

const two = (n: number) => String(n).padStart(2, '0')

/** „2026-11-12“ → „12.11.“ (mit withYear: „12.11.26“), für Diagrammachsen. */
export function formatDayShort(date: DateString, withYear = false): string {
  const { y, m, d } = parts(date)
  return withYear ? `${two(d)}.${two(m)}.${two(y % 100)}` : `${two(d)}.${two(m)}.`
}

/** Meldung, wenn ein Training in der Zukunft liegen würde. */
export const FUTURE_DATE_MESSAGE = 'Das Datum darf nicht in der Zukunft liegen.'

/** Heute ist erlaubt, später nicht (YYYY-MM-DD lässt sich als Text vergleichen). */
export function isFutureDate(date: DateString, today: DateString): boolean {
  return date > today
}

const WEEKDAYS = ['So.', 'Mo.', 'Di.', 'Mi.', 'Do.', 'Fr.', 'Sa.']

/** „2026-11-12“ → „Do., 12.11.2026“. */
export function formatDayLong(date: DateString): string {
  const { y, m, d } = parts(date)
  const weekday = WEEKDAYS[new Date(y, m - 1, d).getDay()]!
  return `${weekday}, ${two(d)}.${two(m)}.${y}`
}
