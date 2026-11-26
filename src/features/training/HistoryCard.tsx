import type { DateString } from '../../types'
import { Badge } from '../../ui'
import { formatDayLong } from './dates'
import { setCountText, shortNames } from './overview'

/** Ein Training im Verlauf: Datum, Übungen (gekürzt „+N“), Satzanzahl, „Rekord“, wenn die Einheit einen enthält. */
export function HistoryCard({
  date,
  exerciseNames,
  setCount,
  hasRecord,
  onClick,
}: {
  date: DateString
  exerciseNames: string[]
  setCount: number
  hasRecord: boolean
  onClick: () => void
}) {
  const { shown, more } = shortNames(exerciseNames)
  // Die Kartenoptik liegt auf dem Button selbst: <Card> ist ein <div> und darf nicht in einem <button> stehen.
  return (
    <button type="button" onClick={onClick} className="pressable block min-h-11 w-full rounded-card bg-card p-4 text-left shadow-card">
      <span className="flex min-h-6 items-center justify-between gap-3">
        <span className="text-headline">{formatDayLong(date)}</span>
        {hasRecord ? <Badge tone="record">Rekord</Badge> : null}
      </span>
      {shown ? (
        <span className="mt-1 flex min-w-0 gap-1 text-body">
          <span className="truncate">{shown}</span>
          {more > 0 ? <span className="shrink-0">· +{more}</span> : null}
        </span>
      ) : null}
      <span className="mt-1 block text-footnote text-label-2">{setCountText(setCount)}</span>
    </button>
  )
}
