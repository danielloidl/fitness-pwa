import { useState } from 'react'
import { getAllExercises } from '../../db'
import { DumbbellIcon, EmptyState, ListGroup, ListRow, PlusIcon } from '../../ui'
import { ExerciseSheet } from './ExerciseSheet'
import { LoadError } from './LoadError'
import { useLoad } from './useLoad'

/** Tab „Übungen“: Übungsbibliothek (nach Name sortiert), Tippen öffnet die Übungsdetails. */
export function ExercisesTab({ onOpenExercise }: { onOpenExercise: (exerciseId: number) => void }) {
  const { data: exercises, error, reload } = useLoad(getAllExercises)
  const [sheet, setSheet] = useState(false)

  if (error) return <LoadError onRetry={reload} />
  if (!exercises) return null
  return (
    <div>
      {exercises.length === 0 ? (
        <EmptyState
          icon={<DumbbellIcon width={56} height={56} />}
          title="Noch keine Übungen"
          text="Lege deine Übungen mit Name und Muskelgruppe an, um Trainings zu loggen."
          actionLabel="Übung anlegen"
          onAction={() => setSheet(true)}
        />
      ) : (
        <ListGroup>
          {exercises.map((e) => (
            <ListRow key={e.id} title={e.name} subtitle={e.muscleGroup} onClick={() => onOpenExercise(e.id)} />
          ))}
          <ListRow title="Übung anlegen" leading={<PlusIcon width={20} height={20} />} chevron={false} onClick={() => setSheet(true)} />
        </ListGroup>
      )}
      <ExerciseSheet open={sheet} onClose={() => setSheet(false)} onSaved={() => reload()} />
    </div>
  )
}
