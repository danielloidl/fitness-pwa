import { cx } from './cx'
import { dayLabel, weekDays } from './progressMath'

/**
 * Wochenstreifen Mo–So (Spec §6.8) der Woche, in der `selected` liegt. Pfeile für den Wochenwechsel bleiben beim Aufrufer.
 * Nutzung: <WeekStrip selected={date} today={heute} marked={tageMitEinträgen} onSelect={setDate} />
 * Daten sind Strings JJJJ-MM-TT. Plätze außerhalb des Kalenders (nach dem 31.12.9999) bleiben ohne Knopf.
 */
export interface WeekStripProps {
  selected: string
  today: string
  /** Tage mit Einträgen (Punkt darunter). */
  marked?: readonly string[]
  onSelect: (date: string) => void
  /** z. B. für Tage in der Zukunft. */
  isDisabled?: (date: string) => boolean
  className?: string
}

const SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

export function WeekStrip({ selected, today, marked = [], onSelect, isDisabled, className }: WeekStripProps) {
  return (
    <div role="group" aria-label="Woche" className={cx('grid grid-cols-7', className)}>
      {weekDays(selected).map((date, i) => {
        if (date === null) {
          return (
            <span key={SHORT[i]} aria-hidden="true" className="min-h-11 py-1 text-center text-caption text-label-3">
              {SHORT[i]}
            </span>
          )
        }
        const isToday = date === today
        const isSelected = date === selected
        const hasEntries = marked.includes(date)
        return (
          <button
            key={SHORT[i]}
            type="button"
            disabled={isDisabled?.(date)}
            onClick={() => onSelect(date)}
            aria-pressed={isSelected}
            aria-current={isToday ? 'date' : undefined}
            aria-label={`${dayLabel(date)}${isToday ? ', heute' : ''}${hasEntries ? ', mit Einträgen' : ''}`}
            className="pressable flex min-h-11 min-w-11 flex-col items-center gap-1 rounded-inner py-1 disabled:opacity-40"
          >
            <span className="text-caption text-label-2" aria-hidden="true">
              {SHORT[i]}
            </span>
            <span
              aria-hidden="true"
              className={cx(
                'mt-1 flex h-9 w-9 items-center justify-center rounded-pill font-rounded text-callout font-semibold',
                isToday && 'bg-accent-fill text-on-accent',
                isSelected && 'ring-2 ring-accent ring-offset-2 ring-offset-bg',
              )}
            >
              {Number(date.slice(8))}
            </span>
            <span className={cx('mt-1 h-1 w-1 rounded-pill', hasEntries && 'bg-ring')} data-testid={hasEntries ? 'week-dot' : undefined} aria-hidden="true" />
          </button>
        )
      })}
    </div>
  )
}
