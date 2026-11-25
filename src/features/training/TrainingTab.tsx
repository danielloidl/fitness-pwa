import { useState } from 'react'
import { getAllExercises, getAllTemplates, getAllWorkouts, getSetsByWorkout, isValidDateString, todayDateString } from '../../db'
import type { WorkoutSet } from '../../types'
import { Badge, Button, Card, EmptyState, ListGroup, ListRow, Notice, SectionHeader, Select, Sheet, TextField } from '../../ui'
import { startWorkout } from './actions'
import { FUTURE_DATE_MESSAGE, formatDayLong, isFutureDate } from './dates'
import { LoadError } from './LoadError'
import { errorMessage } from './messages'
import { useBusy } from './useBusy'
import { useLoad } from './useLoad'

/** Tab „Training“: laufendes Training oder Start-Buttons, darunter der Verlauf (neueste zuerst). */
export function TrainingTab({
  onOpenWorkout,
  onGoToTemplates,
}: {
  onOpenWorkout: (workoutId: number) => void
  onGoToTemplates: () => void
}) {
  const { data, error: loadError, reload } = useLoad(async () => {
    const [workouts, exercises, templates] = await Promise.all([getAllWorkouts(), getAllExercises(), getAllTemplates()])
    const setLists = await Promise.all(workouts.map((w) => getSetsByWorkout(w.id)))
    const setsByWorkout = new Map<number, WorkoutSet[]>(workouts.map((w, i) => [w.id, setLists[i]!]))
    return { workouts, exercises, templates, setsByWorkout }
  })
  const [templateSheet, setTemplateSheet] = useState(false)
  const [retroSheet, setRetroSheet] = useState(false)
  const [error, setError] = useState<string>()
  const { busy, run } = useBusy()

  if (loadError) return <LoadError onRetry={reload} />
  if (!data) return null
  const { workouts, exercises, templates, setsByWorkout } = data
  const exerciseName = new Map(exercises.map((e) => [e.id, e.name]))
  const running = workouts.find((w) => w.endedAt === undefined)
  const history = workouts.filter((w) => w.endedAt !== undefined)

  function start(templateId?: number) {
    return run(async () => {
      try {
        const id = await startWorkout(templateId === undefined ? {} : { templateId })
        setError(undefined)
        setTemplateSheet(false)
        onOpenWorkout(id)
      } catch (e) {
        setTemplateSheet(false)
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

      {running ? (
        <div className="mx-4">
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="text-title-2 font-bold">Laufendes Training</h2>
              <Badge tone="accent">Läuft</Badge>
            </div>
            <p className="mt-1 text-callout text-label-2">
              {formatDayLong(running.date)} · {countText(setsByWorkout.get(running.id)?.length ?? 0)}
            </p>
            <Button fullWidth size="large" className="mt-3" onClick={() => onOpenWorkout(running.id)}>
              Fortsetzen
            </Button>
          </Card>
        </div>
      ) : (
        <div className="mx-4 space-y-2">
          <Button fullWidth size="large" disabled={busy} onClick={() => void start()}>
            Training starten
          </Button>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              className="flex-1"
              aria-label="Aus Vorlage starten"
              disabled={busy}
              onClick={() => setTemplateSheet(true)}
            >
              Aus Vorlage
            </Button>
            <Button variant="secondary" className="flex-1" onClick={() => setRetroSheet(true)}>
              Nachtragen
            </Button>
          </div>
        </div>
      )}

      <SectionHeader>Verlauf</SectionHeader>
      {history.length === 0 ? (
        <EmptyState title="Noch kein Training" text="Abgeschlossene Trainings erscheinen hier, die neuesten zuerst." />
      ) : (
        <ListGroup>
          {history.map((w) => {
            const sets = setsByWorkout.get(w.id) ?? []
            const names = [...new Set(sets.map((s) => exerciseName.get(s.exerciseId) ?? 'Gelöschte Übung'))]
            return (
              <ListRow
                key={w.id}
                title={formatDayLong(w.date)}
                subtitle={`${countText(sets.length)}${names.length ? ` · ${names.join(', ')}` : ''}`}
                onClick={() => onOpenWorkout(w.id)}
              />
            )
          })}
        </ListGroup>
      )}

      <Sheet open={templateSheet} onClose={() => setTemplateSheet(false)} title="Aus Vorlage starten">
        {templates.length === 0 ? (
          <EmptyState
            title="Noch keine Vorlagen"
            text="Lege im Bereich „Vorlagen“ eine Vorlage an, um Trainings schneller zu starten."
            actionLabel="Zu den Vorlagen"
            onAction={() => {
              setTemplateSheet(false)
              onGoToTemplates()
            }}
          />
        ) : (
          <div className="-mx-4">
            <ListGroup>
              {templates.map((t) => (
                <ListRow
                  key={t.id}
                  title={t.name}
                  subtitle={`${t.items.length} Übungen · ${t.items.reduce((n, i) => n + i.sets, 0)} Sätze`}
                  onClick={() => void start(t.id)}
                />
              ))}
            </ListGroup>
          </div>
        )}
      </Sheet>
      <RetroSheet
        open={retroSheet}
        templates={templates}
        onClose={() => setRetroSheet(false)}
        onCreate={async (date, templateId) => {
          const id = await startWorkout({ date, ...(templateId === undefined ? {} : { templateId }) })
          onOpenWorkout(id)
        }}
      />
    </div>
  )
}

function countText(n: number): string {
  return n === 0 ? 'Noch keine Sätze' : n === 1 ? '1 Satz' : `${n} Sätze`
}

function RetroSheet({
  open,
  templates,
  onClose,
  onCreate,
}: {
  open: boolean
  templates: Array<{ id: number; name: string }>
  onClose: () => void
  onCreate: (date: string, templateId?: number) => Promise<void>
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Training nachtragen">
      <RetroForm templates={templates} onClose={onClose} onCreate={onCreate} />
    </Sheet>
  )
}

function RetroForm({
  templates,
  onClose,
  onCreate,
}: {
  templates: Array<{ id: number; name: string }>
  onClose: () => void
  onCreate: (date: string, templateId?: number) => Promise<void>
}) {
  const [date, setDate] = useState(todayDateString())
  const [template, setTemplate] = useState('')
  const [dateError, setDateError] = useState<string>()
  const [error, setError] = useState<string>()
  const { busy, run } = useBusy()

  function create() {
    if (!isValidDateString(date)) {
      setDateError('Bitte ein gültiges Datum eingeben.')
      return
    }
    if (isFutureDate(date, todayDateString())) {
      setDateError(FUTURE_DATE_MESSAGE)
      return
    }
    setDateError(undefined)
    return run(async () => {
      try {
        await onCreate(date, template === '' ? undefined : Number(template))
        onClose()
      } catch (e) {
        setError(errorMessage(e))
      }
    })
  }

  return (
    <>
      <TextField label="Datum" type="date" value={date} onChange={setDate} error={dateError} />
      <Select
        label="Vorlage (optional)"
        value={template}
        onChange={setTemplate}
        options={[{ value: '', label: 'Keine Vorlage' }, ...templates.map((t) => ({ value: String(t.id), label: t.name }))]}
      />
      {error ? (
        <div className="-mx-4 mb-3">
          <Notice tone="error">{error}</Notice>
        </div>
      ) : null}
      <Button fullWidth size="large" disabled={busy} onClick={() => void create()}>
        Training anlegen
      </Button>
    </>
  )
}
