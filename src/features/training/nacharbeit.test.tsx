import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import {
  addExercise,
  addSet,
  addTemplate,
  addWorkout,
  db,
  getAllExercises,
  getAllWorkouts,
  getSetsByWorkout,
  todayDateString,
} from '../../db'
import { makeExercise, makeSet, makeWorkout } from '../../db/testing'
import { startWorkout } from './actions'
import { RunningWorkoutError } from './errors'
import { ExerciseDetail } from './ExerciseDetail'
import { ExercisesTab } from './ExercisesTab'
import { TemplatesTab } from './TemplatesTab'
import { setupPageTests, renderPage } from './testUtils'
import { TrainingTab } from './TrainingTab'
import { WorkoutDetail } from './WorkoutDetail'

vi.mock('../../ui/LineChartInner', () => ({
  default: () => <div data-testid="chart" />,
}))

setupPageTests()

const FUTURE = '2999-12-31'

const finished = (date: string) => makeWorkout({ date, startedAt: 1_000, endedAt: 2_000 })

describe('Obergrenzen im Satz-Sheet', () => {
  async function openSetSheet() {
    await addExercise(makeExercise({ name: 'Bankdrücken' }))
    const workoutId = await addWorkout(makeWorkout({ date: todayDateString() }))
    const { user } = await renderPage()
    await user.click(await screen.findByRole('button', { name: 'Übung hinzufügen' }))
    await user.click(await screen.findByRole('button', { name: /Bankdrücken/ }))
    return { user, workoutId }
  }

  it('lehnt Gewicht über 1000 kg mit Feldfehler ab und speichert nichts', async () => {
    const { user, workoutId } = await openSetSheet()
    await user.type(await screen.findByLabelText('Gewicht'), '824000')
    await user.type(screen.getByLabelText('Wiederholungen'), '8')
    await user.click(screen.getByRole('button', { name: 'Satz speichern' }))
    expect(screen.getByText('Das Gewicht darf höchstens 1000 kg betragen.')).toBeInTheDocument()
    expect(await getSetsByWorkout(workoutId)).toEqual([])
  })

  it('lehnt Wiederholungen über 1000, mit Dezimalstelle und 0 ab; ein negatives Gewicht auch', async () => {
    const { user, workoutId } = await openSetSheet()
    const weight = await screen.findByLabelText('Gewicht')
    const reps = screen.getByLabelText('Wiederholungen')
    await user.type(weight, '-5')
    await user.type(reps, '1001')
    await user.click(screen.getByRole('button', { name: 'Satz speichern' }))
    expect(screen.getByText('Bitte ein Gewicht in kg eingeben (z. B. 62,5).')).toBeInTheDocument()
    expect(screen.getByText('Es sind höchstens 1000 Wiederholungen möglich.')).toBeInTheDocument()
    await user.clear(weight)
    await user.type(weight, '60')
    for (const bad of ['8,5', '0']) {
      await user.clear(reps)
      await user.type(reps, bad)
      await user.click(screen.getByRole('button', { name: 'Satz speichern' }))
      expect(screen.getByText('Bitte die Wiederholungen als ganze Zahl eingeben (mindestens 1).')).toBeInTheDocument()
    }
    expect(await getSetsByWorkout(workoutId)).toEqual([])
  })

  it('speichert die Grenzwerte 1000 kg und 1000 Wiederholungen', async () => {
    const { user, workoutId } = await openSetSheet()
    await user.type(await screen.findByLabelText('Gewicht'), '1000')
    await user.type(screen.getByLabelText('Wiederholungen'), '1000')
    await user.click(screen.getByRole('button', { name: 'Satz speichern' }))
    await waitFor(async () => expect(await getSetsByWorkout(workoutId)).toMatchObject([{ weightKg: 1000, reps: 1000 }]))
  })
})

