import { useState } from 'react'
import type { WorkoutSet } from '../../types'
import { Button, ConfirmDialog, Notice, NumberField, parseDecimal, Sheet, TextField } from '../../ui'
import { errorMessage } from './messages'
import { validateSetInput } from './setInput'
import { lastTimeText } from './setText'
import { useBusy } from './useBusy'

export interface SetSheetState {
  exerciseName: string
  /** Vorbelegung (Gewicht/Wdh. als Eingabetext). */
  initialWeight: string
  initialReps: string
  /** Sätze der letzten Einheit (nur Anzeige). */
  lastSets: WorkoutSet[]
  /** Gesetzt = bestehenden Satz ändern/löschen. */
  existing?: WorkoutSet
}

interface Props {
  state: SetSheetState | undefined
  onClose: () => void
  onSave: (weightKg: number, reps: number) => Promise<void>
  onDelete: () => Promise<void>
}

/** Sheet zum Erfassen/Ändern eines Satzes. `onSave`/`onDelete` werfen bei Fehlern (Meldung erscheint im Sheet). */
export function SetSheet({ state, onClose, onSave, onDelete }: Props) {
  // Titel beim Schließen behalten (state ist dann schon undefined, das Sheet blendet noch aus).
  const [lastName, setLastName] = useState('')
  if (state && state.exerciseName !== lastName) setLastName(state.exerciseName)
  return (
    <Sheet open={state !== undefined} onClose={onClose} title={state?.exerciseName ?? lastName}>
      {state ? <SetForm state={state} onClose={onClose} onSave={onSave} onDelete={onDelete} /> : null}
    </Sheet>
  )
}

function SetForm({ state, onClose, onSave, onDelete }: Omit<Props, 'state'> & { state: SetSheetState }) {
  const [weight, setWeight] = useState(state.initialWeight)
  const [reps, setReps] = useState(state.initialReps)
  const [weightError, setWeightError] = useState<string>()
  const [repsError, setRepsError] = useState<string>()
  const [error, setError] = useState<string>()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const last = lastTimeText(state.lastSets)
  const { busy, run } = useBusy()

  function save() {
    const result = validateSetInput(weight, reps, parseDecimal)
    setWeightError(result.weightError)
    setRepsError(result.repsError)
    const value = result.value
    if (!value) return
    return run(async () => {
      try {
        await onSave(value.weightKg, value.reps)
        onClose()
      } catch (e) {
        setError(errorMessage(e))
      }
    })
  }

  function remove() {
    setConfirmDelete(false)
    return run(async () => {
      try {
        await onDelete()
        onClose()
      } catch (e) {
        setError(errorMessage(e))
      }
    })
  }

  return (
    <>
      {last ? <p className="mb-3 px-1 text-callout text-label-2">{last}</p> : null}
      <div className="flex gap-3">
        <NumberField className="min-w-0 flex-1" label="Gewicht" unit="kg" value={weight} onChange={setWeight} error={weightError} />
        <TextField
          className="min-w-0 flex-1"
          label="Wiederholungen"
          value={reps}
          onChange={setReps}
          error={repsError}
          inputMode="numeric"
          autoComplete="off"
        />
      </div>
      {error ? (
        <div className="-mx-4 mb-3">
          <Notice tone="error">{error}</Notice>
        </div>
      ) : null}
      <Button fullWidth size="large" disabled={busy} onClick={() => void save()}>
        Satz speichern
      </Button>
      {state.existing ? (
        <Button fullWidth variant="destructive" className="mt-2" disabled={busy} onClick={() => setConfirmDelete(true)}>
          Satz löschen
        </Button>
      ) : null}
      <ConfirmDialog
        open={confirmDelete}
        title="Satz löschen?"
        message="Der Satz wird aus dem Training entfernt."
        confirmLabel="Löschen"
        destructive
        onConfirm={() => void remove()}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  )
}
