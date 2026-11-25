import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { InvalidDateError } from './errors'
import { assertValidDateString, isValidDateString, toDateString, todayDateString } from './dates'

// Zeitzone fest auf Europe/Berlin (UTC+1 im Winter), damit lokal und UTC sich unterscheiden.
const originalTz = process.env.TZ
process.env.TZ = 'Europe/Berlin'
afterAll(() => {
  if (originalTz === undefined) delete process.env.TZ
  else process.env.TZ = originalTz
})

describe('toDateString', () => {
  it('läuft in der erwarteten Zeitzone (Voraussetzung der Tests unten)', () => {
    expect(new Date(2026, 0, 1).getTimezoneOffset()).toBe(-60)
  })

  it('formatiert mit führenden Nullen', () => {
    expect(toDateString(new Date(2026, 0, 5))).toBe('2026-01-05')
  })

  it('Monatsende und Jahreswechsel', () => {
    expect(toDateString(new Date(2026, 0, 31))).toBe('2026-01-31')
    expect(toDateString(new Date(2025, 11, 31))).toBe('2025-12-31')
    expect(toDateString(new Date(2026, 0, 1))).toBe('2026-01-01')
    expect(toDateString(new Date(2024, 1, 29))).toBe('2024-02-29')
  })

  it('nutzt die lokale Zeit, nicht UTC: 00:30 lokal ist in UTC noch der Vortag', () => {
    const d = new Date(2026, 0, 1, 0, 30)
    expect(d.toISOString().slice(0, 10)).toBe('2025-12-31') // UTC wäre falsch
    expect(toDateString(d)).toBe('2026-01-01')
    expect(toDateString(new Date(2026, 5, 10, 23, 59, 59))).toBe('2026-06-10')
    expect(toDateString(new Date(2026, 5, 10, 0, 0, 1))).toBe('2026-06-10')
  })
})

describe('todayDateString', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('liefert das lokale Tagesdatum der aktuellen Zeit', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2025, 11, 31, 23, 30))
    expect(todayDateString()).toBe('2025-12-31')
    vi.setSystemTime(new Date(2026, 0, 1, 0, 30))
    expect(todayDateString()).toBe('2026-01-01')
  })
})

describe('isValidDateString / assertValidDateString', () => {
  it('akzeptiert echte Kalendertage inkl. Schalttag', () => {
    for (const ok of ['2026-01-01', '2026-12-31', '2024-02-29', '2026-04-30']) {
      expect(isValidDateString(ok)).toBe(true)
      expect(() => assertValidDateString(ok)).not.toThrow()
    }
  })

  it('lehnt unmögliche Tage und falsche Formate ab', () => {
    const bad = ['2026-02-30', '2025-02-29', '2026-04-31', '2026-13-01', '2026-00-10', '2026-01-00', '2026-1-5',
      '26-01-05', '2026/01/05', '2026-01-05T10:00', ' 2026-01-05', '', 'heute']
    for (const value of bad) {
      expect(isValidDateString(value), value).toBe(false)
      expect(() => assertValidDateString(value), value).toThrow(InvalidDateError)
    }
  })

  it('Schaltjahre nach Formel: 1900 und 2100 nein, 2000 und 2024 ja', () => {
    expect(isValidDateString('1900-02-29')).toBe(false)
    expect(isValidDateString('2000-02-29')).toBe(true)
    expect(isValidDateString('2100-02-29')).toBe(false)
    expect(isValidDateString('2024-02-29')).toBe(true)
    expect(isValidDateString('2023-02-29')).toBe(false)
    expect(isValidDateString('2000-02-30')).toBe(false)
  })

  it('erzwingt Jahre 1900–9999', () => {
    expect(isValidDateString('1900-01-01')).toBe(true)
    expect(isValidDateString('9999-12-31')).toBe(true)
    expect(isValidDateString('1899-12-31')).toBe(false)
    expect(isValidDateString('0000-02-29')).toBe(false)
    expect(isValidDateString('0000-01-01')).toBe(false)
    expect(isValidDateString('0099-06-15')).toBe(false)
    expect(isValidDateString('10000-01-01')).toBe(false)
  })

  it('lehnt Nicht-Strings ab', () => {
    for (const value of [undefined, null, 20260105, new Date(2026, 0, 5)]) {
      expect(isValidDateString(value)).toBe(false)
    }
  })
})
