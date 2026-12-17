import { useState } from 'react'
import { deleteExercise, getExerciseById, getSetsForExercise } from '../../db'
import { Card, ConfirmDialog, EmptyState, LineChart, ListGroup, ListRow, Notice, SectionHeader } from '../../ui'
import { formatDayLong } from './dates'
import { ExerciseSheet } from './ExerciseSheet'
import { buildChartData } from './history'
import { LoadError } from './LoadError'
import { errorMessage } from './messages'
import { repCountText } from './overview'
import { bestSet } from './records'
import { kgText, setLine } from './setText'
import { useLoad } from './useLoad'
import { BackBar, BackButton } from './WorkoutDetail'

/** Übungsdetail: Verlaufsdiagramm (höchstes Gewicht pro Tag), Bestleistung, Bearbeiten/Löschen. */
export function ExerciseDetail({ exerciseId, onBack }: { exerciseId: number; onBack: () => void }) {
  const { data, error: loadError, reload } = useLoad(async () => {
    const exercise = await getExerciseById(exerciseId)
    if (!exercise) return null
    const history = await getSetsForExercise(exerciseId)
    return { exercise, history }
  }, exerciseId)
  const [edit, setEdit] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState<string>()

  if (loadError) {
    return (
      <div>
        <BackBar>
          <BackButton onBack={onBack} label="Übungen" />
        </BackBar>
        <LoadError onRetry={reload} />
      </div>
    )
  }
  if (data === undefined) return null
  if (data === null) {
    return (
      <div>
        <BackBar>
          <BackButton onBack={onBack} label="Übungen" />
        </BackBar>
        <EmptyState tone="error" title="Übung nicht gefunden" text="Diese Übung existiert nicht mehr." actionLabel="Zurück" onAction={onBack} />
      </div>
    )
  }

  const { exercise, history } = data
  const best = bestSet(history)
  const last = history[history.length - 1]
  const chart = buildChartData(history)

  async function remove() {
    setConfirmDelete(false)
    try {
      await deleteExercise(exerciseId)
      onBack()
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  return (
    <div>
      <BackBar>
        <BackButton onBack={onBack} label="Übungen" />
      </BackBar>
      <div className="px-4">
        <h2 className="text-title-1">{exercise.name}</h2>
        <p className="text-callout text-label-2">{exercise.muscleGroup}</p>
      </div>

      {error ? (
        <div className="mt-3">
          <Notice tone="error">{error}</Notice>
        </div>
      ) : null}

      <SectionHeader>Verlauf</SectionHeader>
      <div className="mx-4">
        <LineChart
          data={chart}
          unit="kg"
          maxDecimals={2}
          label={`Verlauf ${exercise.name}`}
          emptyText="Sobald du diese Übung an mindestens zwei Tagen trainiert hast, siehst du hier den Verlauf."
        />
      </div>

      <SectionHeader>Bestleistung</SectionHeader>
      {best ? (
        <div className="mx-4">
          <Card>
            <div className="flex items-center justify-between">
              <span className="font-rounded text-title-1">{kgText(best.weightKg)}</span>
            </div>
            <p className="mt-1 text-callout text-label-2">
              {repCountText(best.reps)} am {formatDayLong(best.date)}
            </p>
            {last ? (
              <p className="mt-1 text-callout text-label-2">
                Zuletzt: {setLine(last.set)} ({formatDayLong(last.date)})
              </p>
            ) : null}
          </Card>
        </div>
      ) : (
        <EmptyState title="Noch keine Sätze" text="Sobald du diese Übung in einem Training loggst, erscheinen hier deine Bestleistung und der Verlauf." />
      )}

      <SectionHeader>Übung</SectionHeader>
      <ListGroup>
        <ListRow title="Bearbeiten" onClick={() => setEdit(true)} />
        <ListRow title="Löschen" destructive onClick={() => setConfirmDelete(true)} />
      </ListGroup>

      <ExerciseSheet open={edit} exercise={exercise} onClose={() => setEdit(false)} onSaved={() => reload()} />
      <ConfirmDialog
        open={confirmDelete}
        title="Übung löschen?"
        message="Die Übung wird aus deiner Bibliothek entfernt."
        confirmLabel="Löschen"
        destructive
        onConfirm={() => void remove()}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  )
}
