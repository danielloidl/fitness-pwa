import type { SetWithDate } from '../../types'
import { formatDayShort } from './dates'

export interface ChartPoint {
  x: string
  y: number
}

/**
 * Diagrammdaten für den Verlauf einer Übung: ein Punkt pro Trainingstag = höchstes Gewicht dieses Tages.
 * `history` chronologisch aufsteigend (getSetsForExercise). x = „TT.MM.“; liegen die Tage in mehr als einem Jahr, bekommen ALLE Beschriftungen „TT.MM.JJ“.
 */
export function buildChartData(history: SetWithDate[]): ChartPoint[] {
  const perDay = new Map<string, number>()
  for (const h of history) {
    const prev = perDay.get(h.date)
    if (prev === undefined || h.set.weightKg > prev) perDay.set(h.date, h.set.weightKg)
  }
  const days = [...perDay.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  const withYear = new Set(days.map(([date]) => date.slice(0, 4))).size > 1
  return days.map(([date, y]) => ({ x: formatDayShort(date, withYear), y }))
}
