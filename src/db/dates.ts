import type { DateString } from '../types'
import { InvalidDateError } from './errors'

/** Lokales Datum (nicht UTC) als "YYYY-MM-DD". */
export function toDateString(date: Date): DateString {
  const y = String(date.getFullYear()).padStart(4, '0')
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function todayDateString(): DateString {
  return toDateString(new Date())
}

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
}

/** true nur für Strings YYYY-MM-DD mit Jahr 1900–9999, die einen echten Kalendertag benennen (kein 2026-02-30). */
export function isValidDateString(value: unknown): value is DateString {
  if (typeof value !== 'string') return false
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!m) return false
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  if (y < 1900 || y > 9999 || mo < 1 || mo > 12 || d < 1) return false
  const max = mo === 2 && isLeapYear(y) ? 29 : (DAYS_IN_MONTH[mo - 1] ?? 0)
  return d <= max
}

/** Wirft InvalidDateError, wenn value kein gültiger Kalendertag YYYY-MM-DD ist. */
export function assertValidDateString(value: unknown): asserts value is DateString {
  if (!isValidDateString(value)) throw new InvalidDateError(value)
}
