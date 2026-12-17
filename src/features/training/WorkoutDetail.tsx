import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  deleteSet,
  deleteWorkout,
  getAllExercises,
  getLastSetsForExercise,
  getSetsByWorkout,
  getSetsForExercise,
  getTemplateById,
  getWorkoutById,
  isValidDateString,
  todayDateString,
  updateSet,
} from '../../db'
import type { Exercise, WorkoutSet } from '../../types'
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ListGroup,
  ListRow,
  Notice,
  PlusIcon,
  SectionHeader,
  Sheet,
  TextField,
  DumbbellIcon,
} from '../../ui'
import { addSetToWorkout, changeWorkoutDate, finishWorkout } from './actions'
import { FUTURE_DATE_MESSAGE, formatDayLong, isFutureDate } from './dates'
import { ExerciseSheet } from './ExerciseSheet'
import { LoadError } from './LoadError'
import { errorMessage } from './messages'
import { plannedSetsText } from './overview'
import { recordSetIds } from './records'
import { kgText, lastTimeText } from './setText'
import { SetSheet } from './SetSheet'
import { SetTable } from './SetTable'
import type { SetSheetState } from './SetSheet'
import { useBusy } from './useBusy'
import { useLoad } from './useLoad'
import { deriveBlocks, suggestSet } from './workoutBlocks'

interface SetTarget {
  exerciseId: number
  existing?: WorkoutSet
}

