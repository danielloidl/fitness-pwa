import { useState } from 'react'
import { setDailyGoal } from '../../db'
import { Button, Notice, NumberField, Sheet } from '../../ui'
import type { DailyGoal } from '../../types'
import { errorMessage, toInput, validateGoal } from './forms'
import type { GoalErrors } from './forms'

interface GoalSheetProps {
  open: boolean
  goal: DailyGoal | undefined
  onClose: () => void
  onSaved: () => void
}

export function GoalSheet({ open, goal, onClose, onSaved }: GoalSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title="Tagesziel">
      <GoalForm goal={goal} onClose={onClose} onSaved={onSaved} />
    </Sheet>
  )
}

function GoalForm({ goal, onClose, onSaved }: Omit<GoalSheetProps, 'open'>) {
  const [kcal, setKcal] = useState(goal ? toInput(goal.kcal) : '')
  const [protein, setProtein] = useState(goal ? toInput(goal.protein) : '')
  const [carbs, setCarbs] = useState(goal ? toInput(goal.carbs) : '')
  const [fat, setFat] = useState(goal ? toInput(goal.fat) : '')
  const [errors, setErrors] = useState<GoalErrors>({})
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const save = async () => {
    const result = validateGoal({ kcal, protein, carbs, fat })
    if ('errors' in result) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    setBusy(true)
    try {
      await setDailyGoal(result.value)
      onSaved()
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
      <p className="mb-3 px-1 text-footnote text-label-2">Dein Ziel pro Tag. Es gilt für jeden Tag.</p>
      <NumberField label="Kalorien" unit="kcal" value={kcal} onChange={setKcal} error={errors.kcal} />
      <NumberField label="Eiweiß" unit="g" value={protein} onChange={setProtein} error={errors.protein} />
      <NumberField label="Kohlenhydrate" unit="g" value={carbs} onChange={setCarbs} error={errors.carbs} />
      <NumberField label="Fett" unit="g" value={fat} onChange={setFat} error={errors.fat} />
      <Button type="submit" fullWidth size="large" disabled={busy}>
        Speichern
      </Button>
    </form>
  )
}
