import { useState } from 'react'
import { MUSCLE_GROUPS } from '../../types'
import type { Exercise, MuscleGroup } from '../../types'
import { addExercise, updateExercise } from '../../db'
import { Button, Notice, Select, Sheet, TextField } from '../../ui'
import { errorMessage } from './messages'
import { useBusy } from './useBusy'

const options = MUSCLE_GROUPS.map((g) => ({ value: g, label: g }))

/** Sheet zum Anlegen (ohne `exercise`) oder Ändern einer Übung. */
export function ExerciseSheet({
  open,
  exercise,
  onClose,
  onSaved,
}: {
  open: boolean
  exercise?: Exercise
  onClose: () => void
  onSaved: (saved: { id: number; name: string }) => void
}) {
  return (
    <Sheet open={open} onClose={onClose} title={exercise ? 'Übung bearbeiten' : 'Neue Übung'}>
      <ExerciseForm exercise={exercise} onClose={onClose} onSaved={onSaved} />
    </Sheet>
  )
}

function ExerciseForm({ exercise, onClose, onSaved }: { exercise?: Exercise; onClose: () => void; onSaved: (saved: { id: number; name: string }) => void }) {
  const [name, setName] = useState(exercise?.name ?? '')
  const [group, setGroup] = useState<MuscleGroup>(exercise?.muscleGroup ?? 'Brust')
  const [nameError, setNameError] = useState<string>()
  const [error, setError] = useState<string>()
  const { busy, run } = useBusy()

  function save() {
    const trimmed = name.trim()
    if (!trimmed) {
      setNameError('Bitte einen Namen eingeben.')
      return
    }
    setNameError(undefined)
    return run(async () => {
      try {
        let id: number
        if (exercise) {
          await updateExercise(exercise.id, { name: trimmed, muscleGroup: group })
          id = exercise.id
        } else id = await addExercise({ name: trimmed, muscleGroup: group, createdAt: Date.now() })
        onSaved({ id, name: trimmed })
        onClose()
      } catch (e) {
        setError(errorMessage(e))
      }
    })
  }

  return (
    <>
      <TextField label="Name" value={name} onChange={setName} error={nameError} autoComplete="off" />
      <Select label="Muskelgruppe" value={group} onChange={setGroup} options={options} />
      {error ? (
        <div className="-mx-4 mb-3">
          <Notice tone="error">{error}</Notice>
        </div>
      ) : null}
      <Button fullWidth size="large" disabled={busy} onClick={() => void save()}>
        Speichern
      </Button>
    </>
  )
}
