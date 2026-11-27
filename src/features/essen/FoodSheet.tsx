import { useState } from 'react'
import { MAX_FOOD_PORTIONS, addFood, deleteFood, updateFood } from '../../db'
import { Button, ConfirmDialog, IconButton, NumberField, Notice, PlusIcon, Sheet, TextField } from '../../ui'
import type { Food } from '../../types'
import { errorMessage, toInput, validateFood, validatePortions } from './forms'
import type { FoodErrors, PortionErrors, PortionFields } from './forms'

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

function RemoveGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

function FoodForm({ food, initialName, onClose, onSaved, onDeleted }: Omit<FoodSheetProps, 'open'>) {
  const [name, setName] = useState(food?.name ?? initialName ?? '')
  const [kcal, setKcal] = useState(food ? toInput(food.kcal) : '')
  const [protein, setProtein] = useState(food ? toInput(food.protein) : '')
  const [carbs, setCarbs] = useState(food ? toInput(food.carbs) : '')
  const [fat, setFat] = useState(food ? toInput(food.fat) : '')
  const [errors, setErrors] = useState<FoodErrors>({})
  // `key` hält die Zeilen beim Entfernen auseinander
  const [rows, setRows] = useState<(PortionFields & { key: number })[]>(() =>
    (food?.portions ?? []).map((p, i) => ({ key: i, label: p.label, grams: toInput(p.grams) })),
  )
  const [portionErrors, setPortionErrors] = useState<Record<number, PortionErrors>>({})
  const [portionProblem, setPortionProblem] = useState<string | undefined>()
  const [added, setAdded] = useState<number | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const addRow = () => {
    const key = rows.reduce((max, r) => Math.max(max, r.key), -1) + 1
    setRows([...rows, { key, label: '', grams: '' }])
    setAdded(key)
  }
  const changeRow = (key: number, change: Partial<PortionFields>) => setRows(rows.map((r) => (r.key === key ? { ...r, ...change } : r)))
  const removeRow = (key: number) => {
    setRows(rows.filter((r) => r.key !== key))
    setPortionProblem(undefined)
  }

  const save = async () => {
    const result = validateFood({ name, kcal, protein, carbs, fat })
    const checked = validatePortions(rows)
    setErrors('errors' in result ? result.errors : {})
    setPortionErrors('errors' in checked ? Object.fromEntries(rows.map((r, i) => [r.key, checked.errors[i]!])) : {})
    setPortionProblem('errors' in checked ? checked.message : undefined)
    if ('errors' in result || 'errors' in checked) {
      setProblem(null)
      return
    }
    const portions = checked.value.length > 0 ? checked.value : undefined
    setBusy(true)
    try {
      let saved: Food
      if (food) {
        // `null` entfernt alle eigenen Portionen; bereits erfasste Einträge behalten ihre Menge
        const changed = await updateFood(food.id, { ...result.value, portions: portions ?? null })
        if (changed === 0) {
          setProblem('Das Lebensmittel gibt es nicht mehr. Bitte schließe das Fenster und lade die Seite neu.')
          setBusy(false)
          return
        }
        saved = { id: food.id, ...result.value, ...(portions ? { portions } : {}) }
      } else {
        const data = { ...result.value, ...(portions ? { portions } : {}) }
        const id = await addFood(data)
        saved = { id, ...data }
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

      <h3 className="mb-1 mt-4 px-1 text-headline">Eigene Portionen</h3>
      <p className="mb-2 px-1 text-footnote text-label-2">Zum Beispiel „Keks“ mit 12 g. Bereits eingetragene Mengen ändern sich dadurch nicht.</p>
      {rows.map((row, i) => (
        <div key={row.key} role="group" aria-label={`Portion ${i + 1}`} className="flex items-start gap-2">
          <TextField
            className="min-w-0 flex-1"
            label="Name der Portion"
            value={row.label}
            onChange={(label) => changeRow(row.key, { label })}
            error={portionErrors[row.key]?.label}
            autoComplete="off"
            autoFocus={row.key === added}
          />
          <NumberField
            className="w-28 shrink-0"
            label="Gewicht"
            unit="g"
            value={row.grams}
            onChange={(grams) => changeRow(row.key, { grams })}
            error={portionErrors[row.key]?.grams}
          />
          <IconButton label={`Portion ${i + 1} entfernen`} className="mt-[25px] shrink-0" onClick={() => removeRow(row.key)}>
            <RemoveGlyph />
          </IconButton>
        </div>
      ))}
      {portionProblem ? (
        <p role="alert" className="mb-2 px-1 text-footnote text-danger">
          {portionProblem}
        </p>
      ) : null}
      {rows.length < MAX_FOOD_PORTIONS ? (
        <Button variant="secondary" fullWidth className="mb-3" onClick={addRow}>
          <PlusIcon width={20} height={20} />
          Portion hinzufügen
        </Button>
      ) : null}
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
