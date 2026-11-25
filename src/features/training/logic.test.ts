import { describe, expect, it } from 'vitest'
import type { SetWithDate, WorkoutSet, WorkoutTemplate } from '../../types'
import { formatDayLong, formatDayShort, isFutureDate } from './dates'
import { buildChartData } from './history'
import { bestSet, detectRecord, recordSetIds } from './records'
import { deriveBlocks, nextOrder, suggestSet } from './workoutBlocks'

function sw(id: number, date: string, weightKg: number, reps = 8, workoutId = 1, order = 0): SetWithDate {
  return {
    set: { id, workoutId, exerciseId: 1, order, weightKg, reps, createdAt: 0 },
    workoutId,
    date,
    workoutStartedAt: 0,
  }
}
function ws(id: number, exerciseId: number, order: number, weightKg = 50, reps = 10): WorkoutSet {
  return { id, workoutId: 1, exerciseId, order, weightKg, reps, createdAt: 0 }
}

describe('Datumsformat', () => {
  it('kurz: TT.MM.', () => {
    expect(formatDayShort('2026-11-02')).toBe('02.11.')
  })
  it('kurz mit Jahr: TT.MM.JJ', () => {
    expect(formatDayShort('2026-11-02', true)).toBe('02.11.26')
    expect(formatDayShort('2009-01-02', true)).toBe('02.01.09')
  })
  it('Zukunft: heute ist erlaubt, morgen nicht', () => {
    expect(isFutureDate('2026-11-12', '2026-11-12')).toBe(false)
    expect(isFutureDate('2026-11-11', '2026-11-12')).toBe(false)
    expect(isFutureDate('2026-11-13', '2026-11-12')).toBe(true)
    expect(isFutureDate('2027-01-01', '2026-12-31')).toBe(true)
  })
  it('lang: Wochentag, TT.MM.JJJJ (lokales Datum, unabhängig von der Zeitzone)', () => {
    expect(formatDayLong('2026-11-12')).toBe('Do., 12.11.2026')
    expect(formatDayLong('2026-01-01')).toBe('Do., 01.01.2026')
    expect(formatDayLong('2026-11-15')).toBe('So., 15.11.2026')
  })
})

describe('detectRecord', () => {
  it('erster Satz überhaupt ist kein Rekord', () => {
    expect(detectRecord([], 100)).toBe(false)
  })
  it('höher als alle früheren = Rekord', () => {
    expect(detectRecord([60, 80, 70], 82.5)).toBe(true)
  })
  it('gleiches Gewicht ist kein Rekord, niedrigeres auch nicht', () => {
    expect(detectRecord([60, 80], 80)).toBe(false)
    expect(detectRecord([60, 80], 70)).toBe(false)
  })
  it('Gewicht 0 nach einem Satz mit 0 ist kein Rekord', () => {
    expect(detectRecord([0], 0)).toBe(false)
  })
})

describe('recordSetIds (pro Einheit nur der schwerste Satz, gegen alle früheren Einheiten)', () => {
  // Einheit = workoutId; sw(id, date, kg, reps, workoutId)
  it('erste Einheit einer Übung hat keinen Rekord, auch nicht bei einer Pyramide 40/60/80', () => {
    const history = [sw(1, '2026-01-01', 40, 8, 1, 0), sw(2, '2026-01-01', 60, 8, 1, 1), sw(3, '2026-01-01', 80, 8, 1, 2)]
    expect(recordSetIds(history).size).toBe(0)
  })
  it('zweite Einheit schwerer als alles Frühere: genau ein Rekord, am schwersten Satz', () => {
    const history = [
      sw(1, '2026-01-01', 40, 8, 1, 0),
      sw(2, '2026-01-01', 80, 8, 1, 1),
      sw(3, '2026-01-08', 60, 8, 2, 0),
      sw(4, '2026-01-08', 85, 5, 2, 1),
      sw(5, '2026-01-08', 70, 8, 2, 2),
    ]
    expect([...recordSetIds(history)]).toEqual([4])
  })
  it('gleich schwer wie das bisherige Maximum ist kein Rekord, leichter auch nicht', () => {
    const history = [sw(1, '2026-01-01', 80, 8, 1), sw(2, '2026-01-08', 80, 8, 2), sw(3, '2026-01-15', 70, 8, 3)]
    expect(recordSetIds(history).size).toBe(0)
  })
  it('bei mehreren gleich schweren Sätzen einer Einheit nur der erste', () => {
    const history = [sw(1, '2026-01-01', 60, 8, 1), sw(2, '2026-01-08', 70, 8, 2, 0), sw(3, '2026-01-08', 70, 6, 2, 1)]
    expect([...recordSetIds(history)]).toEqual([2])
  })
  it('ein Rekord an einem späteren Tag zählt gegen alle früheren Einheiten', () => {
    const history = [sw(1, '2026-01-01', 100, 8, 1), sw(2, '2026-02-01', 90, 8, 2), sw(3, '2026-03-01', 110, 8, 3)]
    expect([...recordSetIds(history)]).toEqual([3])
  })
  it('wird der Rekordsatz gelöscht, ergibt sich das Ergebnis neu', () => {
    const history = [sw(1, '2026-01-01', 60, 8, 1), sw(2, '2026-01-08', 70, 8, 2), sw(3, '2026-01-15', 65, 8, 3)]
    expect([...recordSetIds(history)]).toEqual([2])
    const ohneRekord = history.filter((h) => h.set.id !== 2)
    expect([...recordSetIds(ohneRekord)]).toEqual([3])
  })
  it('ein nachgetragenes ÄLTERES Training zählt als früher und nimmt einem späteren den Rekord', () => {
    // Reihenfolge wie getSetsForExercise: nach Datum, nicht nach Eintragszeit
    const ohne = [sw(1, '2026-01-01', 60, 8, 1), sw(2, '2026-02-01', 70, 8, 2)]
    expect([...recordSetIds(ohne)]).toEqual([2])
    const mitNachtrag = [sw(1, '2026-01-01', 60, 8, 1), sw(3, '2026-01-15', 90, 8, 3), sw(2, '2026-02-01', 70, 8, 2)]
    expect([...recordSetIds(mitNachtrag)]).toEqual([3])
  })
  it('ein nachgetragenes SPÄTER datiertes Training ändert den Rekord früherer Einheiten nicht', () => {
    const history = [sw(1, '2026-01-01', 60, 8, 1), sw(2, '2026-02-01', 70, 8, 2), sw(3, '2026-03-01', 50, 8, 3)]
    expect([...recordSetIds(history)]).toEqual([2])
  })
  it('leere Historie → keine Rekorde', () => {
    expect(recordSetIds([]).size).toBe(0)
  })
})

