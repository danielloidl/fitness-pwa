
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { addExercise, addSet, addTemplate, addWorkout, db, getAllTemplates, getAllWorkouts, todayDateString } from '../../db'
import { makeExercise, makeSet, makeTemplate, makeWorkout } from '../../db/testing'
import { confirmIn, openTab, renderPage, setupPageTests } from './testUtils'

// Der Test reicht die Diagrammdaten als Attribut durch.
vi.mock('../../ui/LineChartInner', () => ({
  default: ({ data }: { data: unknown }) => <div data-testid="chart" data-points={JSON.stringify(data)} />,
}))

setupPageTests()

const finished = (date: string) => makeWorkout({ date, startedAt: 1_000, endedAt: 2_000 })

describe('Training beenden', () => {
  it('zwei schnelle Taps beenden das Training nur einmal (ein einziges Update in der Datenbank)', async () => {
    const ex = await addExercise(makeExercise({ name: 'Bankdrücken' }))
    const w = await addWorkout(makeWorkout({ date: todayDateString() }))
    await addSet(makeSet(w, ex))
    await renderPage()
    const button = await screen.findByRole('button', { name: 'Training beenden' })

    let updates = 0
    const count = () => {
      updates += 1
    }
    db.workouts.hook('updating', count)
    try {
      fireEvent.click(button)
      fireEvent.click(button)
      await waitFor(async () => expect((await getAllWorkouts())[0]!.endedAt).toBeTypeOf('number'))
      await waitFor(() => expect(screen.queryByRole('button', { name: 'Training beenden' })).not.toBeInTheDocument())
    } finally {
      db.workouts.hook('updating').unsubscribe(count)
    }
    expect(updates).toBe(1)
  })
})

