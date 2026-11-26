import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { addExercise, addSet, addWorkout, getAllWorkouts, getSetsByWorkout, todayDateString } from '../../db'
import { makeExercise, makeSet, makeWorkout } from '../../db/testing'
import { confirmIn, renderPage, setupPageTests } from './testUtils'

// recharts wird nicht geladen; der Test reicht die Diagrammdaten als Attribut durch.
vi.mock('../../ui/LineChartInner', () => ({
  default: ({ data, unit }: { data: unknown; unit: string }) => (
    <div data-testid="chart" data-unit={unit} data-points={JSON.stringify(data)} />
  ),
}))

setupPageTests()

const NBSP = String.fromCharCode(0xa0)
const kg = (text: string) => text.replace(' kg', `${NBSP}kg`)

describe('K6 Training loggen', () => {
  it('startet ein Training (heute), loggt Sätze, ändert und löscht einen Satz, beendet das Training', async () => {
    await addExercise(makeExercise({ name: 'Bankdrücken' }))
    const { user } = await renderPage()

    await user.click(await screen.findByRole('button', { name: 'Training starten' }))
    const [workout] = await getAllWorkouts()
    expect(workout).toMatchObject({ date: todayDateString() })
    expect(workout!.endedAt).toBeUndefined()
    expect(await screen.findByText('Läuft')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Noch keine Übungen' })).toBeInTheDocument()

    // Übung hinzufügen → Satz 1
    await user.click(screen.getByRole('button', { name: 'Übung hinzufügen' }))
    await user.click(await screen.findByRole('button', { name: /Bankdrücken/ }))
    await user.type(await screen.findByLabelText('Gewicht'), '62,5')
    await user.type(screen.getByLabelText('Wiederholungen'), '8')
    await user.click(screen.getByRole('button', { name: 'Satz speichern' }))
    expect(await screen.findByRole('button', { name: new RegExp(`Satz 1\\s*${kg('62,5 kg')} × 8`) })).toBeInTheDocument()
    expect(await getSetsByWorkout(workout!.id)).toMatchObject([{ weightKg: 62.5, reps: 8, order: 0 }])

    // Satz 2 (vorbelegt mit Satz 1)
    await user.click(screen.getByRole('button', { name: 'Satz hinzufügen' }))
    expect(await screen.findByLabelText('Gewicht')).toHaveValue('62,5')
    expect(screen.getByLabelText('Wiederholungen')).toHaveValue('8')
    await user.clear(screen.getByLabelText('Wiederholungen'))
    await user.type(screen.getByLabelText('Wiederholungen'), '6')
    await user.click(screen.getByRole('button', { name: 'Satz speichern' }))
    expect(await screen.findByRole('button', { name: new RegExp(`Satz 2\\s*${kg('62,5 kg')} × 6`) })).toBeInTheDocument()

    // Satz 1 nachträglich ändern
    await user.click(screen.getByRole('button', { name: /Satz 1/ }))
    await user.clear(await screen.findByLabelText('Gewicht'))
    await user.type(screen.getByLabelText('Gewicht'), '65')
    await user.click(screen.getByRole('button', { name: 'Satz speichern' }))
    expect(await screen.findByRole('button', { name: new RegExp(`Satz 1\\s*${kg('65 kg')} × 8`) })).toBeInTheDocument()
    expect((await getSetsByWorkout(workout!.id)).map((s) => s.weightKg)).toEqual([65, 62.5])

    // Satz 2 löschen
    await user.click(screen.getByRole('button', { name: /Satz 2/ }))
    await user.click(await screen.findByRole('button', { name: 'Satz löschen' }))
    await confirmIn(user, 'Löschen')
    expect(await screen.findByRole('button', { name: /Satz 1/ })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('button', { name: /Satz 2/ })).not.toBeInTheDocument())
    expect(await getSetsByWorkout(workout!.id)).toHaveLength(1)

    // Training beenden
    await user.click(screen.getByRole('button', { name: 'Training beenden' }))
    await vi.waitFor(async () => expect((await getAllWorkouts())[0]!.endedAt).toBeTypeOf('number'))
    await waitFor(() => expect(screen.queryByText('Läuft')).not.toBeInTheDocument())
    expect(screen.queryByRole('button', { name: 'Training beenden' })).not.toBeInTheDocument()
  })

  it('der Button „Aus Vorlage“ ist kurz beschriftet, heißt für Screenreader aber „Aus Vorlage starten“ und öffnet das Sheet', async () => {
    const { user } = await renderPage()
    const button = await screen.findByRole('button', { name: 'Aus Vorlage starten' })
    expect(button).toHaveTextContent(/^Aus Vorlage$/)
    expect(button).toHaveAttribute('aria-label', 'Aus Vorlage starten')
    await user.click(button)
    expect(await screen.findByRole('dialog', { name: 'Aus Vorlage starten' })).toBeInTheDocument()
  })

  it('setzt ein laufendes Training beim Öffnen der Seite fort', async () => {
    const exerciseId = await addExercise(makeExercise({ name: 'Kreuzheben', muscleGroup: 'Rücken' }))
    const workoutId = await addWorkout(makeWorkout({ date: todayDateString() })) // ohne endedAt
    await addSet(makeSet(workoutId, exerciseId, { weightKg: 100, reps: 5 }))
    await renderPage()
    expect(await screen.findByRole('button', { name: 'Training beenden' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: new RegExp(`Satz 1\\s*${kg('100 kg')} × 5`) })).toBeInTheDocument()
    expect(screen.getByText('Läuft')).toBeInTheDocument()
  })

  it('verhindert ein zweites laufendes Training mit verständlicher Meldung', async () => {
    const { startWorkout } = await import('./actions')
    await addWorkout(makeWorkout({ date: todayDateString() }))
    await expect(startWorkout()).rejects.toThrow()
    expect(await getAllWorkouts()).toHaveLength(1)
  })

  it('trägt ein Training mit anderem Datum nach (sofort abgeschlossen) und ändert das Datum nachträglich', async () => {
    const { user } = await renderPage()
    await user.click(await screen.findByRole('button', { name: 'Nachtragen' }))
    const dateField = await screen.findByLabelText('Datum')
    await user.clear(dateField)
    await user.type(dateField, '2026-01-05')
    await user.click(screen.getByRole('button', { name: 'Training anlegen' }))
    expect(await screen.findByRole('heading', { name: 'Mo., 05.01.2026' })).toBeInTheDocument()
    const [w] = await getAllWorkouts()
    expect(w).toMatchObject({ date: '2026-01-05' })
    expect(w!.endedAt).toBeTypeOf('number')
    expect(screen.queryByText('Läuft')).not.toBeInTheDocument()

    // Datum ändern
    await user.click(screen.getByRole('button', { name: /Datum ändern/ }))
    const field = await screen.findByLabelText('Datum')
    await user.clear(field)
    await user.type(field, '2026-01-06')
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    expect(await screen.findByRole('heading', { name: 'Di., 06.01.2026' })).toBeInTheDocument()
    expect((await getAllWorkouts())[0]).toMatchObject({ date: '2026-01-06' })
  })

  it('zeigt den Verlauf neueste zuerst mit Datum, Satzanzahl und Übungen; Detail ist änderbar; Training löschen entfernt Sätze', async () => {
    const bank = await addExercise(makeExercise({ name: 'Bankdrücken' }))
    const knie = await addExercise(makeExercise({ name: 'Kniebeuge', muscleGroup: 'Beine' }))
    const alt = await addWorkout(makeWorkout({ date: '2026-01-05', startedAt: 1_000, endedAt: 2_000 }))
    const neu = await addWorkout(makeWorkout({ date: '2026-01-12', startedAt: 1_000, endedAt: 2_000 }))
    await addSet(makeSet(alt, bank))
    await addSet(makeSet(neu, bank, { order: 0 }))
    await addSet(makeSet(neu, knie, { order: 1 }))
    const { user } = await renderPage()

    const rows = await screen.findAllByRole('button', { name: /\d{4}/ })
    expect(rows.map((r) => r.textContent)).toEqual([
      // Kartenaufbau: Datum, Übungen, Satzanzahl
      'Mo., 12.01.2026' + 'Bankdrücken · Kniebeuge' + '2 Sätze',
      'Mo., 05.01.2026' + 'Bankdrücken' + '1 Satz',
    ])

    await user.click(rows[1]!)
    expect(await screen.findByRole('heading', { name: 'Mo., 05.01.2026' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Training löschen' }))
    await confirmIn(user, 'Löschen')
    expect(await screen.findByRole('button', { name: /12\.01\.2026/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /05\.01\.2026/ })).not.toBeInTheDocument()
    expect(await getAllWorkouts()).toHaveLength(1)
    expect(await getSetsByWorkout(alt)).toEqual([])
  })

  it('zeigt bei ungültigen Eingaben verständliche Fehler und speichert nichts', async () => {
    await addExercise(makeExercise())
    const workoutId = await addWorkout(makeWorkout({ date: todayDateString() }))
    const { user } = await renderPage()
    await user.click(await screen.findByRole('button', { name: 'Übung hinzufügen' }))
    await user.click(await screen.findByRole('button', { name: /Bankdrücken/ }))
    await user.type(await screen.findByLabelText('Wiederholungen'), '0')
    await user.click(screen.getByRole('button', { name: 'Satz speichern' }))
    expect(screen.getByText('Bitte ein Gewicht in kg eingeben (z. B. 62,5).')).toBeInTheDocument()
    expect(screen.getByText('Bitte die Wiederholungen als ganze Zahl eingeben (mindestens 1).')).toBeInTheDocument()
    expect(await getSetsByWorkout(workoutId)).toEqual([])
  })
})

describe('K8 Werte vom letzten Mal', () => {
  it('zeigt die Sätze der letzten Einheit und belegt den ersten Satz damit vor; danach folgt der vorige Satz', async () => {
    const exerciseId = await addExercise(makeExercise({ name: 'Bankdrücken' }))
    const vorher = await addWorkout(makeWorkout({ date: '2026-01-05', startedAt: 1_000, endedAt: 2_000 }))
    await addSet(makeSet(vorher, exerciseId, { order: 0, weightKg: 60, reps: 8 }))
    await addSet(makeSet(vorher, exerciseId, { order: 1, weightKg: 62.5, reps: 6 }))
    const aktuell = await addWorkout(makeWorkout({ date: todayDateString(), startedAt: 5_000 }))
    const { user } = await renderPage()

    await user.click(await screen.findByRole('button', { name: 'Übung hinzufügen' }))
    await user.click(await screen.findByRole('button', { name: /Bankdrücken/ }))
    expect(await screen.findByText('Letztes Mal: 60 kg × 8 · 62,5 kg × 6')).toBeInTheDocument()
    expect(screen.getByLabelText('Gewicht')).toHaveValue('60')
    expect(screen.getByLabelText('Wiederholungen')).toHaveValue('8')
    // ein Tap zum Speichern (Werte sind vorbelegt)
    await user.click(screen.getByRole('button', { name: 'Satz speichern' }))
    expect(await screen.findByRole('button', { name: new RegExp(`Satz 1\\s*${kg('60 kg')} × 8`) })).toBeInTheDocument()
    expect(await getSetsByWorkout(aktuell)).toHaveLength(1)

    // Im Block steht die Zeile „Letztes Mal“ weiterhin; nächster Satz = voriger Satz im laufenden Training
    expect(screen.getByText('Letztes Mal: 60 kg × 8 · 62,5 kg × 6')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Satz hinzufügen' }))
    expect(await screen.findByLabelText('Gewicht')).toHaveValue('60')
    await user.clear(screen.getByLabelText('Gewicht'))
    await user.type(screen.getByLabelText('Gewicht'), '65')
    await user.click(screen.getByRole('button', { name: 'Satz speichern' }))
    await screen.findByRole('button', { name: /Satz 2/ })
    await user.click(screen.getByRole('button', { name: 'Satz hinzufügen' }))
    expect(await screen.findByLabelText('Gewicht')).toHaveValue('65') // vom vorigen Satz, nicht von der letzten Einheit
  })

  it('zeigt ohne frühere Einheit keine „Letztes Mal“-Zeile und lässt die Felder leer', async () => {
    await addExercise(makeExercise({ name: 'Bankdrücken' }))
    await addWorkout(makeWorkout({ date: todayDateString() }))
    const { user } = await renderPage()
    await user.click(await screen.findByRole('button', { name: 'Übung hinzufügen' }))
    await user.click(await screen.findByRole('button', { name: /Bankdrücken/ }))
    expect(await screen.findByLabelText('Gewicht')).toHaveValue('')
    expect(screen.queryByText(/Letztes Mal/)).not.toBeInTheDocument()
  })
})

describe('K9 Verlauf und Rekord', () => {
  it('zeigt beim Speichern eines schwereren Satzes „Neuer Rekord“ (Hinweis + Badge), bei gleichem Gewicht nicht', async () => {
    const exerciseId = await addExercise(makeExercise({ name: 'Bankdrücken' }))
    const vorher = await addWorkout(makeWorkout({ date: '2026-01-05', startedAt: 1_000, endedAt: 2_000 }))
    await addSet(makeSet(vorher, exerciseId, { weightKg: 60, reps: 8 }))
    await addWorkout(makeWorkout({ date: todayDateString(), startedAt: 5_000 }))
    const { user } = await renderPage()

    await user.click(await screen.findByRole('button', { name: 'Übung hinzufügen' }))
    await user.click(await screen.findByRole('button', { name: /Bankdrücken/ }))
    await user.clear(await screen.findByLabelText('Gewicht'))
    await user.type(screen.getByLabelText('Gewicht'), '65')
    await user.click(screen.getByRole('button', { name: 'Satz speichern' }))
    expect(await screen.findByText('Neuer Rekord bei Bankdrücken: 65 kg')).toBeInTheDocument()
    const row = await screen.findByRole('button', { name: /Satz 1/ })
    expect(within(row).getByText('Neuer Rekord')).toBeInTheDocument()

    // gleiches Gewicht → kein Rekord
    await user.click(screen.getByRole('button', { name: 'Satz hinzufügen' }))
    await user.click(await screen.findByRole('button', { name: 'Satz speichern' })) // vorbelegt 65 × 8
    await screen.findByRole('button', { name: /Satz 2/ })
    expect(screen.queryByText(/Neuer Rekord bei/)).not.toBeInTheDocument()
    expect(within(screen.getByRole('button', { name: /Satz 2/ })).queryByText('Neuer Rekord')).not.toBeInTheDocument()
    expect(within(screen.getByRole('button', { name: /Satz 1/ })).getByText('Neuer Rekord')).toBeInTheDocument()
  })

  it('der erste Satz einer Übung ist kein Rekord', async () => {
    await addExercise(makeExercise({ name: 'Bankdrücken' }))
    await addWorkout(makeWorkout({ date: todayDateString() }))
    const { user } = await renderPage()
    await user.click(await screen.findByRole('button', { name: 'Übung hinzufügen' }))
    await user.click(await screen.findByRole('button', { name: /Bankdrücken/ }))
    await user.type(await screen.findByLabelText('Gewicht'), '100')
    await user.type(screen.getByLabelText('Wiederholungen'), '5')
    await user.click(screen.getByRole('button', { name: 'Satz speichern' }))
    await screen.findByRole('button', { name: /Satz 1/ })
    expect(screen.queryByText('Neuer Rekord')).not.toBeInTheDocument()
    expect(screen.queryByText(/Neuer Rekord bei/)).not.toBeInTheDocument()
  })

  it('Übungsdetail: Diagrammdaten = höchstes Gewicht pro Trainingstag (TT.MM.), Einheit kg, Bestleistung', async () => {
    const exerciseId = await addExercise(makeExercise({ name: 'Bankdrücken' }))
    const w1 = await addWorkout(makeWorkout({ date: '2026-01-05', startedAt: 1_000, endedAt: 2_000 }))
    const w2 = await addWorkout(makeWorkout({ date: '2026-01-12', startedAt: 1_000, endedAt: 2_000 }))
    await addSet(makeSet(w1, exerciseId, { order: 0, weightKg: 60, reps: 8 }))
    await addSet(makeSet(w1, exerciseId, { order: 1, weightKg: 70, reps: 5 }))
    await addSet(makeSet(w2, exerciseId, { order: 0, weightKg: 65, reps: 8 }))
    const { user } = await renderPage()
    await user.click(screen.getByRole('radio', { name: 'Übungen' }))
    await user.click(await screen.findByRole('button', { name: /Bankdrücken/ }))
    const chart = await screen.findByTestId('chart')
    expect(JSON.parse(chart.dataset['points']!)).toEqual([
      { x: '05.01.', y: 70 },
      { x: '12.01.', y: 65 },
    ])
    expect(chart.dataset['unit']).toBe('kg')
    expect(screen.getByText('70 kg')).toBeInTheDocument() // Bestleistung
    expect(screen.getByText(/5 Wiederholungen am Mo\., 05\.01\.2026/)).toBeInTheDocument()
  })

  it('Übungsdetail ohne Sätze zeigt Leerzustände statt Diagramm', async () => {
    await addExercise(makeExercise({ name: 'Bankdrücken' }))
    const { user } = await renderPage()
    await user.click(screen.getByRole('radio', { name: 'Übungen' }))
    await user.click(await screen.findByRole('button', { name: /Bankdrücken/ }))
    expect(await screen.findByRole('heading', { name: 'Noch keine Sätze' })).toBeInTheDocument()
    expect(screen.queryByTestId('chart')).not.toBeInTheDocument()
    expect(screen.getByText(/mindestens zwei Tagen/)).toBeInTheDocument()
  })
})
