import { useState } from 'react'
import { isValidDateString } from '../../db'
import { Button, EmptyState, ForkKnifeIcon, IconButton, ListGroup, ListRow, Notice, SectionHeader, formatUnit } from '../../ui'
import type { DateString, FoodEntryWithFood } from '../../types'
import type { EssenData } from './useEssenData'
import { AddEntrySheet, EditEntrySheet } from './EntrySheets'
import { GoalSheet } from './GoalSheet'
import { SummaryCard } from './SummaryCard'
import { dayLabel, daySummary, entryNutrition, formatDateDe, shiftDate } from './nutrition'

interface TagViewProps {
  data: EssenData
  /** Gewählter Ziel-Tag; `data` kann kurz noch einen älteren Tag zeigen, bis die neuen Daten geladen sind. */
  date: DateString
  today: DateString
  onDate: (date: DateString) => void
  reload: () => void
}

export function TagView({ data, date, today, onDate, reload }: TagViewProps) {
  const { items, foods, allEntries, goal } = data
  const [savedNote, setSavedNote] = useState<string | null>(null)
  // Datum, für das „Essen hinzufügen“ geöffnet wurde; bleibt auch nach einem Tageswechsel (Mitternacht) erhalten
  const [addingDate, setAddingDate] = useState<DateString | null>(null)
  const [editing, setEditing] = useState<FoodEntryWithFood | null>(null)
  const [goalOpen, setGoalOpen] = useState(false)
  const { total, unknownCount } = daySummary(items)
  const isToday = date === today
  // Nur gültige Kalendertage (1900–9999) sind erreichbar; am Rand ist der Pfeil gesperrt (keine Sackgasse)
  const prev = shiftDate(date, -1)
  const next = shiftDate(date, 1)

  return (
    <>
      <div className="mx-4 mb-3 flex items-center justify-between">
        <IconButton label="Vortag" disabled={!isValidDateString(prev)} onClick={() => {
            setSavedNote(null)
            onDate(prev)
          }}>
          <span aria-hidden="true" className="text-title-2">
            ‹
          </span>
        </IconButton>
        <div className="text-center">
          <p className="text-body font-semibold">{dayLabel(date, today)}</p>
          <p className="text-footnote text-label-2">{formatDateDe(date)}</p>
        </div>
        <IconButton label="Folgetag" disabled={!isValidDateString(next)} onClick={() => {
            setSavedNote(null)
            onDate(next)
          }}>
          <span aria-hidden="true" className="text-title-2">
            ›
          </span>
        </IconButton>
      </div>
      {!isToday ? (
        <div className="mb-3 flex justify-center">
          <Button
            variant="secondary"
            onClick={() => {
              setSavedNote(null)
              onDate(today)
            }}
          >
            Heute
          </Button>
        </div>
      ) : null}

      {savedNote ? (
        <div className="mb-3">
          <Notice tone="success">{savedNote}</Notice>
        </div>
      ) : null}

      <SummaryCard total={total} goal={goal} unknownCount={unknownCount} onEditGoal={() => setGoalOpen(true)} />

      <SectionHeader>Einträge</SectionHeader>
      {items.length === 0 ? (
        <EmptyState
          icon={<ForkKnifeIcon width={56} height={56} />}
          title={isToday ? 'Heute noch nichts gegessen' : 'Für diesen Tag ist nichts eingetragen'}
          text="Füge dein erstes Essen hinzu."
          actionLabel="Essen hinzufügen"
          onAction={() => setAddingDate(date)}
        />
      ) : (
        <>
          <ListGroup footer="Tippen zum Ändern oder Löschen">
            {items.map((item) => {
              const { entry, food } = item
              return food ? (
                <ListRow
                  key={entry.id}
                  title={food.name}
                  subtitle={formatUnit(entry.amountG, 'g')}
                  value={formatUnit(entryNutrition(food, entry.amountG).kcal, 'kcal')}
                  onClick={() => setEditing(item)}
                />
              ) : (
                <ListRow
                  key={entry.id}
                  title="Unbekanntes Lebensmittel"
                  subtitle={`${formatUnit(entry.amountG, 'g')} · zählt nicht mit`}
                  value="–"
                  onClick={() => setEditing(item)}
                />
              )
            })}
          </ListGroup>
          <div className="mx-4 mt-4">
            <Button fullWidth size="large" onClick={() => setAddingDate(date)}>
              Essen hinzufügen
            </Button>
          </div>
        </>
      )}

      <AddEntrySheet
        open={addingDate !== null}
        date={addingDate ?? date}
        foods={foods}
        allEntries={allEntries}
        onClose={() => setAddingDate(null)}
        onSaved={reload}
        onAdded={(addedDate) => setSavedNote(addedDate !== date ? `Eintrag für ${addedDate.slice(8)}.${addedDate.slice(5, 7)}. gespeichert.` : null)}
      />
      <EditEntrySheet item={editing} onClose={() => setEditing(null)} onSaved={reload} />
      <GoalSheet open={goalOpen} goal={goal} onClose={() => setGoalOpen(false)} onSaved={reload} />
    </>
  )
}
