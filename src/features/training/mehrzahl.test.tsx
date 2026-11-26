import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { addExercise, addSet, addTemplate, addWorkout, todayDateString } from '../../db'
import { makeExercise, makeSet, makeTemplate, makeWorkout } from '../../db/testing'
import { plannedSetsText, repCountText } from './overview'
import { renderPage, setupPageTests } from './testUtils'

vi.mock('../../ui/LineChartInner', () => ({ default: () => <div data-testid="chart" /> }))

setupPageTests()

describe('Einzahl und Mehrzahl', () => {
  it('zählt Wiederholungen und Sätze', () => {
    expect([0, 1, 2].map(repCountText)).toEqual(['0 Wiederholungen', '1 Wiederholung', '2 Wiederholungen'])
    expect([0, 1, 2].map(plannedSetsText)).toEqual(['0 Sätze', '1 Satz', '2 Sätze'])
  })

  it.each([
    [1, '1 Wiederholung am Mo., 05.01.2026'],
    [2, '2 Wiederholungen am Mo., 05.01.2026'],
  ])('Bestleistung mit %i', async (reps, text) => {
    const bank = await addExercise(makeExercise({ name: 'Bankdrücken' }))
    const workout = await addWorkout(makeWorkout({ date: '2026-01-05', startedAt: 1_000, endedAt: 2_000 }))
    await addSet(makeSet(workout, bank, { reps }))
    const { user } = await renderPage()
    await user.click(screen.getByRole('radio', { name: 'Übungen' }))
    await user.click(await screen.findByRole('button', { name: /Bankdrücken/ }))
    expect(await screen.findByText(text)).toBeInTheDocument()
  })

  it('Vorlage mit einer Übung und einem Satz: Vorlagenliste, Auswahl und Ziel im Training', async () => {
    const bank = await addExercise(makeExercise({ name: 'Bankdrücken' }))
    const template = await addTemplate(makeTemplate({ name: 'Kurz', items: [{ exerciseId: bank, sets: 1 }] }))
    const { user } = await renderPage()

    await user.click(await screen.findByRole('button', { name: 'Aus Vorlage starten' }))
    expect(await screen.findByRole('button', { name: /^Kurz1 Übung · 1 Satz$/ })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('radio', { name: 'Vorlagen' }))
    expect(await screen.findByText('1 Übung · 1 Satz')).toBeInTheDocument()

    await addWorkout(makeWorkout({ date: todayDateString(), templateId: template }))
    await user.click(screen.getByRole('button', { name: 'Training aus Kurz starten' }))
    // läuft schon eines → Meldung; das laufende Training öffnet die Übersicht
    await user.click(screen.getByRole('radio', { name: 'Training' }))
    await user.click(await screen.findByRole('button', { name: 'Fortsetzen' }))
    expect(await screen.findByText('Ziel: 1 Satz')).toBeInTheDocument()
  })
})
