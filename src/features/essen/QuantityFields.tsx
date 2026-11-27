import { useId, useRef } from 'react'
import type { KeyboardEvent } from 'react'
import { NumberField, cx, formatUnit } from '../../ui'
import type { Food } from '../../types'
import { entryNutrition } from './nutrition'
import { GRAM_KEY, countText, displayLabel, quantityFor, weightText } from './units'
import type { Unit } from './units'

/**
 * Einheit als Chips (Radiogruppe, umbrechend). SegmentedControl passt nicht: Es ist für 2–4 kurze Optionen gebaut,
 * hier sind es 1 bis über 20 mit Namen wie „Portion gekocht“. Ein natives Select bräuchte zwei Tipps und zeigte die
 * Gewichte erst nach dem Öffnen.
 */
function UnitChips({ units, value, onChange }: { units: Unit[]; value: string; onChange: (unit: Unit) => void }) {
  const labelId = useId()
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  // Übliche Radiogruppe: Pfeile, Pos1 und Ende wählen und fokussieren; nur die gewählte Einheit liegt in der Tab-Folge
  const onKeyDown = (e: KeyboardEvent, i: number) => {
    const n = units.length
    const to = {
      ArrowRight: (i + 1) % n,
      ArrowDown: (i + 1) % n,
      ArrowLeft: (i - 1 + n) % n,
      ArrowUp: (i - 1 + n) % n,
      Home: 0,
      End: n - 1,
    }[e.key]
    if (to === undefined) return
    e.preventDefault()
    onChange(units[to]!)
    refs.current[to]?.focus()
  }
  return (
    <div className="mb-3">
      <p id={labelId} className="mb-1 px-1 text-footnote text-label-2">
        Einheit
      </p>
      <div role="radiogroup" aria-labelledby={labelId} className="flex flex-wrap gap-2">
        {units.map((u, i) => {
          const active = u.key === value
          return (
            <button
              key={u.key}
              ref={(el) => {
                refs.current[i] = el
              }}
              type="button"
              role="radio"
              aria-checked={active}
              tabIndex={active ? 0 : -1}
              onKeyDown={(e) => onKeyDown(e, i)}
              onClick={() => onChange(u)}
              className={cx(
                'pressable min-h-11 min-w-11 max-w-full break-words rounded-pill px-4 py-1 text-callout',
                active ? 'bg-accent-soft font-semibold text-on-accent-soft ring-2 ring-accent' : 'bg-card-2 text-label',
              )}
            >
              {u.key === GRAM_KEY ? 'g' : `${displayLabel(u.label)} (${weightText(u.grams, u.approx)})`}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Nährwerte für die gewählte Menge: kcal groß, darunter E/KH/F. */
function Preview({ food, unit, amount }: { food: Pick<Food, 'kcal' | 'protein' | 'carbs' | 'fat'>; unit: Unit; amount: string }) {
  const r = quantityFor(unit, amount)
  if ('error' in r) return null
  const { amountG, portion } = r.value
  const n = entryNutrition(food, amountG)
  return (
    <div className="mb-3 px-1" data-testid="entry-preview">
      <p className="font-rounded text-title-1">{formatUnit(n.kcal, 'kcal')}</p>
      <p className="text-footnote text-label-2">
        Eiweiß {formatUnit(n.protein, 'g')} · Kohlenhydrate {formatUnit(n.carbs, 'g')} · Fett {formatUnit(n.fat, 'g')}
      </p>
      {portion ? (
        <p className="text-footnote text-label-2">
          für {countText(portion.count, portion.label)} = {weightText(amountG, unit.approx)}
        </p>
      ) : null}
    </div>
  )
}

interface QuantityFieldsProps {
  units: Unit[]
  unit: Unit
  amount: string
  error?: string
  /** Ohne Lebensmittel (inkonsistente Daten) gibt es keine Vorschau. */
  food?: Pick<Food, 'kcal' | 'protein' | 'carbs' | 'fat'>
  autoFocus?: boolean
  onAmount: (amount: string) => void
  onUnit: (unit: Unit) => void
}

/** Menge + Einheit + Vorschau; Hinzufügen und Bearbeiten benutzen dieselbe Bedienung (K31). */
export function QuantityFields({ units, unit, amount, error, food, autoFocus, onAmount, onUnit }: QuantityFieldsProps) {
  const grams = unit.key === GRAM_KEY
  return (
    <>
      <NumberField
        label="Menge"
        unit={grams ? 'g' : '×'}
        value={amount}
        onChange={onAmount}
        error={error}
        autoFocus={autoFocus}
        placeholder={grams ? 'z. B. 150' : 'z. B. 1'}
      />
      {units.length > 1 ? <UnitChips units={units} value={unit.key} onChange={onUnit} /> : null}
      {food ? <Preview food={food} unit={unit} amount={amount} /> : null}
    </>
  )
}
