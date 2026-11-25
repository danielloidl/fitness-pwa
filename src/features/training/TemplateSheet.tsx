import { useState } from 'react'
import { addTemplate, deleteTemplate, updateTemplate } from '../../db'
import type { Exercise, TemplateItem, WorkoutTemplate } from '../../types'
import { Button, ConfirmDialog, IconButton, ListGroup, ListRow, Notice, SectionHeader, Select, Sheet, TextField } from '../../ui'
import { errorMessage } from './messages'
import { useBusy } from './useBusy'

/** Obergrenze der Sätze pro Übung in einer Vorlage. */
const MAX_TEMPLATE_SETS = 20

/** Sheet zum Anlegen (ohne `template`) oder Ändern/Löschen einer Vorlage. */
export function TemplateSheet({
  open,
  template,
  exercises,
  onClose,
  onChanged,
}: {
  open: boolean
  template?: WorkoutTemplate
  exercises: Exercise[]
  onClose: () => void
  onChanged: () => void
}) {
  return (
    <Sheet open={open} onClose={onClose} title={template ? 'Vorlage bearbeiten' : 'Neue Vorlage'}>
      <TemplateForm template={template} exercises={exercises} onClose={onClose} onChanged={onChanged} />
    </Sheet>
  )
}

function TemplateForm({
  template,
  exercises,
  onClose,
  onChanged,
}: {
  template?: WorkoutTemplate
  exercises: Exercise[]
  onClose: () => void
  onChanged: () => void
}) {
  const [name, setName] = useState(template?.name ?? '')
  const [items, setItems] = useState<TemplateItem[]>(template?.items ?? [])
  const [nameError, setNameError] = useState<string>()
  const [error, setError] = useState<string>()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const { busy, run } = useBusy()
  const nameOf = (id: number) => exercises.find((e) => e.id === id)?.name ?? 'Gelöschte Übung'
  const available = exercises.filter((e) => !items.some((i) => i.exerciseId === e.id))

  function changeSets(index: number, delta: number) {
    const current = items[index]
    if (current && current.sets + delta > MAX_TEMPLATE_SETS) {
      setError(`Mehr als ${MAX_TEMPLATE_SETS} Sätze pro Übung sind nicht möglich.`)
      return
    }
    setError(undefined)
    setItems((list) => list.map((it, i) => (i === index ? { ...it, sets: Math.max(1, it.sets + delta) } : it)))
  }

  function save() {
    const trimmed = name.trim()
    if (!trimmed) {
      setNameError('Bitte einen Namen eingeben.')
      return
    }
    setNameError(undefined)
    return run(async () => {
      try {
        if (template) await updateTemplate(template.id, { name: trimmed, items })
        else await addTemplate({ name: trimmed, items, createdAt: Date.now() })
        onChanged()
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
        await deleteTemplate(template!.id)
        onChanged()
        onClose()
      } catch (e) {
        setError(errorMessage(e))
      }
    })
  }

  return (
    <>
      <TextField label="Name" value={name} onChange={setName} error={nameError} autoComplete="off" />

      <SectionHeader>Übungen</SectionHeader>
      {items.length === 0 ? (
        <p className="mb-3 px-1 text-callout text-label-2">Noch keine Übungen. Wähle unten eine Übung aus.</p>
      ) : (
        <div className="-mx-4 mb-3">
          <ListGroup>
            {items.map((item, i) => (
              <ListRow
                key={item.exerciseId}
                title={nameOf(item.exerciseId)}
                subtitle={`${item.sets} ${item.sets === 1 ? 'Satz' : 'Sätze'}`}
                trailing={
                  <div className="flex items-center">
                    <IconButton label={`Sätze bei ${nameOf(item.exerciseId)} verringern`} onClick={() => changeSets(i, -1)} disabled={item.sets <= 1}>
                      <span aria-hidden="true" className="text-title-2">−</span>
                    </IconButton>
                    <IconButton label={`Sätze bei ${nameOf(item.exerciseId)} erhöhen`} onClick={() => changeSets(i, 1)}>
                      <span aria-hidden="true" className="text-title-2">+</span>
                    </IconButton>
                    <IconButton
                      label={`${nameOf(item.exerciseId)} entfernen`}
                      tone="danger"
                      onClick={() => setItems((list) => list.filter((_, idx) => idx !== i))}
                    >
                      <span aria-hidden="true" className="text-title-2">×</span>
                    </IconButton>
                  </div>
                }
              />
            ))}
          </ListGroup>
        </div>
      )}
      {exercises.length === 0 ? (
        <p className="mb-3 px-1 text-callout text-label-2">Lege zuerst im Bereich „Übungen“ Übungen an.</p>
      ) : available.length > 0 ? (
        <Select
          label="Übung hinzufügen"
          value=""
          onChange={(v) => v && setItems((list) => [...list, { exerciseId: Number(v), sets: 3 }])}
          options={[{ value: '', label: 'Übung wählen …' }, ...available.map((e) => ({ value: String(e.id), label: e.name }))]}
        />
      ) : null}

      {error ? (
        <div className="-mx-4 mb-3">
          <Notice tone="error">{error}</Notice>
        </div>
      ) : null}
      <Button fullWidth size="large" disabled={busy} onClick={() => void save()}>
        Speichern
      </Button>
      {template ? (
        <Button fullWidth variant="destructive" className="mt-2" disabled={busy} onClick={() => setConfirmDelete(true)}>
          Vorlage löschen
        </Button>
      ) : null}
      <ConfirmDialog
        open={confirmDelete}
        title="Vorlage löschen?"
        message="Bereits gestartete Trainings bleiben erhalten."
        confirmLabel="Löschen"
        destructive
        onConfirm={() => void remove()}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  )
}
