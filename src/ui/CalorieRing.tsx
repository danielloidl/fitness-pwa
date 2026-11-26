import { Button } from './Button'
import { cx } from './cx'
import { formatValue } from './format'
import { RING_CIRCUMFERENCE, RING_RADIUS, RING_SIZE, RING_STROKE, ringState } from './progressMath'

/**
 * Kalorien-Ring (Spec §6.1): Mitte = verbleibende kcal, darunter „Gegessen“ und „Ziel“.
 * Ohne Ziel: nur die Spur, Mitte = gegessen, optional „Ziel festlegen“.
 * Nutzung: <CalorieRing consumed={972} goal={2400} />  ·  <CalorieRing consumed={972} onSetGoal={öffnen} />
 */
export interface CalorieRingProps {
  consumed: number
  goal?: number | null
  /** Zeigt ohne Ziel die Aktion „Ziel festlegen“. */
  onSetGoal?: () => void
  className?: string
}

export function CalorieRing({ consumed, goal, onSetGoal, className }: CalorieRingProps) {
  const s = ringState(consumed, goal)
  const eaten = formatValue(s.consumed)
  const center =
    s.goal === null
      ? { value: eaten, caption: 'kcal gegessen' }
      : s.over
        ? { value: `+${formatValue(s.excess)}`, caption: 'kcal über Ziel' }
        : { value: formatValue(s.remaining), caption: 'kcal übrig' }
  const label =
    s.goal === null
      ? `${eaten} kcal gegessen, kein Ziel festgelegt`
      : `${eaten} von ${formatValue(s.goal)} kcal gegessen, ${s.over ? `${formatValue(s.excess)} über Ziel` : `${formatValue(s.remaining)} übrig`}`
  const mid = RING_SIZE / 2
  const circle = { cx: mid, cy: mid, r: RING_RADIUS, fill: 'none', strokeWidth: RING_STROKE }

  return (
    <div className={cx('flex flex-col items-center', className)}>
      <div role="img" aria-label={label} className="relative" style={{ width: RING_SIZE, height: RING_SIZE }}>
        <svg width={RING_SIZE} height={RING_SIZE} viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`} aria-hidden="true">
          <circle {...circle} stroke="var(--c-track)" data-testid="ring-track" />
          {s.fraction > 0 ? (
            <circle
              {...circle}
              data-testid="ring-progress"
              stroke={s.over ? 'var(--c-danger)' : 'var(--c-ring)'}
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={s.dashOffset}
              transform={`rotate(-90 ${mid} ${mid})`}
              className="motion-safe:animate-ring-in motion-safe:transition-[stroke-dashoffset] motion-safe:duration-[600ms] motion-safe:ease-out"
            />
          ) : null}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center" aria-hidden="true">
          <span className={cx('font-rounded text-display', s.over && 'text-danger')}>{center.value}</span>
          <span className={cx('text-footnote', s.over ? 'text-danger' : 'text-label-2')}>{center.caption}</span>
        </div>
      </div>
      {s.goal !== null ? (
        <div className="mt-3 flex w-full justify-between gap-3 px-2 text-callout text-label-2">
          <span>
            Gegessen <b className="font-rounded font-bold text-label">{eaten}</b>
          </span>
          <span>
            Ziel <b className="font-rounded font-bold text-label">{formatValue(s.goal)}</b>
          </span>
        </div>
      ) : onSetGoal ? (
        <Button variant="text" className="mt-2" onClick={onSetGoal}>
          Ziel festlegen
        </Button>
      ) : null}
    </div>
  )
}
