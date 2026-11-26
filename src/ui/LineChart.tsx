import { lazy, Suspense } from 'react'
import { formatUnit } from './format'

/**
 * Liniendiagramm (recharts, wird erst beim ersten Anzeigen nachgeladen).
 * Weniger als 2 Datenpunkte → Leerzustand statt Diagramm.
 * Nutzung: <LineChart data={[{ x: '01.11.', y: 82.5 }, …]} unit="kg" height={220} label="Körpergewicht" />
 * `x` ist die bereits formatierte Beschriftung (Datum als deutscher Text), `y` der Wert.
 */
export interface LineChartPoint {
  x: string
  y: number
}

export interface LineChartProps {
  data: LineChartPoint[]
  unit: string
  height?: number
  /** Kurzbeschreibung für Screenreader, z. B. „Verlauf Bankdrücken“. */
  label?: string
  emptyText?: string
  /** Fläche unter der Linie (accent-soft). */
  area?: boolean
  /** Höchstzahl Nachkommastellen an Achse, Tooltip und in der Beschreibung (Standard 1). */
  maxDecimals?: number
}

const LineChartInner = lazy(() => import('./LineChartInner'))

export function LineChart({
  data,
  unit,
  height = 220,
  label = 'Verlaufsdiagramm',
  emptyText = 'Für ein Diagramm braucht es mindestens zwei Einträge.',
  area = false,
  maxDecimals,
}: LineChartProps) {
  if (data.length < 2) {
    return (
      <div
        className="flex items-center justify-center rounded-card bg-card px-6 text-center text-callout text-label-2 shadow-card"
        style={{ height }}
      >
        {emptyText}
      </div>
    )
  }
  const last = data[data.length - 1]!
  return (
    <div
      role="img"
      aria-label={`${label}: ${data.length} Werte, zuletzt ${formatUnit(last.y, unit, { maxDecimals: maxDecimals ?? 1 })} am ${last.x}`}
      className="rounded-card bg-card p-2 pr-3 shadow-card"
      style={{ height }}
    >
      <Suspense fallback={null}>
        <LineChartInner data={data} unit={unit} {...(maxDecimals === undefined ? {} : { maxDecimals })} {...(area ? { area } : {})} />
      </Suspense>
    </div>
  )
}

