import { Badge, Button, Card, cx, formatUnit, formatValue } from '../../ui'
import type { DailyGoal } from '../../types'
import { progressPercent, remaining } from './nutrition'
import type { Nutrition } from './nutrition'

function ProgressBar({ label, used, goal }: { label: string; used: number; goal: number }) {
  const over = used > goal
  // aria-valuemax muss > 0 sein, aria-valuenow innerhalb [0, max]
  const max = Math.max(goal, 1)
  const now = Math.min(Math.max(used, 0), max)
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={now}
      className="h-2 overflow-hidden rounded-full bg-fill"
    >
      {/* Füllung nur als Fläche eingefärbt (Token), nie als Textfarbe */}
      <div className={cx('h-full rounded-full', over ? 'bg-warning' : 'bg-accent')} style={{ width: `${progressPercent(used, goal)}%` }} />
    </div>
  )
}

const MACROS = [
  { key: 'protein', label: 'Eiweiß' },
  { key: 'carbs', label: 'Kohlenhydrate' },
  { key: 'fat', label: 'Fett' },
] as const

interface SummaryCardProps {
  total: Nutrition
  goal: DailyGoal | undefined
  unknownCount: number
  onEditGoal: () => void
}

export function SummaryCard({ total, goal, unknownCount, onEditGoal }: SummaryCardProps) {
  const kcalRest = goal ? remaining(total.kcal, goal.kcal) : null
  return (
    <Card className="mx-4" data-testid="summary">
      <p className="text-footnote uppercase tracking-wide text-label-2">Tagessumme</p>
      <p className="mt-1 text-title-1 font-bold" data-testid="summary-kcal">
        {formatUnit(total.kcal, 'kcal')}
      </p>

      {goal && kcalRest ? (
        <div className="mt-2">
          <ProgressBar label="Kalorien" used={total.kcal} goal={goal.kcal} />
          <p className="mt-1.5 text-callout text-label-2">
            {formatValue(total.kcal)} von {formatUnit(goal.kcal, 'kcal')} verbraucht
          </p>
          <p className="mt-0.5 flex items-center gap-2 text-callout">
            {kcalRest.over > 0 ? (
              <>
                <Badge tone="warning">Über dem Ziel</Badge>
                <span>{formatUnit(kcalRest.over, 'kcal')} drüber</span>
              </>
            ) : (
              <span>noch {formatUnit(kcalRest.left, 'kcal')}</span>
            )}
          </p>
        </div>
      ) : null}

      <dl className="mt-4 grid grid-cols-3 gap-3">
        {MACROS.map(({ key, label }) => (
          <div key={key} className="min-w-0">
            <dt className="truncate text-caption text-label-2">{label}</dt>
            <dd className="text-callout font-semibold">
              {goal ? `${formatValue(total[key])} / ${formatUnit(goal[key], 'g')}` : formatUnit(total[key], 'g')}
            </dd>
            {goal ? (
              <div className="mt-1">
                <ProgressBar label={label} used={total[key]} goal={goal[key]} />
              </div>
            ) : null}
          </div>
        ))}
      </dl>

      {unknownCount > 0 ? (
        <p className="mt-3 text-footnote text-label-2">
          {unknownCount === 1 ? '1 Eintrag' : `${unknownCount} Einträge`} ohne Lebensmittel {unknownCount === 1 ? 'zählt' : 'zählen'} nicht mit.
        </p>
      ) : null}

      <div className="mt-3 border-t border-sep pt-3">
        {goal ? (
          <button type="button" onClick={onEditGoal} className="pressable -ml-2 min-h-11 min-w-11 px-2 text-body text-accent">
            Tagesziel ändern
          </button>
        ) : (
          <>
            <p className="mb-2 text-callout text-label-2">Lege ein Tagesziel fest, um deinen Fortschritt zu sehen.</p>
            <Button variant="secondary" onClick={onEditGoal}>
              Tagesziel festlegen
            </Button>
          </>
        )}
      </div>
    </Card>
  )
}
