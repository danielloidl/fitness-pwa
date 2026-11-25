import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { addExercise, addTemplate, getAllTemplates, getAllWorkouts, todayDateString } from '../../db'
import { makeExercise } from '../../db/testing'
import { confirmIn, openTab, renderPage, setupPageTests } from './testUtils'

setupPageTests()

describe('K7 Vorlagen', () => {
  it('legt eine Vorlage mit Übungen und Satzzahl an, speichert sie und startet daraus ein Training mit Zielsätzen', async () => {
    const bank = await addExercise(makeExercise({ name: 'Bankdrücken' }))
    const knie = await addExercise(makeExercise({ name: 'Kniebeuge', muscleGroup: 'Beine' }))
    const { user } = await renderPage()
    await openTab(user, 'Vorlagen')

    await user.click(await screen.findByRole('button', { name: 'Vorlage anlegen' }))
    await user.type(await screen.findByLabelText('Name'), 'Push A')
    await user.selectOptions(screen.getByLabelText('Übung hinzufügen'), String(bank))
    await user.selectOptions(screen.getByLabelText('Übung hinzufügen'), String(knie))
    await user.click(screen.getByRole('button', { name: 'Sätze bei Bankdrücken erhöhen' })) // 3 → 4
    await user.click(screen.getByRole('button', { name: 'Speichern' }))

    await waitFor(async () => expect(await getAllTemplates()).toHaveLength(1))
    const [template] = await getAllTemplates()
    expect(template).toMatchObject({
      name: 'Push A',
      items: [
        { exerciseId: bank, sets: 4 },
        { exerciseId: knie, sets: 3 },
      ],
    })
    expect(await screen.findByText('2 Übungen · 7 Sätze')).toBeInTheDocument()

    // Training aus Vorlage starten
    await user.click(screen.getByRole('button', { name: 'Training aus Push A starten' }))
    expect(await screen.findByText('Vorlage: Push A')).toBeInTheDocument()
    const workouts = await getAllWorkouts()
    expect(workouts).toHaveLength(1)
    expect(workouts[0]).toMatchObject({ templateId: template!.id, date: todayDateString() })
    expect(await screen.findByText('Ziel: 4 Sätze')).toBeInTheDocument()
    expect(screen.getByText('Ziel: 3 Sätze')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Kniebeuge' })).toBeInTheDocument()
  })

  it('ändert eine Vorlage und löscht sie nach Bestätigung', async () => {
    const bank = await addExercise(makeExercise({ name: 'Bankdrücken' }))
    await addTemplate({ name: 'Push A', items: [{ exerciseId: bank, sets: 3 }], createdAt: 1 })
    const { user } = await renderPage()
    await openTab(user, 'Vorlagen')

    await user.click(await screen.findByRole('button', { name: /^Push A/ }))
    const name = await screen.findByLabelText('Name')
    await user.clear(name)
    await user.type(name, 'Push B')
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    expect(await screen.findByRole('button', { name: /^Push B/ })).toBeInTheDocument()
    expect((await getAllTemplates())[0]).toMatchObject({ name: 'Push B' })

    await user.click(screen.getByRole('button', { name: /^Push B/ }))
    await user.click(await screen.findByRole('button', { name: 'Vorlage löschen' }))
    await confirmIn(user, 'Löschen')
    expect(await screen.findByRole('heading', { name: 'Noch keine Vorlagen' })).toBeInTheDocument()
    expect(await getAllTemplates()).toEqual([])
  })

  it('verlangt einen Namen und speichert sonst nichts', async () => {
    const { user } = await renderPage()
    await openTab(user, 'Vorlagen')
    await user.click(await screen.findByRole('button', { name: 'Vorlage anlegen' }))
    await user.click(await screen.findByRole('button', { name: 'Speichern' }))
    expect(await screen.findByText('Bitte einen Namen eingeben.')).toBeInTheDocument()
    expect(await getAllTemplates()).toEqual([])
  })
})