describe('Doppeltipp-Schutz', () => {
  it('startWorkout: zwei gleichzeitige Aufrufe legen nur ein laufendes Training an', async () => {
    const results = await Promise.allSettled([startWorkout(), startWorkout()])
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    const rejected = results.find((r) => r.status === 'rejected') as PromiseRejectedResult
    expect(rejected.reason).toBeInstanceOf(RunningWorkoutError)
    expect(await getAllWorkouts()).toHaveLength(1)
  })

  it('zwei schnelle Taps auf „Training starten“ erzeugen nur ein Training', async () => {
    await renderPage()
    const button = await screen.findByRole('button', { name: 'Training starten' })
    fireEvent.click(button)
    fireEvent.click(button)
    await screen.findByText('Läuft')
    expect(await getAllWorkouts()).toHaveLength(1)
  })

  it('zwei schnelle Taps auf „Training anlegen“ (Nachtragen) erzeugen nur ein Training', async () => {
    await renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'Nachtragen' }))
    const date = await screen.findByLabelText('Datum')
    fireEvent.change(date, { target: { value: '2026-01-05' } })
    const button = screen.getByRole('button', { name: 'Training anlegen' })
    fireEvent.click(button)
    fireEvent.click(button)
    await screen.findByRole('heading', { name: 'Mo., 05.01.2026' })
    expect(await getAllWorkouts()).toHaveLength(1)
  })

  it('zwei schnelle Taps auf „Satz speichern“ erzeugen nur einen Satz', async () => {
    await addExercise(makeExercise({ name: 'Bankdrücken' }))
    const workoutId = await addWorkout(makeWorkout({ date: todayDateString() }))
    const { user } = await renderPage()
    await user.click(await screen.findByRole('button', { name: 'Übung hinzufügen' }))
    await user.click(await screen.findByRole('button', { name: /Bankdrücken/ }))
    await user.type(await screen.findByLabelText('Gewicht'), '60')
    await user.type(screen.getByLabelText('Wiederholungen'), '8')
    const button = screen.getByRole('button', { name: 'Satz speichern' })
    fireEvent.click(button)
    fireEvent.click(button)
    await screen.findByRole('button', { name: /Satz 1/ })
    expect(await getSetsByWorkout(workoutId)).toHaveLength(1)
  })

  it('zwei schnelle Taps auf „Speichern“ bei Übung und Vorlage legen jeweils nur einen Eintrag an', async () => {
    const { user } = await renderPage()
    await user.click(screen.getByRole('radio', { name: 'Übungen' }))
    await user.click(await screen.findByRole('button', { name: 'Übung anlegen' }))
    await user.type(await screen.findByLabelText('Name'), 'Rudern')
    const save = screen.getByRole('button', { name: 'Speichern' })
    fireEvent.click(save)
    fireEvent.click(save)
    await screen.findByRole('button', { name: /Rudern/ })
    expect(await getAllExercises()).toHaveLength(1)

    await user.click(screen.getByRole('radio', { name: 'Vorlagen' }))
    await user.click(await screen.findByRole('button', { name: 'Vorlage anlegen' }))
    await user.type(await screen.findByLabelText('Name'), 'Zug')
    const saveTemplate = screen.getByRole('button', { name: 'Speichern' })
    fireEvent.click(saveTemplate)
    fireEvent.click(saveTemplate)
    await screen.findByText('Zug')
    expect(await db.templates.count()).toBe(1)
  })
})

describe('Ladefehler', () => {
  type Ids = { exerciseId: number; workoutId: number }
  it.each<[string, (ids: Ids) => React.ReactElement, string]>([
    ['Training', () => <TrainingTab onOpenWorkout={() => {}} onGoToTemplates={() => {}} />, 'Training starten'],
    ['Übungen', () => <ExercisesTab onOpenExercise={() => {}} />, 'Bankdrücken'],
    ['Vorlagen', () => <TemplatesTab onStarted={() => {}} />, 'Push'],
    ['Trainingsdetail', ({ workoutId }) => <WorkoutDetail workoutId={workoutId} onBack={() => {}} onGoToExercises={() => {}} />, 'Do., 08.01.2026'],
    ['Übungsdetail', ({ exerciseId }) => <ExerciseDetail exerciseId={exerciseId} onBack={() => {}} />, 'Bankdrücken'],
  ])('%s: zeigt eine deutsche Meldung mit „Erneut laden“, das wieder lädt', async (_name, view, expected) => {
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {})
    const exerciseId = await addExercise(makeExercise({ name: 'Bankdrücken' }))
    const workoutId = await addWorkout(finished('2026-01-08'))
    await addTemplate({ name: 'Push', items: [{ exerciseId, sets: 3 }], createdAt: 0 })
    db.close()
    try {
      render(view({ exerciseId, workoutId }))
      expect(await screen.findByText('Die Daten konnten nicht geladen werden. Bitte versuche es noch einmal.')).toBeInTheDocument()
      await db.open()
      fireEvent.click(screen.getByRole('button', { name: 'Erneut laden' }))
      await waitFor(() => expect(screen.queryByText(/konnten nicht geladen werden/)).not.toBeInTheDocument())
      expect((await screen.findAllByText(expected)).length).toBeGreaterThan(0)
    } finally {
      if (!db.isOpen()) await db.open()
      errorLog.mockRestore()
    }
  })
})