/** Detailansicht eines Trainings: je Übung eine Karte mit Satztabelle; Beenden im Kopf, Datum ändern/löschen unten. */
export function WorkoutDetail({
  workoutId,
  onBack,
}: {
  workoutId: number
  onBack: () => void
}) {
  const { data, error: loadError, reload } = useLoad(async () => {
    const workout = await getWorkoutById(workoutId)
    if (!workout) return null
    const [sets, exercises, template] = await Promise.all([
      getSetsByWorkout(workoutId),
      getAllExercises(),
      workout.templateId === undefined ? Promise.resolve(undefined) : getTemplateById(workout.templateId),
    ])
    const blocks = deriveBlocks(sets, template)
    const lastSets = new Map<number, WorkoutSet[]>()
    const records = new Set<number>()
    const perBlock = await Promise.all(
      blocks.map(async (b) => ({
        exerciseId: b.exerciseId,
        last: await getLastSetsForExercise(b.exerciseId, workoutId),
        history: await getSetsForExercise(b.exerciseId),
      })),
    )
    for (const p of perBlock) {
      lastSets.set(p.exerciseId, p.last)
      for (const id of recordSetIds(p.history)) records.add(id)
    }
    return { workout, sets, exercises, template, blocks, lastSets, records }
  }, workoutId)

  const [setSheet, setSetSheet] = useState<(SetSheetState & { target: SetTarget }) | undefined>()
  const [picker, setPicker] = useState(false)
  const [newExercise, setNewExercise] = useState(false)
  // zuletzt angetippte Übung: steht oben, auch wenn nur ein Satz geändert wurde
  const [touched, setTouched] = useState<number>()
  const [dateSheet, setDateSheet] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string }>()
  const { busy: finishing, run: runFinish } = useBusy()
  // bleibt gesetzt, bis die Ansicht neu geladen ist: ein zweiter Tipp darf die Endzeit nicht überschreiben
  const finished = useRef(false)
  const [ended, setEnded] = useState(false)

  if (loadError) {
    return (
      <div>
        <BackBar>
          <BackButton onBack={onBack} />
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
          <BackButton onBack={onBack} />
        </BackBar>
        <EmptyState tone="error" title="Training nicht gefunden" text="Dieses Training existiert nicht mehr." actionLabel="Zurück" onAction={onBack} />
      </div>
    )
  }

  const { workout, sets, exercises, lastSets, records } = data
  const blocks = touched === undefined ? data.blocks : [...data.blocks].sort((a, b) => Number(b.exerciseId === touched) - Number(a.exerciseId === touched))
  const exerciseById = new Map<number, Exercise>(exercises.map((e) => [e.id, e]))
  const nameOf = (id: number) => exerciseById.get(id)?.name ?? 'Gelöschte Übung'
  const running = workout.endedAt === undefined

  async function openSet(target: SetTarget, nameOverride?: string) {
    setTouched(target.exerciseId)
    let last: WorkoutSet[]
    try {
      last = await getLastSetsForExercise(target.exerciseId, workoutId)
    } catch (e) {
      console.error('Satz öffnen fehlgeschlagen:', e)
      setNotice({ tone: 'error', text: 'Der Satz konnte nicht geöffnet werden. Bitte versuche es noch einmal.' })
      return
    }
    setNotice((n) => (n?.tone === 'error' ? undefined : n))
    const own = sets.filter((s) => s.exerciseId === target.exerciseId)
    const suggestion = target.existing ?? suggestSet(own, last)
    setSetSheet({
      target,
      exerciseName: nameOverride ?? nameOf(target.exerciseId),
      initialWeight: suggestion ? String(suggestion.weightKg).replace('.', ',') : '',
      initialReps: suggestion ? String(suggestion.reps) : '',
      lastSets: last,
      existing: target.existing,
    })
  }

  async function saveSet(weightKg: number, reps: number) {
    const target = setSheet!.target
    if (target.existing) {
      await updateSet(target.existing.id, { weightKg, reps })
      setNotice(undefined)
    } else {
      const { isRecord } = await addSetToWorkout({ workoutId, exerciseId: target.exerciseId, existingSets: sets, weightKg, reps })
      setNotice(
        isRecord ? { tone: 'success', text: `Neuer Rekord bei ${nameOf(target.exerciseId)}: ${kgText(weightKg)}` } : undefined,
      )
    }
    reload()
  }

  async function removeSet() {
    await deleteSet(setSheet!.target.existing!.id)
    setNotice(undefined)
    reload()
  }

  function finish() {
    return runFinish(async () => {
      if (finished.current) return
      try {
        await finishWorkout(workout)
        finished.current = true
        setEnded(true)
        setNotice(undefined)
        reload()
      } catch (e) {
        setNotice({ tone: 'error', text: errorMessage(e) })
      }
    })
  }

  async function removeWorkout() {
    setConfirmDelete(false)
    try {
      await deleteWorkout(workoutId)
      onBack()
    } catch (e) {
      setNotice({ tone: 'error', text: errorMessage(e) })
    }
  }

  return (
    <div>
      <BackBar>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <div className="justify-self-start">
            <BackButton onBack={onBack} />
          </div>
          {running ? <Badge tone="run">Läuft</Badge> : <span />}
          {running ? (
            <Button variant="text" className="-mr-3 justify-self-end" aria-label="Training beenden" disabled={finishing || ended} onClick={() => void finish()}>
              Beenden
            </Button>
          ) : null}
        </div>
      </BackBar>
      <div className="px-4">
        <h2 className="text-title-1">{formatDayLong(workout.date)}</h2>
        {data.template ? <p className="text-callout text-label-2">Vorlage: {data.template.name}</p> : null}
      </div>

      {notice ? (
        <div className="mt-3">
          <Notice tone={notice.tone}>{notice.text}</Notice>
        </div>
      ) : null}

      <div className="mx-4 mt-3">
        <Button fullWidth size="large" onClick={() => setPicker(true)}>
          <PlusIcon width={20} height={20} />
          Übung hinzufügen
        </Button>
      </div>

      {blocks.length === 0 ? (
        <EmptyState
          icon={<DumbbellIcon width={56} height={56} />}
          title="Noch keine Übungen"
          text="Füge deine erste Übung hinzu und erfasse die Sätze."
        />
      ) : (
        <>
          {blocks.map((block) => {
            const previous = lastSets.get(block.exerciseId) ?? []
            const lastText = lastTimeText(previous)
            return (
              <section key={block.exerciseId} aria-label={nameOf(block.exerciseId)} className="mx-4 mt-3">
                <Card
                  heading={nameOf(block.exerciseId)}
                  action={
                    block.targetSets === undefined ? undefined : (
                      <span className="shrink-0 text-footnote text-label-2">Ziel: {plannedSetsText(block.targetSets)}</span>
                    )
                  }
                >
                  {block.sets.length > 0 ? (
                    <SetTable
                      sets={block.sets}
                      lastSets={previous}
                      records={records}
                      onEdit={(s) => void openSet({ exerciseId: block.exerciseId, existing: s })}
                    />
                  ) : null}
                  {lastText ? <p className="mt-2 text-footnote text-label-2">{lastText}</p> : null}
                  <Button variant="soft" fullWidth className="mt-3" onClick={() => void openSet({ exerciseId: block.exerciseId })}>
                    <PlusIcon width={18} height={18} />
                    Satz hinzufügen
                  </Button>
                </Card>
              </section>
            )
          })}
        </>
      )}

      <SectionHeader>Training</SectionHeader>
      <ListGroup>
        <ListRow title="Datum ändern" value={formatDayLong(workout.date)} onClick={() => setDateSheet(true)} />
        <ListRow title="Training löschen" destructive onClick={() => setConfirmDelete(true)} />
      </ListGroup>

      <SetSheet
        state={setSheet}
        onClose={() => setSetSheet(undefined)}
        onSave={saveSet}
        onDelete={removeSet}
      />
      <ExercisePicker
        open={picker}
        exercises={exercises}
        onClose={() => setPicker(false)}
        onPick={(id) => {
          setPicker(false)
          void openSet({ exerciseId: id })
        }}
        onCreate={() => {
          setPicker(false)
          setNewExercise(true)
        }}
      />
      <ExerciseSheet
        open={newExercise}
        onClose={() => setNewExercise(false)}
        onSaved={({ id, name }) => {
          reload()
          void openSet({ exerciseId: id }, name)
        }}
      />
      <DateSheet
        open={dateSheet}
        date={workout.date}
        onClose={() => setDateSheet(false)}
        onSave={async (date) => {
          await changeWorkoutDate(workoutId, date)
          reload()
        }}
      />
      <ConfirmDialog
        open={confirmDelete}
        title="Training löschen?"
        message="Das Training und alle seine Sätze werden gelöscht. Das kann nicht rückgängig gemacht werden."
        confirmLabel="Löschen"
        destructive
        onConfirm={() => void removeWorkout()}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  )
}

