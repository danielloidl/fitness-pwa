import { useEffect, useState } from 'react'
import { getAllWorkouts } from '../../db'
import { Page, SegmentedControl } from '../../ui'
import { ExerciseDetail } from './ExerciseDetail'
import { ExercisesTab } from './ExercisesTab'
import { TemplatesTab } from './TemplatesTab'
import { TrainingTab } from './TrainingTab'
import { WorkoutDetail } from './WorkoutDetail'

type Tab = 'training' | 'uebungen' | 'vorlagen'
type View = { kind: 'tabs' } | { kind: 'workout'; id: number } | { kind: 'exercise'; id: number }

const tabs: Array<{ value: Tab; label: string }> = [
  { value: 'training', label: 'Training' },
  { value: 'uebungen', label: 'Übungen' },
  { value: 'vorlagen', label: 'Vorlagen' },
]

/**
 * Seite „Training“: Training loggen, Übungsbibliothek, Vorlagen. Unteransichten (Trainingsdetail, Übungsdetail)
 * sind Zustand der Seite, keine eigenen Routen. Ein laufendes Training wird beim Öffnen der Seite fortgesetzt.
 */
export default function TrainingPage() {
  const [tab, setTab] = useState<Tab>('training')
  const [view, setView] = useState<View>({ kind: 'tabs' })

  useEffect(() => {
    let cancelled = false
    getAllWorkouts().then(
      (workouts) => {
        const running = workouts.find((w) => w.endedAt === undefined)
        if (running && !cancelled) setView((v) => (v.kind === 'tabs' ? { kind: 'workout', id: running.id } : v))
      },
      (error) => console.error('Laden fehlgeschlagen:', error),
    )
    return () => {
      cancelled = true
    }
  }, [])

  const backToTabs = () => setView({ kind: 'tabs' })
  const goTo = (next: Tab) => {
    setTab(next)
    setView({ kind: 'tabs' })
  }

  return (
    <Page title="Training">
      {view.kind === 'workout' ? (
        <WorkoutDetail workoutId={view.id} onBack={backToTabs} onGoToExercises={() => goTo('uebungen')} />
      ) : view.kind === 'exercise' ? (
        <ExerciseDetail exerciseId={view.id} onBack={backToTabs} />
      ) : (
        <>
          <div className="mx-4 mb-4">
            <SegmentedControl label="Bereich" value={tab} onChange={setTab} options={tabs} />
          </div>
          {tab === 'training' ? (
            <TrainingTab onOpenWorkout={(id) => setView({ kind: 'workout', id })} onGoToTemplates={() => goTo('vorlagen')} />
          ) : tab === 'uebungen' ? (
            <ExercisesTab onOpenExercise={(id) => setView({ kind: 'exercise', id })} />
          ) : (
            <TemplatesTab onStarted={(id) => setView({ kind: 'workout', id })} />
          )}
        </>
      )}
    </Page>
  )
}