describe('Rekord pro Einheit', () => {
  async function seedBank() {
    return addExercise(makeExercise({ name: 'Bankdrücken' }))
  }
  async function openWorkout(user: Awaited<ReturnType<typeof renderPage>>['user'], title: RegExp) {
    await user.click(await screen.findByRole('button', { name: title }))
    await screen.findByRole('button', { name: 'Training löschen' })
  }

  it('Pyramide in der ersten Einheit: kein Badge; zweite Einheit schwerer: genau ein Badge am schwersten Satz', async () => {
    const ex = await seedBank()
    const w1 = await addWorkout(finished('2026-01-05'))
    for (const [i, w] of [40, 60, 80].entries()) await addSet(makeSet(w1, ex, { order: i, weightKg: w, reps: 8 }))
    const w2 = await addWorkout(finished('2026-01-12'))
    for (const [i, w] of [60, 85, 70].entries()) await addSet(makeSet(w2, ex, { order: i, weightKg: w, reps: 8 }))
    const { user } = await renderPage()

    await openWorkout(user, /12\.01\.2026/)
    expect(screen.getAllByText('Neuer Rekord')).toHaveLength(1)
    expect(within(screen.getByRole('button', { name: /Satz 2/ })).getByText('Neuer Rekord')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Zurück' }))

    await openWorkout(user, /05\.01\.2026/)
    expect(screen.queryByText('Neuer Rekord')).not.toBeInTheDocument()
  })

  it('gleich schwer wie das Maximum aller früheren Einheiten: kein Rekord', async () => {
    const ex = await seedBank()
    await addSet(makeSet(await addWorkout(finished('2026-01-05')), ex, { weightKg: 80, reps: 8 }))
    await addSet(makeSet(await addWorkout(finished('2026-01-12')), ex, { weightKg: 80, reps: 10 }))
    const { user } = await renderPage()
    await openWorkout(user, /12\.01\.2026/)
    expect(screen.queryByText('Neuer Rekord')).not.toBeInTheDocument()
  })

  it('ein nachgetragenes älteres, schwereres Training nimmt dem späteren den Rekord', async () => {
    const ex = await seedBank()
    await addSet(makeSet(await addWorkout(finished('2026-01-05')), ex, { weightKg: 60, reps: 8 }))
    await addSet(makeSet(await addWorkout(finished('2026-02-01')), ex, { weightKg: 70, reps: 8 }))
    await addSet(makeSet(await addWorkout(finished('2026-01-15')), ex, { weightKg: 90, reps: 8 })) // später eingetragen, früher datiert
    const { user } = await renderPage()
    await openWorkout(user, /01\.02\.2026/)
    expect(screen.queryByText('Neuer Rekord')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Zurück' }))
    await openWorkout(user, /15\.01\.2026/)
    expect(screen.getAllByText('Neuer Rekord')).toHaveLength(1)
  })

  it('Hinweis „Neuer Rekord“ erscheint beim schwersten Satz der Einheit, nicht bei der ersten Einheit', async () => {
    const ex = await seedBank()
    await addSet(makeSet(await addWorkout(finished('2026-01-05')), ex, { weightKg: 60, reps: 8 }))
    await addWorkout(makeWorkout({ date: todayDateString(), startedAt: 5_000 }))
    const { user } = await renderPage()
    await user.click(await screen.findByRole('button', { name: 'Übung hinzufügen' }))
    await user.click(await screen.findByRole('button', { name: /Bankdrücken/ }))
    await user.clear(await screen.findByLabelText('Gewicht'))
    await user.type(screen.getByLabelText('Gewicht'), '65')
    await user.click(screen.getByRole('button', { name: 'Satz speichern' }))
    expect(await screen.findByText(`Neuer Rekord bei Bankdrücken: 65 kg`)).toBeInTheDocument()
  })
})

describe('Zukunftsdatum', () => {
  it('Nachtragen: Datum in der Zukunft wird mit deutscher Meldung abgelehnt, heute ist erlaubt', async () => {
    const { user } = await renderPage()
    await user.click(await screen.findByRole('button', { name: 'Nachtragen' }))
    const date = await screen.findByLabelText('Datum')
    fireEvent.change(date, { target: { value: FUTURE } })
    await user.click(screen.getByRole('button', { name: 'Training anlegen' }))
    expect(screen.getByText('Das Datum darf nicht in der Zukunft liegen.')).toBeInTheDocument()
    expect(await getAllWorkouts()).toEqual([])

    fireEvent.change(date, { target: { value: todayDateString() } })
    await user.click(screen.getByRole('button', { name: 'Training anlegen' }))
    await waitFor(async () => expect(await getAllWorkouts()).toHaveLength(1))
  })

  it('startWorkout lehnt ein Zukunftsdatum auch direkt ab', async () => {
    await expect(startWorkout({ date: FUTURE })).rejects.toThrow()
    expect(await getAllWorkouts()).toEqual([])
  })

  it('Datum ändern: Zukunft wird abgelehnt und nichts geändert, heute ist erlaubt', async () => {
    const id = await addWorkout(finished('2026-01-05'))
    const { user } = await renderPage()
    await user.click(await screen.findByRole('button', { name: /05\.01\.2026/ }))
    await user.click(await screen.findByRole('button', { name: /Datum ändern/ }))
    const field = await screen.findByLabelText('Datum')
    fireEvent.change(field, { target: { value: FUTURE } })
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    expect(screen.getByText('Das Datum darf nicht in der Zukunft liegen.')).toBeInTheDocument()
    expect((await getAllWorkouts()).find((w) => w.id === id)!.date).toBe('2026-01-05')

    fireEvent.change(field, { target: { value: todayDateString() } })
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(async () => expect((await getAllWorkouts()).find((w) => w.id === id)!.date).toBe(todayDateString()))
  })
})

describe('Werte vom letzten Mal bei mehreren früheren Einheiten', () => {
  it('nimmt die neuere frühere Einheit; später datierte und die aktuelle zählen nicht', async () => {
    const ex = await addExercise(makeExercise({ name: 'Bankdrücken' }))
    const alt = await addWorkout(finished('2026-01-05'))
    await addSet(makeSet(alt, ex, { weightKg: 50, reps: 10 }))
    const neuer = await addWorkout(finished('2026-01-12'))
    await addSet(makeSet(neuer, ex, { weightKg: 60, reps: 8 }))
    const spaeter = await addWorkout(finished('2026-03-01')) // später datiert als das aktuelle Training
    await addSet(makeSet(spaeter, ex, { weightKg: 99, reps: 1 }))
    const aktuell = await addWorkout(makeWorkout({ date: '2026-02-01', startedAt: 5_000 }))
    await addSet(makeSet(aktuell, ex, { weightKg: 70, reps: 5 }))
    const { user } = await renderPage()

    // Block mit dem vorhandenen Satz: „Letztes Mal“ = 60 × 8 (nicht 50, nicht 99, nicht der aktuelle 70)
    expect(await screen.findByText(`Letztes Mal: 60 kg × 8`)).toBeInTheDocument()
    expect(screen.queryByText(/99/)).not.toBeInTheDocument()
    // nächster Satz ist mit dem vorigen Satz des aktuellen Trainings vorbelegt (70 × 5)
    await user.click(screen.getByRole('button', { name: 'Satz hinzufügen' }))
    expect(await screen.findByLabelText('Gewicht')).toHaveValue('70')
    expect(screen.getAllByText('Letztes Mal: 60 kg × 8')).toHaveLength(2) // Block-Fuß und Sheet
  })

  it('Vorbelegung des ersten Satzes kommt von der neueren früheren Einheit', async () => {
    const ex = await addExercise(makeExercise({ name: 'Bankdrücken' }))
    await addSet(makeSet(await addWorkout(finished('2026-01-05')), ex, { weightKg: 50, reps: 10 }))
    await addSet(makeSet(await addWorkout(finished('2026-01-12')), ex, { weightKg: 60, reps: 8 }))
    await addSet(makeSet(await addWorkout(finished('2026-03-01')), ex, { weightKg: 99, reps: 1 }))
    await addWorkout(makeWorkout({ date: '2026-02-01', startedAt: 5_000 }))
    const { user } = await renderPage()
    await user.click(await screen.findByRole('button', { name: 'Übung hinzufügen' }))
    await user.click(await screen.findByRole('button', { name: /Bankdrücken/ }))
    expect(await screen.findByLabelText('Gewicht')).toHaveValue('60')
    expect(screen.getByLabelText('Wiederholungen')).toHaveValue('8')
  })
})

describe('Zweites laufendes Training', () => {
  it('zeigt die deutsche Meldung in der Oberfläche und legt nichts an', async () => {
    const ex = await addExercise(makeExercise({ name: 'Bankdrücken' }))
    await addTemplate({ name: 'Push', items: [{ exerciseId: ex, sets: 3 }], createdAt: 0 })
    await addWorkout(makeWorkout({ date: todayDateString() })) // läuft schon
    const { user } = await renderPage()
    await user.click(await screen.findByRole('button', { name: 'Zurück' }))
    await user.click(screen.getByRole('radio', { name: 'Vorlagen' }))
    await user.click(await screen.findByRole('button', { name: 'Training aus Push starten' }))
    expect(await screen.findByText('Es läuft bereits ein Training. Beende es zuerst oder setze es fort.')).toBeInTheDocument()
    expect(await getAllWorkouts()).toHaveLength(1)
  })
})
