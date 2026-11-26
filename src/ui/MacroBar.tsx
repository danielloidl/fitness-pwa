import { cx } from './cx'
import { formatUnit, formatValue } from './format'
import { barState } from './progressMath'

/**
 * Makro-Balken (Spec §6.2). Drei nebeneinander: <div className="grid grid-cols-3 gap-3">…</div>
 * Nutzung: <MacroBar label="Eiweiß" macro="protein" value={94} goal={150} />
 * Die Balkenfarbe ist nie Textfarbe; wer farbigen Text will, nimmt text-protein-text / text-carbs-text / text-fat-text.
 */
export interface MacroBarProps {
  label: string
  macro: 'protein' | 'carbs' | 'fat'
  value: number
  goal?: number | null
  unit?: string
}

const colors = { protein: 'bg-protein', carbs: 'bg-carbs', fat: 'bg-fat' }

export function MacroBar({ label, macro, value, goal, unit = 'g' }: MacroBarProps) {
  const bar = barState(value, goal)
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-1 text-footnote tracking-tight text-label-2">
        <span className={cx('h-2 w-2 shrink-0 rounded-pill', colors[macro])} aria-hidden="true" />
        <span className="truncate">{label}</span>
      </p>
      <p className="mt-0.5 font-rounded text-callout font-bold">
        {bar ? `${formatValue(value)} / ${formatUnit(bar.goal, unit)}` : formatUnit(value, unit)}
      </p>
      {bar ? (
        <>
          <div
            role="progressbar"
            aria-label={label}
            aria-valuemin={0}
            aria-valuemax={bar.goal}
            aria-valuenow={Math.min(Math.max(value, 0), bar.goal)}
            aria-valuetext={`${formatValue(value)} von ${formatUnit(bar.goal, unit)}${bar.over ? ', über Ziel' : ''}`}
            className="mt-1.5 h-2 overflow-hidden rounded-pill bg-track"
          >
            <div
              className={cx('h-full rounded-pill motion-safe:transition-[width] motion-safe:duration-[400ms]', colors[macro])}
              style={{ width: `${bar.percent}%` }}
            />
          </div>
          {bar.over ? <p className="mt-1 text-caption text-label-2">über Ziel</p> : null}
        </>
      ) : null}
    </div>
  )
}
