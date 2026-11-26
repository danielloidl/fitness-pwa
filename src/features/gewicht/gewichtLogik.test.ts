import { describe, expect, it } from 'vitest'
import { parseDecimal } from '../../ui'
import {
  buildChartData,
  changeToPreviousWeek,
  formatDateFull,
  formatDateShort,
  latestEntry,
  parseWeight,
  sortNewestFirst,
  weightToInput,
} from './gewichtLogik'

const e = (id: number, date: string, kg: number) => ({ id, date, kg })

describe('Datumsformat', () => {
  it('zerlegt den String ohne Zeitzonen-Verschiebung', () => {
    expect(formatDateShort('2026-11-04')).toBe('04.11.')
    expect(formatDateShort('2026-01-01')).toBe('01.01.')
    expect(formatDateShort('2026-12-31', true)).toBe('31.12.26')
    expect(formatDateFull('2026-11-04')).toBe('04.11.2026')
  })
})

describe('Sortierung', () => {
  const list = [e(2, '2026-03-01', 80), e(1, '2026-05-01', 81), e(3, '2026-04-01', 79)]
  it('neueste zuerst, Eingabe unverändert', () => {
    expect(sortNewestFirst(list).map((x) => x.date)).toEqual(['2026-05-01', '2026-04-01', '2026-03-01'])
    expect(list[0]!.date).toBe('2026-03-01')
  })
  it('letzter Eintrag nach Datum, nicht nach id', () => {
    expect(latestEntry(list)).toEqual(e(1, '2026-05-01', 81))
    expect(latestEntry([])).toBeUndefined()
  })
})

describe('buildChartData', () => {
  it('sortiert aufsteigend nach Datum und beschriftet TT.MM.', () => {
    const data = buildChartData([e(1, '2026-11-04', 82.1), e(2, '2026-10-30', 82.9), e(3, '2026-11-01', 82.4)])
    expect(data).toEqual([
      { x: '30.10.', y: 82.9 },
      { x: '01.11.', y: 82.4 },
      { x: '04.11.', y: 82.1 },
    ])
  })
  it('nimmt bei Jahreswechsel überall das Jahr dazu', () => {
    const data = buildChartData([e(1, '2027-01-02', 81), e(2, '2026-12-30', 82)])
    expect(data).toEqual([
      { x: '30.12.26', y: 82 },
      { x: '02.01.27', y: 81 },
    ])
  })
  it('leere Liste → leere Daten', () => {
    expect(buildChartData([])).toEqual([])
  })
})

describe('Eingabe', () => {
  it('weightToInput nutzt das Komma', () => {
    expect(weightToInput(82.4)).toBe('82,4')
    expect(weightToInput(80)).toBe('80')
  })
  it('weightToInput rundet nicht, bereinigt nur Gleitkomma-Artefakte', () => {
    expect(weightToInput(82.45)).toBe('82,45')
    expect(weightToInput(0.1 + 0.2)).toBe('0,3')
    expect(parseWeight(weightToInput(82.45), parseDecimal)).toEqual({ ok: true, kg: 82.45 })
  })
  it('parseWeight: nur Leerzeichen zählt als leer', () => {
    expect(parseWeight('  ', parseDecimal)).toEqual({ ok: false, error: 'Bitte ein Gewicht eingeben.' })
  })
  it('weightToInput: Gleitkomma-Reste wie 82,449999999999 werden bereinigt, echte Nachkommastellen bleiben', () => {
    expect(weightToInput(82.45)).toBe('82,45')
    expect(weightToInput(82.45 + 1e-13)).toBe('82,45')
    expect(weightToInput(82.125)).toBe('82,125')
  })
  it('parseWeight akzeptiert die Obergrenze 500 kg', () => {
    expect(parseWeight('500', parseDecimal)).toEqual({ ok: true, kg: 500 })
  })
  it.each(['824', '500,1', '99999'])('parseWeight lehnt unplausibles „%s“ ab', (input) => {
    expect(parseWeight(input, parseDecimal)).toEqual({
      ok: false,
      error: 'Das Gewicht darf höchstens 500 kg betragen. Tippfehler?',
    })
  })
  it('parseWeight akzeptiert Komma und Punkt', () => {
    expect(parseWeight('82,4', parseDecimal)).toEqual({ ok: true, kg: 82.4 })
    expect(parseWeight('82.4', parseDecimal)).toEqual({ ok: true, kg: 82.4 })
  })
  it.each([
    ['', 'Bitte ein Gewicht eingeben.'],
    ['abc', 'Bitte eine Zahl eingeben, z. B. 82,4.'],
    ['0', 'Das Gewicht muss größer als 0 sein.'],
    ['-5', 'Das Gewicht muss größer als 0 sein.'],
  ])('lehnt „%s“ ab', (input, error) => {
    expect(parseWeight(input, parseDecimal)).toEqual({ ok: false, error })
  })
})

describe('changeToPreviousWeek', () => {
  it('Kalenderwoche Mo–So: Sonntag zählt zur Vorwoche, Montag zur neuen Woche', () => {
    // 08.11.2026 ist ein Sonntag, 09.11. ein Montag
    expect(changeToPreviousWeek([e(1, '2026-11-08', 80), e(2, '2026-11-09', 80.5)])).toBe(0.5)
    expect(changeToPreviousWeek([e(1, '2026-11-09', 80), e(2, '2026-11-15', 81)])).toBeUndefined()
  })

  it('über den Jahreswechsel und unabhängig von der Eingabereihenfolge', () => {
    expect(changeToPreviousWeek([e(2, '2027-01-05', 79), e(1, '2026-12-29', 80)])).toBe(-1)
  })

  it('rundet auf 0,1 kg ohne Gleitkomma-Reste und ohne −0', () => {
    expect(changeToPreviousWeek([e(1, '2026-11-05', 82.4), e(2, '2026-11-12', 82.1)])).toBe(-0.3)
    expect(Object.is(changeToPreviousWeek([e(1, '2026-11-05', 82), e(2, '2026-11-12', 81.96)]), 0)).toBe(true)
  })

  it('ohne Einträge undefined', () => {
    expect(changeToPreviousWeek([])).toBeUndefined()
  })
})
