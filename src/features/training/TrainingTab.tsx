import { useState } from 'react'
import {
  getAllExercises,
  getAllTemplates,
  getAllWorkouts,
  getSetsByWorkout,
  getSetsForExercise,
  isValidDateString,
  todayDateString,
} from '../../db'
import type { WorkoutSet } from '../../types'
import { Badge, Button, Card, EmptyState, ListGroup, ListRow, Notice, PlayIcon, SectionHeader, Select, Sheet, TextField } from '../../ui'
import { startWorkout } from './actions'
import { FUTURE_DATE_MESSAGE, formatDayLong, isFutureDate } from './dates'
import { HistoryCard } from './HistoryCard'
import { LoadError } from './LoadError'
import { errorMessage } from './messages'
import { daysAgoText, exerciseCountText, plannedSetsText, setCountText } from './overview'
import { recordSetIds } from './records'
import { TemplateCards } from './TemplateCards'
import { useBusy } from './useBusy'
import { useLoad } from './useLoad'

/** Tab „Training“: laufendes Training oder Start-Karte, Vorlagen als Karten, darunter der Verlauf (neueste zuerst). */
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
    // Rekorde je Übung über die gesamte Historie (gleiche Regel wie in der Detailansicht)
    const exerciseIds = [...new Set(setLists.flat().map((s) => s.exerciseId))]
    const histories = await Promise.all(exerciseIds.map((id) => getSetsForExercise(id)))
    const records = new Set(histories.flatMap((h) => [...recordSetIds(h)]))
    return { workouts, exercises, templates, setsByWorkout, records }
  })
  const [templateSheet, setTemplateSheet] = useState(false)
  const [retroSheet, setRetroSheet] = useState(false)
  const [error, setError] = useState<string>()
  const { busy, run } = useBusy()

  if (loadError) return <LoadError onRetry={reload} />
  if (!data) return null
  const { workouts, exercises, templates, setsByWorkout, records } = data
  const exerciseName = new Map(exercises.map((e) => [e.id, e.name]))
  const running = workouts.find((w) => w.endedAt === undefined)
  const history = workouts.filter((w) => w.endedAt !== undefined)
  const last = history[0]
  const lastName = templates.find((t) => t.id === last?.templateId)?.name
  const lastText = last
    ? `Letztes Training: ${lastName ? `${lastName}, ` : ''}${daysAgoText(last.date, todayDateString())}`
    : undefined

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
          <Card hero heading="Laufendes Training" action={<Badge tone="run">Läuft</Badge>}>
            <p className="text-callout text-label-2">
              {formatDayLong(running.date)} · {setCountText(setsByWorkout.get(running.id)?.length ?? 0)}
            </p>
            <Button fullWidth size="large" className="mt-3" onClick={() => onOpenWorkout(running.id)}>
              Fortsetzen
            </Button>
          </Card>
        </div>
      ) : (
        <div className="mx-4">
          <Card hero>
            <h2 className="text-title-2">Bereit fürs Training?</h2>
            {lastText ? <p className="mt-1 text-footnote text-label-2">{lastText}</p> : null}
            <Button fullWidth size="large" className="mt-4" disabled={busy} onClick={() => void start()}>
              <PlayIcon width={20} height={20} />
              Training starten
            </Button>
            <Button
              variant="soft"
              fullWidth
              className="mt-2.5"
              aria-label="Aus Vorlage starten"
              disabled={busy}
              onClick={() => setTemplateSheet(true)}
            >
              Aus Vorlage
            </Button>
            <Button variant="text" fullWidth className="mt-1" onClick={() => setRetroSheet(true)}>
              Nachtragen
            </Button>
          </Card>
        </div>
      )}

      {!running && templates.length > 0 ? (
        <TemplateCards templates={templates} disabled={busy} onStart={(id) => void start(id)} onShowAll={onGoToTemplates} />
      ) : null}

      <SectionHeader>Verlauf</SectionHeader>
      {history.length === 0 ? (
        <EmptyState title="Noch kein Training" text="Abgeschlossene Trainings erscheinen hier, die neuesten zuerst." />
      ) : (
        <div className="mx-4 space-y-3">
          {history.map((w) => {
            const sets = setsByWorkout.get(w.id) ?? []
            return (
              <HistoryCard
                key={w.id}
                date={w.date}
                exerciseNames={[...new Set(sets.map((s) => exerciseName.get(s.exerciseId) ?? 'Gelöschte Übung'))]}
                setCount={sets.length}
                hasRecord={sets.some((s) => records.has(s.id))}
                onClick={() => onOpenWorkout(w.id)}
              />
            )
          })}
        </div>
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
                  subtitle={`${exerciseCountText(t.items.length)} · ${plannedSetsText(t.items.reduce((n, i) => n + i.sets, 0))}`}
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
