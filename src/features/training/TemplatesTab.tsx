import { useState } from 'react'
import { getAllExercises, getAllTemplates } from '../../db'
import type { WorkoutTemplate } from '../../types'
import { Button, EmptyState, ListGroup, ListRow, Notice, PlusIcon } from '../../ui'
import { startWorkout } from './actions'
import { LoadError } from './LoadError'
import { errorMessage } from './messages'
import { exerciseCountText, plannedSetsText } from './overview'
import { TemplateSheet } from './TemplateSheet'
import { useBusy } from './useBusy'
import { useLoad } from './useLoad'

/** Tab „Vorlagen“: Vorlagen anlegen/ändern/löschen und daraus ein Training starten. */
export function TemplatesTab({ onStarted }: { onStarted: (workoutId: number) => void }) {
  const { data, error: loadError, reload } = useLoad(async () => ({ templates: await getAllTemplates(), exercises: await getAllExercises() }))
  const [sheet, setSheet] = useState<{ template?: WorkoutTemplate } | undefined>()
  const [error, setError] = useState<string>()
  const { busy, run } = useBusy()

  if (loadError) return <LoadError onRetry={reload} />
  if (!data) return null
  const { templates, exercises } = data

  function start(templateId: number) {
    return run(async () => {
      try {
        const id = await startWorkout({ templateId })
        setError(undefined)
        onStarted(id)
      } catch (e) {
        setError(errorMessage(e))
      }
    })
  }

  return (
    <div>
      {error ? (
        <div className="mb-3">
          <Notice tone="error">{error}</Notice>
        </div>
      ) : null}
      {templates.length === 0 ? (
        <EmptyState
          title="Noch keine Vorlagen"
          text="Eine Vorlage enthält deine Übungen mit Satzanzahl, damit du ein Training mit einem Tipp starten kannst."
          actionLabel="Vorlage anlegen"
          onAction={() => setSheet({})}
        />
      ) : (
        <ListGroup>
          {templates.map((t) => (
            <ListRow
              key={t.id}
              title={t.name}
              subtitle={`${exerciseCountText(t.items.length)} · ${plannedSetsText(t.items.reduce((n, i) => n + i.sets, 0))}`}
              onClick={() => setSheet({ template: t })}
              trailing={
                <Button variant="soft" className="min-w-11" disabled={busy} aria-label={`Training aus ${t.name} starten`} onClick={() => void start(t.id)}>
                  Starten
                </Button>
              }
            />
          ))}
          <ListRow title="Vorlage anlegen" leading={<PlusIcon width={20} height={20} />} chevron={false} onClick={() => setSheet({})} />
        </ListGroup>
      )}
      <TemplateSheet
        open={sheet !== undefined}
        template={sheet?.template}
        exercises={exercises}
        onClose={() => setSheet(undefined)}
        onChanged={reload}
      />
    </div>
  )
}