describe('Vorlagen: Satzzahl', () => {
  async function openTemplate(sets: number) {
    const ex = await addExercise(makeExercise({ name: 'Bankdrücken' }))
    await addTemplate(makeTemplate({ name: 'Push A', items: [{ exerciseId: ex, sets }] }))
    const { user } = await renderPage()
    await openTab(user, 'Vorlagen')
    await user.click(await screen.findByRole('button', { name: /^Push A/ }))
    return user
  }

  it('Obergrenze 20: bei 20 Sätzen zeigt „+“ eine deutsche Meldung, die Zahl bleibt, gespeichert werden 20', async () => {
    const user = await openTemplate(19)
    const plus = await screen.findByRole('button', { name: 'Sätze bei Bankdrücken erhöhen' })
    await user.click(plus)
    expect(screen.getByText('20 Sätze')).toBeInTheDocument()
    expect(screen.queryByText(/Mehr als 20 Sätze/)).not.toBeInTheDocument()
    await user.click(plus)
    expect(screen.getByText('Mehr als 20 Sätze pro Übung sind nicht möglich.')).toBeInTheDocument()
    expect(screen.getByText('20 Sätze')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(async () => expect((await getAllTemplates())[0]!.items[0]!.sets).toBe(20))
  })

  it('Untergrenze 1: „−“ ist bei 1 Satz gesperrt, die Zahl bleibt 1; bei 2 Sätzen geht es auf 1', async () => {
    const user = await openTemplate(2)
    const minus = await screen.findByRole('button', { name: 'Sätze bei Bankdrücken verringern' })
    expect(minus).toBeEnabled()
    await user.click(minus)
    expect(screen.getByText('1 Satz')).toBeInTheDocument()
    expect(minus).toBeDisabled()
    await user.click(minus)
    expect(screen.getByText('1 Satz')).toBeInTheDocument()
  })

  it('eine Vorlage mit gelöschter Übung zeigt „Gelöschte Übung“ und lässt sich starten', async () => {
    await db.templates.add({ name: 'Alt', items: [{ exerciseId: 9999, sets: 3 }], createdAt: 1 } as never)
    const { user } = await renderPage()
    await openTab(user, 'Vorlagen')
    await user.click(await screen.findByRole('button', { name: /^Alt/ }))
    expect(await screen.findByText('Gelöschte Übung')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Schließen' }))
    await user.click(await screen.findByRole('button', { name: 'Training aus Alt starten' }))
    expect(await screen.findByRole('region', { name: 'Gelöschte Übung' })).toBeInTheDocument()
    expect(screen.getByText('Ziel: 3 Sätze')).toBeInTheDocument()
  })
})

describe('Übungsdetail', () => {
  it('Sätze an nur einem Tag: Bestleistung und Leerhinweis statt Diagramm', async () => {
    const ex = await addExercise(makeExercise({ name: 'Bankdrücken' }))
    const w = await addWorkout(finished('2026-01-05'))
    await addSet(makeSet(w, ex, { order: 0, weightKg: 60, reps: 8 }))
    await addSet(makeSet(w, ex, { order: 1, weightKg: 70, reps: 5 }))
    const { user } = await renderPage()
    await openTab(user, 'Übungen')
    await user.click(await screen.findByRole('button', { name: /Bankdrücken/ }))
    expect(await screen.findByText(/Sobald du diese Übung an mindestens zwei Tagen trainiert hast/)).toBeInTheDocument()
    expect(screen.queryByTestId('chart')).not.toBeInTheDocument()
    expect(screen.getByText('70 kg')).toBeInTheDocument()
    expect(screen.getByText(/5 Wiederholungen am Mo\., 05\.01\.2026/)).toBeInTheDocument()
  })
})

describe('Rekord nach Ändern und Löschen eines Satzes', () => {
  it('Ändern auf ein leichteres Gewicht nimmt das Badge, Löschen des schwersten Satzes verschiebt es auf den nächsten', async () => {
    const ex = await addExercise(makeExercise({ name: 'Bankdrücken' }))
    await addSet(makeSet(await addWorkout(finished('2026-01-05')), ex, { weightKg: 60, reps: 8 }))
    const running = await addWorkout(makeWorkout({ date: todayDateString() }))
    await addSet(makeSet(running, ex, { order: 0, weightKg: 65, reps: 8 }))
    await addSet(makeSet(running, ex, { order: 1, weightKg: 75, reps: 8 }))
    const { user } = await renderPage()

    const row = async (n: number) => screen.findByRole('button', { name: new RegExp(`Satz ${n}`) })
    expect(within(await row(2)).getByText('Neuer Rekord')).toBeInTheDocument()
    expect(within(await row(1)).queryByText('Neuer Rekord')).not.toBeInTheDocument()

    // Satz 2 auf 55 kg ändern → Satz 1 (65 kg) ist jetzt der schwerste und Rekord
    await user.click(await row(2))
    const weight = await screen.findByLabelText('Gewicht')
    await user.clear(weight)
    await user.type(weight, '55')
    await user.click(screen.getByRole('button', { name: 'Satz speichern' }))
    await waitFor(async () => expect(within(await row(1)).getByText('Neuer Rekord')).toBeInTheDocument())
    expect(within(await row(2)).queryByText('Neuer Rekord')).not.toBeInTheDocument()

    // Satz 1 löschen → der verbleibende Satz (55 kg) ist leichter als 60 kg → kein Rekord mehr
    await user.click(await row(1))
    await user.click(await screen.findByRole('button', { name: 'Satz löschen' }))
    await confirmIn(user, 'Löschen')
    await waitFor(() => expect(screen.queryByText('Neuer Rekord')).not.toBeInTheDocument())
    expect(screen.getAllByRole('button', { name: /^Satz 1/ })).toHaveLength(1)
  })
})

describe('Satz öffnen bei Datenbankfehler', () => {
  afterEach(async () => {
    if (!db.isOpen()) await db.open()
  })

  const MESSAGE = 'Der Satz konnte nicht geöffnet werden. Bitte versuche es noch einmal.'

  async function openRunning() {
    const ex = await addExercise(makeExercise({ name: 'Bankdrücken' }))
    const w = await addWorkout(makeWorkout({ date: todayDateString() }))
    await addSet(makeSet(w, ex, { weightKg: 60, reps: 8 }))
    const { user } = await renderPage()
    await screen.findByRole('button', { name: /Satz 1/ })
    return user
  }

  it.each([
    ['Satz hinzufügen', 'Satz hinzufügen'],
    ['Satz antippen', /Satz 1/],
  ])('%s: zeigt eine deutsche Fehlermeldung, öffnet kein Sheet und bleibt bedienbar', async (_name, label) => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const user = await openRunning()
    db.close()
    await user.click(screen.getByRole('button', { name: label }))
    expect(await screen.findByText(MESSAGE)).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Satz hinzufügen' })).toBeEnabled()
    spy.mockRestore()
  })

  it('Übungsauswahl: nach dem Wählen einer Übung erscheint die Meldung statt des Sheets; später klappt es wieder', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const user = await openRunning()
    await user.click(screen.getByRole('button', { name: 'Übung hinzufügen' }))
    const pick = await screen.findByRole('button', { name: /Bankdrücken/ })
    db.close()
    await user.click(pick)
    expect(await screen.findByText(MESSAGE)).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Bankdrücken' })).not.toBeInTheDocument()

    await db.open()
    await user.click(screen.getByRole('button', { name: 'Satz hinzufügen' }))
    expect(await screen.findByRole('dialog', { name: 'Bankdrücken' })).toBeInTheDocument()
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument()
    spy.mockRestore()
  })
})
