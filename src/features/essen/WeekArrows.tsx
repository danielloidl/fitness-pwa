import { isValidDateString } from '../../db'
import { ChevronLeftIcon, ChevronRightIcon, IconButton } from '../../ui'
import type { DateString } from '../../types'
import { shiftDate } from './nutrition'

/** Wochenwechsel neben dem Seitentitel. Nur gültige Kalendertage (1900–9999) sind erreichbar (keine Sackgasse). */
export function WeekArrows({ date, onDate }: { date: DateString; onDate: (date: DateString) => void }) {
  const prev = shiftDate(date, -7)
  const next = shiftDate(date, 7)
  return (
    <div className="flex gap-2">
      <IconButton label="Vorige Woche" disabled={!isValidDateString(prev)} onClick={() => onDate(prev)}>
        <ChevronLeftIcon width={20} height={20} />
      </IconButton>
      <IconButton label="Nächste Woche" disabled={!isValidDateString(next)} onClick={() => onDate(next)}>
        <ChevronRightIcon width={20} height={20} />
      </IconButton>
    </div>
  )
}
