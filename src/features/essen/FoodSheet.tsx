import { useState } from 'react'
import { addFood, deleteFood, updateFood } from '../../db'
import { Button, ConfirmDialog, NumberField, Notice, Sheet, TextField } from '../../ui'
import type { Food } from '../../types'
import { errorMessage, toInput, validateFood } from './forms'
import type { FoodErrors } from './forms'

interface FoodSheetProps {
  open: boolean
  /** Ohne `food` wird ein neues Lebensmittel angelegt. */
  food?: Food
  /** Vorbelegter Name beim Anlegen (z. B. der Suchtext). */
  initialName?: string
  onClose: () => void
  /** Nach dem Speichern (neu oder geändert); liefert das vollständige Lebensmittel. */
  onSaved: (food: Food) => void
  onDeleted?: () => void
}

export function FoodSheet({ open, food, initialName, onClose, onSaved, onDeleted }: FoodSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title={food ? 'Lebensmittel bearbeiten' : 'Neues Lebensmittel'}>
      {/* Formular nur bei offenem Sheet gemountet → Eingaben starten bei jedem Öffnen frisch */}
      <FoodForm food={food} initialName={initialName} onClose={onClose} onSaved={onSaved} onDeleted={onDeleted} />
    </Sheet>
  )
}

function FoodForm({ food, initialName, onClose, onSaved, onDeleted }: Omit<FoodSheetProps, 'open'>) {
  const [name, setName] = useState(food?.name ?? initialName ?? '')
  const [kcal, setKcal] = useState(food ? toInput(food.kcal) : '')
  const [protein, setProtein] = useState(food ? toInput(food.protein) : '')
  const [carbs, setCarbs] = useState(food ? toInput(food.carbs) : '')
  const [fat, setFat] = useState(food ? toInput(food.fat) : '')
  const [errors, setErrors] = useState<FoodErrors>({})
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const save = async () => {
    const result = validateFood({ name, kcal, protein, carbs, fat })
    if ('errors' in result) {
      setErrors(result.errors)
      setProblem(null)
      return
    }
    setErrors({})
    setBusy(true)
    try {
      let saved: Food
      if (food) {
        const changed = await updateFood(food.id, result.value)
        if (changed === 0) {
          setProblem('Das Lebensmittel gibt es nicht mehr. Bitte schließe das Fenster und lade die Seite neu.')
          setBusy(false)
          return
        }
        saved = { id: food.id, ...result.value }
      } else {
        const id = await addFood(result.value)
        saved = { id, ...result.value }
      }
      onSaved(saved)
      onClose()
    } catch (e) {
      setProblem(errorMessage(e))
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!food) return
    setConfirmDelete(false)
    setBusy(true)
    try {
      await deleteFood(food.id)
      onDeleted?.()
      onClose()
    } catch (e) {
      setProblem(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      {problem ? (
        <div className="-mx-4 mb-3">
          <Notice tone="error">{problem}</Notice>
        </div>
      ) : null}
      <TextField label="Name" value={name} onChange={setName} error={errors.name} autoComplete="off" placeholder="z. B. Haferflocken" />
      <p className="mb-2 px-1 text-footnote text-label-2">Alle Nährwerte gelten pro 100 g.</p>
      {food ? (
        <p className="mb-2 px-1 text-footnote text-label-2">Änderungen gelten auch für frühere Tage, an denen du dieses Lebensmittel gegessen hast.</p>
      ) : null}
      <NumberField label="Kalorien pro 100 g" unit="kcal" value={kcal} onChange={setKcal} error={errors.kcal} />
      <NumberField label="Eiweiß pro 100 g" unit="g" value={protein} onChange={setProtein} error={errors.protein} placeholder="0" />
      <NumberField label="Kohlenhydrate pro 100 g" unit="g" value={carbs} onChange={setCarbs} error={errors.carbs} placeholder="0" />
      <NumberField label="Fett pro 100 g" unit="g" value={fat} onChange={setFat} error={errors.fat} placeholder="0" />
      <Button type="submit" fullWidth size="large" disabled={busy}>
        Speichern
      </Button>
      {food ? (
        <Button variant="destructive" fullWidth className="mt-3" disabled={busy} onClick={() => setConfirmDelete(true)}>
          Lebensmittel löschen
        </Button>
      ) : null}
      <ConfirmDialog
        open={confirmDelete}
        title="Lebensmittel löschen?"
        message={food ? `„${food.name}“ wird endgültig gelöscht.` : undefined}
        confirmLabel="Löschen"
        destructive
        onConfirm={() => void remove()}
        onCancel={() => setConfirmDelete(false)}
      />
    </form>
  )
}
