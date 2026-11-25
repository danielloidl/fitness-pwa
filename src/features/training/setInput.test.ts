import { describe, expect, it } from 'vitest'
import { parseDecimal } from '../../ui'
import { validateSetInput } from './setInput'

const check = (w: string, r: string) => validateSetInput(w, r, parseDecimal)

describe('validateSetInput', () => {
  it('akzeptiert Komma und Punkt und liefert Zahlen', () => {
    expect(check('62,5', '8').value).toEqual({ weightKg: 62.5, reps: 8 })
    expect(check('62.5', ' 8 ').value).toEqual({ weightKg: 62.5, reps: 8 })
  })
  it('Gewicht 0 ist erlaubt (Körpergewicht)', () => {
    expect(check('0', '10').value).toEqual({ weightKg: 0, reps: 10 })
  })
  it('Grenzwerte 1000 kg und 1000 Wiederholungen sind ok', () => {
    expect(check('1000', '1000').value).toEqual({ weightKg: 1000, reps: 1000 })
  })
  it('Gewicht über 1000 kg wird abgelehnt (knapp darüber und riesig)', () => {
    for (const w of ['1000,1', '1001', '99999', '1000000000000000000000']) {
      const r = check(w, '8')
      expect(r.value).toBeUndefined()
      expect(r.weightError).toBe('Das Gewicht darf höchstens 1000 kg betragen.')
      expect(r.repsError).toBeUndefined()
    }
  })
  it('negatives oder fehlendes Gewicht wird abgelehnt', () => {
    for (const w of ['-1', '-0,5', '', 'abc']) {
      const r = check(w, '8')
      expect(r.value).toBeUndefined()
      expect(r.weightError).toBe('Bitte ein Gewicht in kg eingeben (z. B. 62,5).')
    }
  })
  it('Wiederholungen über 1000 werden abgelehnt', () => {
    for (const r of ['1001', '99999', '1000000000000000000000']) {
      const res = check('60', r)
      expect(res.value).toBeUndefined()
      expect(res.repsError).toBe('Es sind höchstens 1000 Wiederholungen möglich.')
    }
  })
  it('Wiederholungen: 0, Dezimalstelle, negativ, leer und Text werden abgelehnt', () => {
    for (const r of ['0', '8,5', '8.5', '-3', '', 'acht']) {
      const res = check('60', r)
      expect(res.value).toBeUndefined()
      expect(res.repsError).toBe('Bitte die Wiederholungen als ganze Zahl eingeben (mindestens 1).')
    }
  })
  it('meldet beide Fehler gleichzeitig', () => {
    const r = check('5000', '0')
    expect(r.value).toBeUndefined()
    expect(r.weightError).toBeDefined()
    expect(r.repsError).toBeDefined()
  })
})
