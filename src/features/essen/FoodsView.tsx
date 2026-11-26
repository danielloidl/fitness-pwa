import { useState } from 'react'
import { Button, EmptyState, ForkKnifeIcon, ListGroup, ListRow, SearchIcon, TextField, formatUnit, formatValue } from '../../ui'
import type { Food } from '../../types'
import { FoodSheet } from './FoodSheet'
import { filterFoods } from './nutrition'

interface FoodsViewProps {
  foods: Food[]
  reload: () => void
}

export function FoodsView({ foods, reload }: FoodsViewProps) {
  const [query, setQuery] = useState('')
  // undefined = zu, null = neues Lebensmittel, Food = bearbeiten
  const [sheet, setSheet] = useState<Food | null | undefined>(undefined)
  const visible = filterFoods(foods, query) // foods kommt bereits alphabetisch sortiert aus der Datenschicht

  return (
    <>
      {foods.length === 0 ? (
        <EmptyState
          icon={<ForkKnifeIcon width={56} height={56} />}
          title="Noch keine Lebensmittel"
          text="Lege Lebensmittel mit ihren Nährwerten pro 100 g an, dann kannst du sie schnell eintragen."
          actionLabel="Lebensmittel anlegen"
          onAction={() => setSheet(null)}
        />
      ) : (
        <>
          <div className="mx-4">
            <TextField label="Suchen" leadingIcon={<SearchIcon />} value={query} onChange={setQuery} placeholder="Lebensmittel suchen" autoComplete="off" type="search" />
          </div>
          {visible.length === 0 ? (
            <EmptyState title="Nichts gefunden" text={`Kein Lebensmittel passt zu „${query.trim()}“.`} />
          ) : (
            <ListGroup footer="Alle Nährwerte gelten pro 100 g (E = Eiweiß, KH = Kohlenhydrate, F = Fett).">
              {visible.map((f) => (
                <ListRow
                  key={f.id}
                  title={f.name}
                  titleLines={2}
                  subtitle={`pro 100 g · E ${formatValue(f.protein)} · KH ${formatValue(f.carbs)} · F ${formatValue(f.fat)}`}
                  value={formatUnit(f.kcal, 'kcal')}
                  onClick={() => setSheet(f)}
                />
              ))}
            </ListGroup>
          )}
          <div className="mx-4 mt-4">
            <Button fullWidth size="large" onClick={() => setSheet(null)}>
              Lebensmittel anlegen
            </Button>
          </div>
        </>
      )}

      <FoodSheet
        open={sheet !== undefined}
        food={sheet ?? undefined}
        onClose={() => setSheet(undefined)}
        onSaved={reload}
        onDeleted={reload}
      />
    </>
  )
}
