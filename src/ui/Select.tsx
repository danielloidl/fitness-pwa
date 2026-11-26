import { useId, useRef } from 'react'
import type { KeyboardEvent } from 'react'
import { cx } from './cx'

export interface Option<T extends string> {
  value: T
  label: string
}

/**
 * Auswahlfeld (natives <select>, auf iOS mit Rad-Picker).
 * Nutzung: <Select label="Muskelgruppe" value={g} onChange={setG} options={[{value:'brust',label:'Brust'}]} />
 */
export function Select<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: T
  onChange: (value: T) => void
  options: Option<T>[]
}) {
  const id = useId()
  return (
    <div className="mb-3">
      <label htmlFor={id} className="mb-1 block px-1 text-footnote text-label-2">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value as T)}
          className="min-h-12 w-full appearance-none rounded-inner bg-card-2 pl-4 pr-10 text-body"
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <svg
          className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-label-2"
          width="12"
          height="8"
          viewBox="0 0 12 8"
          fill="none"
          aria-hidden="true"
        >
          <path d="M1 1.5l5 5 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  )
}

/**
 * Segmentierte Auswahl (2–4 kurze Optionen): 40 px sichtbar, Tippfläche 44 px.
 * Nutzung: <SegmentedControl label="Darstellung" value={t} onChange={setT} options={[…]} />
 */
export function SegmentedControl<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: T
  onChange: (value: T) => void
  options: Option<T>[]
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const move = (from: number, delta: number | 'first' | 'last') => {
    const n = options.length
    const to = delta === 'first' ? 0 : delta === 'last' ? n - 1 : (from + delta + n) % n
    onChange(options[to]!.value)
    refs.current[to]?.focus()
  }
  const onKeyDown = (e: KeyboardEvent, i: number) => {
    const map: Record<string, number | 'first' | 'last'> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: 'first', End: 'last' }
    const d = map[e.key]
    if (d === undefined) return
    e.preventDefault()
    move(i, d)
  }
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-inner bg-fill px-0.5">
      {options.map((o, i) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el
            }}
            tabIndex={active ? 0 : -1}
            onKeyDown={(e) => onKeyDown(e, i)}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className="flex min-h-11 flex-1 items-stretch py-0.5"
          >
            <span
              className={cx(
                'flex flex-1 items-center justify-center rounded-[12px] px-2 text-callout transition-colors duration-200',
                active ? 'bg-segment font-semibold shadow-card' : 'text-label',
              )}
            >
              {o.label}
            </span>
          </button>
        )
      })}
    </div>
  )
}
