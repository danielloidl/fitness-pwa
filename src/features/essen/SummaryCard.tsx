import { CalorieRing, Card, MacroBar } from '../../ui'
import type { DailyGoal } from '../../types'
import type { Nutrition } from './nutrition'

const MACROS = [
  { key: 'protein', label: 'Eiweiß' },
  { key: 'carbs', label: 'Kohlenhydrate' },
  { key: 'fat', label: 'Fett' },
] as const

interface SummaryCardProps {
  total: Nutrition
  goal: DailyGoal | undefined
  unknownCount: number
  /** Kurzer Hinweis, wenn der Tag noch keine Einträge hat; steht in der Karte, damit er ohne Scrollen sichtbar ist. */
  emptyHint?: string
  onSetGoal: () => void
}

/** Hero-Karte der Essen-Seite: Kalorien-Ring und drei Makro-Balken mit den Werten der Tagessumme. */
export function SummaryCard({ total, goal, unknownCount, emptyHint, onSetGoal }: SummaryCardProps) {
  return (
    <Card hero className="mx-4" data-testid="summary">
      <CalorieRing consumed={total.kcal} goal={goal?.kcal} onSetGoal={onSetGoal} />
      <div className="mt-4 grid grid-cols-3 gap-3 border-t border-sep pt-4">
        {MACROS.map(({ key, label }) => (
          <MacroBar key={key} label={label} macro={key} value={total[key]} goal={goal?.[key]} />
        ))}
      </div>
      {emptyHint ? <p className="mt-3 text-center text-callout text-label-2">{emptyHint}</p> : null}
      {unknownCount > 0 ? (
        <p className="mt-3 text-footnote text-label-2">
          {unknownCount === 1 ? '1 Eintrag' : `${unknownCount} Einträge`} ohne Lebensmittel {unknownCount === 1 ? 'zählt' : 'zählen'} nicht mit.
        </p>
      ) : null}
    </Card>
  )
}
