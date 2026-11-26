import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LineChart } from './LineChart'

/** recharts durch Attrappen ersetzt: geprüft wird, was an Achse und Tooltip übergeben wird. */
const seen = vi.hoisted(() => ({
  tick: undefined as ((v: number, index: number) => string) | undefined,
  tooltip: undefined as ((v: number) => string[]) | undefined,
  width: undefined as number | undefined,
}))

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: ReactNode }) => <>{children}</>,
  ComposedChart: ({ children }: { children: ReactNode }) => <div data-testid="chart">{children}</div>,
  CartesianGrid: () => null,
  XAxis: () => null,
  YAxis: (props: { tickFormatter: (v: number, index: number) => string; width: number }) => {
    seen.tick = props.tickFormatter
    seen.width = props.width
    return null
  },
  Tooltip: (props: { formatter: (v: number) => string[] }) => {
    seen.tooltip = props.formatter
    return null
  },
  Area: () => null,
  Line: () => null,
}))

const NBSP = String.fromCharCode(0xa0)
const data = [
  { x: '01.11.', y: 60 },
  { x: '08.11.', y: 61.25 },
]

beforeEach(() => {
  seen.tick = undefined
  seen.tooltip = undefined
})

async function show(maxDecimals?: number) {
  render(<LineChart data={data} unit="kg" label="Verlauf" {...(maxDecimals === undefined ? {} : { maxDecimals })} />)
  await screen.findByTestId('chart')
  return {
    label: screen.getByRole('img').getAttribute('aria-label'),
    // der zweite Wert (Index) darf das Ergebnis nicht ändern
    ticks: [seen.tick!(61.25, 0), seen.tick!(61.25, 2), seen.tick!(1000, 1)],
    tooltip: seen.tooltip!(61.25)[0],
  }
}

describe('LineChart: Nachkommastellen', () => {
  it('verbreitert die Achse nur bei mehr als einer Nachkommastelle', async () => {
    await show()
    expect(seen.width).toBe(44)
    cleanup()
    await show(2)
    expect(seen.width).toBe(56)
  })

  it('rundet ohne maxDecimals wie bisher auf eine Stelle (Körpergewicht)', async () => {
    expect(await show()).toEqual({
      label: `Verlauf: 2 Werte, zuletzt 61,3${NBSP}kg am 08.11.`,
      ticks: ['61,3', '61,3', '1.000'],
      tooltip: `61,3${NBSP}kg`,
    })
  })

  it('zeigt mit maxDecimals={2} 61,25 an Achse, Tooltip und in der Beschreibung', async () => {
    expect(await show(2)).toEqual({
      label: `Verlauf: 2 Werte, zuletzt 61,25${NBSP}kg am 08.11.`,
      ticks: ['61,25', '61,25', '1.000'],
      tooltip: `61,25${NBSP}kg`,
    })
  })
})