describe('bestSet', () => {
  it('liefert höchstes Gewicht mit Datum, sonst undefined', () => {
    expect(bestSet([])).toBeUndefined()
    const history = [sw(1, '2026-01-01', 80, 5), sw(2, '2026-02-01', 70, 9), sw(3, '2026-03-01', 70)]
    expect(bestSet(history)).toEqual({ weightKg: 80, reps: 5, date: '2026-01-01' })
  })
  it('bei Gleichstand im Gewicht gewinnen die höheren Wiederholungen; bei vollem Gleichstand der frühere Tag', () => {
    const history = [sw(1, '2026-01-01', 80, 5), sw(2, '2026-02-01', 80, 6), sw(3, '2026-03-01', 80, 6)]
    expect(bestSet(history)).toEqual({ weightKg: 80, reps: 6, date: '2026-02-01' })
  })
})

describe('buildChartData', () => {
  it('ein Punkt pro Tag mit dem höchsten Gewicht, chronologisch, x = TT.MM.', () => {
    const history = [sw(1, '2026-01-01', 60), sw(2, '2026-01-01', 70), sw(3, '2026-01-08', 65), sw(4, '2026-01-08', 55)]
    expect(buildChartData(history)).toEqual([
      { x: '01.01.', y: 70 },
      { x: '08.01.', y: 65 },
    ])
  })
  it('leer → leer', () => {
    expect(buildChartData([])).toEqual([])
  })
  it('über mehr als ein Jahr bekommen ALLE Beschriftungen das Jahr (TT.MM.JJ)', () => {
    const history = [sw(1, '2025-12-30', 60, 8, 1), sw(2, '2026-01-05', 65, 8, 2)]
    expect(buildChartData(history)).toEqual([
      { x: '30.12.25', y: 60 },
      { x: '05.01.26', y: 65 },
    ])
  })
})

describe('deriveBlocks', () => {
  const template: WorkoutTemplate = {
    id: 1,
    name: 'Push',
    createdAt: 0,
    items: [
      { exerciseId: 1, sets: 3 },
      { exerciseId: 2, sets: 2 },
    ],
  }
  it('zeigt Vorlagenübungen auch ohne Sätze, mit Zielsätzen', () => {
    expect(deriveBlocks([], template)).toEqual([
      { exerciseId: 1, targetSets: 3, sets: [] },
      { exerciseId: 2, targetSets: 2, sets: [] },
    ])
  })
  it('ordnet Sätze zu und hängt frei hinzugefügte Übungen in Reihenfolge ihres ersten Satzes an', () => {
    const sets = [ws(1, 9, 0), ws(2, 1, 1), ws(3, 9, 2), ws(4, 7, 3)]
    const blocks = deriveBlocks(sets, template)
    expect(blocks.map((b) => [b.exerciseId, b.targetSets, b.sets.map((s) => s.id)])).toEqual([
      [1, 3, [2]],
      [2, 2, []],
      [9, undefined, [1, 3]],
      [7, undefined, [4]],
    ])
  })
  it('ohne Vorlage nur Übungen mit Sätzen; gleiche Übung mehrfach in der Vorlage addiert die Ziele', () => {
    expect(deriveBlocks([ws(1, 5, 0)]).map((b) => b.exerciseId)).toEqual([5])
    const doppelt: WorkoutTemplate = { ...template, items: [{ exerciseId: 1, sets: 2 }, { exerciseId: 1, sets: 1 }] }
    expect(deriveBlocks([], doppelt)).toEqual([{ exerciseId: 1, targetSets: 3, sets: [] }])
  })
})

describe('suggestSet / nextOrder', () => {
  it('bevorzugt den vorigen Satz im laufenden Training, sonst den ersten der letzten Einheit', () => {
    const current = [ws(1, 1, 0, 60, 8), ws(2, 1, 1, 62.5, 6)]
    const last = [ws(3, 1, 0, 55, 10)]
    expect(suggestSet(current, last)).toEqual({ weightKg: 62.5, reps: 6 })
    expect(suggestSet([], last)).toEqual({ weightKg: 55, reps: 10 })
    expect(suggestSet([], [])).toBeUndefined()
  })
  it('nextOrder: 0 ohne Sätze, sonst höchster order + 1', () => {
    expect(nextOrder([])).toBe(0)
    expect(nextOrder([ws(1, 1, 0), ws(2, 1, 4)])).toBe(5)
  })
})
