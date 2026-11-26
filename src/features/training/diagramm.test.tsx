import { screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { addExercise, addSet, addWorkout } from '../../db'
import { makeExercise, makeSet, makeWorkout } from '../../db/testing'
import { renderPage, setupPageTests } from './testUtils'

const seen = vi.hoisted(() => ({
  tick: undefined as ((v: number) => string) | undefined,
  tooltip: undefined as ((v: number) => string[]) | undefined,
}))

// recharts durch Attrappen ersetzt, LineChart und LineChartInner bleiben echt
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: ReactNode }) => <>{children}</>,
  ComposedChart: ({ children }: { children: ReactNode }) => <div data-testid="chart">{children}</div>,
  CartesianGrid: () => null,
  XAxis: () => null,
  YAxis: (props: { tickFormatter: (v: number) => string }) => {
    seen.tick = props.tickFormatter
    return null
  },
  Tooltip: (props: { formatter: (v: number) => string[] }) => {
    seen.tooltip = props.formatter
    return null
  },
  Area: () => null,
  Line: () => null,
}))

setupPageTests()

const NBSP = String.fromCharCode(0xa0)

describe('Übungsdiagramm', () => {
  it('zeigt Trainingsgewichte mit zwei Nachkommastellen an Achse, Tooltip und in der Beschreibung', async () => {
    const bank = await addExercise(makeExercise({ name: 'Bankdrücken' }))
    for (const [date, weightKg] of [
      ['2026-01-05', 60],
      ['2026-01-12', 61.25],
    ] as const) {
      await addSet(makeSet(await addWorkout(makeWorkout({ date, startedAt: 1_000, endedAt: 2_000 })), bank, { weightKg }))
    }
    const { user } = await renderPage()
    await user.click(screen.getByRole('radio', { name: 'Übungen' }))
    await user.click(await screen.findByRole('button', { name: /Bankdrücken/ }))
    await screen.findByTestId('chart')

    expect(screen.getByRole('img', { name: /^Verlauf Bankdrücken/ }).getAttribute('aria-label')).toBe(
      `Verlauf Bankdrücken: 2 Werte, zuletzt 61,25${NBSP}kg am 12.01.`,
    )
    expect(seen.tick!(61.25)).toBe('61,25')
    expect(seen.tooltip!(61.25)[0]).toBe(`61,25${NBSP}kg`)
  })
})