/** Zurück-Leiste: bleibt beim Scrollen direkt unter der Statusleiste bzw. der kompakten Titelleiste stehen. */
export function BackBar({ children }: { children: ReactNode }) {
  return (
    <div className="sticky top-[calc(var(--sat)+2.75rem)] z-20 bg-bg px-4 pb-1">{children}</div>
  )
}

export function BackButton({ onBack, label = 'Zurück' }: { onBack: () => void; label?: string }) {
  return (
    <button type="button" onClick={onBack} className="pressable -ml-2 mb-1 flex min-h-11 min-w-11 items-center gap-1 px-2 text-body text-accent">
      <svg width="10" height="16" viewBox="0 0 10 16" fill="none" aria-hidden="true">
        <path d="M8.5 1.5L2 8l6.5 6.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {label}
    </button>
  )
}

function ExercisePicker({
  open,
  exercises,
  onClose,
  onPick,
  onCreate,
}: {
  open: boolean
  exercises: Exercise[]
  onClose: () => void
  onPick: (exerciseId: number) => void
  onCreate: () => void
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Übung wählen">
      <div className="-mx-4">
        <ListGroup>
          <ListRow title="Neue Übung anlegen" onClick={onCreate} />
          {exercises.map((e) => (
            <ListRow key={e.id} title={e.name} subtitle={e.muscleGroup} onClick={() => onPick(e.id)} />
          ))}
        </ListGroup>
      </div>
    </Sheet>
  )
}

function DateSheet({
  open,
  date,
  onClose,
  onSave,
}: {
  open: boolean
  date: string
  onClose: () => void
  onSave: (date: string) => Promise<void>
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Datum ändern">
      <DateForm date={date} onClose={onClose} onSave={onSave} />
    </Sheet>
  )
}

function DateForm({ date, onClose, onSave }: { date: string; onClose: () => void; onSave: (date: string) => Promise<void> }) {
  const [value, setValue] = useState(date)
  const [error, setError] = useState<string>()
  const { busy, run } = useBusy()
  function save() {
    if (!isValidDateString(value)) {
      setError('Bitte ein gültiges Datum eingeben.')
      return
    }
    if (isFutureDate(value, todayDateString())) {
      setError(FUTURE_DATE_MESSAGE)
      return
    }
    return run(async () => {
      try {
        await onSave(value)
        onClose()
      } catch (e) {
        setError(errorMessage(e))
      }
    })
  }
  return (
    <>
      <TextField label="Datum" type="date" value={value} onChange={setValue} error={error} />
      <Button fullWidth size="large" disabled={busy} onClick={() => void save()}>
        Speichern
      </Button>
    </>
  )
}

