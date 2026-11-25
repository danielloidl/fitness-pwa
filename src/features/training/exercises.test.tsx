import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { addExercise, addSet, addTemplate, addWorkout, getAllExercises } from '../../db'
import { makeExercise, makeSet, makeTemplate, makeWorkout } from '../../db/testing'
import { confirmIn, openTab, renderPage, setupPageTests } from './testUtils'

vi.mock('../../ui/LineChartInner', () => ({ default: () => <div data-testid="chart" /> }))

setupPageTests()

describe('K5 Übungsbibliothek', () => {
  it('zeigt einen Leerzustand mit Button, legt eine Übung an (Name + Muskelgruppe), ändert und löscht sie', async () => {
    const { user } = await renderPage()
    await openTab(user, 'Übungen')
    expect(await screen.findByRole('heading', { name: 'Noch keine Übungen' })).toBeInTheDocument()

    // anlegen
    await user.click(screen.getByRole('button', { name: 'Übung anlegen' }))
    await user.type(screen.getByLabelText('Name'), 'Kniebeuge')
    await user.selectOptions(screen.getByLabelText('Muskelgruppe'), 'Beine')
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    expect(await screen.findByRole('button', { name: /Kniebeuge\s*Beine/ })).toBeInTheDocument()
    expect(await getAllExercises()).toMatchObject([{ name: 'Kniebeuge', muscleGroup: 'Beine' }])

    // ändern
    await user.click(screen.getByRole('button', { name: /Kniebeuge/ }))
    expect(await screen.findByRole('heading', { name: 'Kniebeuge' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Bearbeiten' }))
    await user.clear(screen.getByLabelText('Name'))
    await user.type(screen.getByLabelText('Name'), 'Frontkniebeuge')
    await user.selectOptions(screen.getByLabelText('Muskelgruppe'), 'Gesäß')
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    expect(await screen.findByRole('heading', { name: 'Frontkniebeuge' })).toBeInTheDocument()
    expect(await getAllExercises()).toMatchObject([{ name: 'Frontkniebeuge', muscleGroup: 'Gesäß' }])

    // löschen (unbenutzt)
    await user.click(screen.getByRole('button', { name: 'Löschen' }))
    await confirmIn(user, 'Löschen')
    expect(await screen.findByRole('heading', { name: 'Noch keine Übungen' })).toBeInTheDocument()
    expect(await getAllExercises()).toEqual([])
  })

  it('verlangt einen Namen (Feldfehler) und speichert dann nichts', async () => {
    const { user } = await renderPage()
    await openTab(user, 'Übungen')
    await user.click(await screen.findByRole('button', { name: 'Übung anlegen' }))
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    expect(screen.getByText('Bitte einen Namen eingeben.')).toBeInTheDocument()
    expect(await getAllExercises()).toEqual([])
  })

  it('verweigert das Löschen einer verwendeten Übung mit verständlicher Meldung (Sätze + Vorlage = 2)', async () => {
    const exerciseId = await addExercise(makeExercise({ name: 'Bankdrücken' }))
    const workoutId = await addWorkout(makeWorkout({ endedAt: 2_000 }))
    await addSet(makeSet(workoutId, exerciseId))
    await addTemplate(makeTemplate({ items: [{ exerciseId, sets: 3 }] }))
    const { user } = await renderPage()
    await openTab(user, 'Übungen')
    await user.click(await screen.findByRole('button', { name: /Bankdrücken/ }))
    await user.click(await screen.findByRole('button', { name: 'Löschen' }))
    await confirmIn(user, 'Löschen')
    expect(
      await screen.findByText('Diese Übung wird noch in 2 Einträgen oder Vorlagen verwendet und kann nicht gelöscht werden.'),
    ).toBeInTheDocument()
    // Übung existiert weiterhin
    expect(await getAllExercises()).toHaveLength(1)
    expect(screen.getByRole('heading', { name: 'Bankdrücken' })).toBeInTheDocument()
  })
})
