import type { WorkoutSet } from '../../types'
import { Badge, CheckIcon } from '../../ui'
import { kgValue, setLine } from './setText'

const COLUMNS = 'grid grid-cols-[2.5rem_minmax(0,1fr)_4rem_3rem_1.75rem] items-center gap-x-1.5 px-2'

/**
 * Satztabelle einer Übung (Satz · Letztes Mal · kg · Wdh. · Haken). Jede Zeile ist ein gespeicherter Satz (getönt) und
 * öffnet das SetSheet. „Letztes Mal“ ist der Satz an derselben Stelle der letzten Einheit.
 * Der Haken zeigt nur „gespeichert“; es gibt nichts abzuhaken.
 */
export function SetTable({
  sets,
  lastSets,
  records,
  onEdit,
}: {
  sets: WorkoutSet[]
  lastSets: WorkoutSet[]
  records: ReadonlySet<number>
  onEdit: (set: WorkoutSet) => void
}) {
  return (
    <div>
      <div className={`${COLUMNS} pb-1.5 text-caption text-label-2`} aria-hidden="true">
        <span>Satz</span>
        <span>Letztes Mal</span>
        <span className="text-center">kg</span>
        <span className="text-center">Wdh.</span>
        <span />
      </div>
      <ul className="m-0 list-none space-y-1.5 p-0">
        {sets.map((set, i) => {
          const previous = lastSets[i]
          const record = records.has(set.id)
          const name = [`Satz ${i + 1} ${setLine(set)}`, previous ? `letztes Mal ${setLine(previous)}` : '', record ? 'Neuer Rekord' : '']
            .filter(Boolean)
            .join(', ')
          return (
            <li key={set.id}>
              <button
                type="button"
                aria-label={name}
                onClick={() => onEdit(set)}
                className="pressable block min-h-12 w-full rounded-inner bg-accent-soft py-1.5 text-left text-on-accent-soft"
              >
                <span className={`${COLUMNS} font-rounded text-headline`}>
                  <span>{i + 1}</span>
                  <span className="truncate text-callout font-normal">
                    {previous ? `${kgValue(previous.weightKg)} × ${previous.reps}` : '–'}
                  </span>
                  <span className="text-center">{kgValue(set.weightKg)}</span>
                  <span className="text-center">{set.reps}</span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-pill bg-accent-fill text-on-accent">
                    <CheckIcon width={16} height={16} strokeWidth={2.6} />
                  </span>
                </span>
                {record ? (
                  <span className="mt-1 block px-2">
                    <Badge tone="record">Neuer Rekord</Badge>
                  </span>
                ) : null}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
