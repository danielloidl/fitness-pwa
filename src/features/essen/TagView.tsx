import { useState } from 'react'
import {
  Avatar,
  Button,
  ListGroup,
  ListRow,
  Notice,
  PlusIcon,
  SectionHeader,
  WeekStrip,
  formatUnit,
} from '../../ui'
import type { DateString, FoodEntryWithFood } from '../../types'
import type { EssenData } from './useEssenData'
import { AddEntrySheet, EditEntrySheet } from './EntrySheets'
import { GoalSheet } from './GoalSheet'
import { SummaryCard } from './SummaryCard'
import { entryAmountText } from './units'
import { dayLabel, daySummary, entryNutrition, formatDateDe, formatDayMonthDe } from './nutrition'

interface TagViewProps {
  data: EssenData
  /** Gewählter Ziel-Tag; `data` kann kurz noch einen älteren Tag zeigen, bis die neuen Daten geladen sind. */
  date: DateString
  today: DateString
  onDate: (date: DateString) => void
  reload: () => void
  /** Hinweis nach dem Speichern (liegt beim Aufrufer, damit jeder Tageswechsel ihn entfernt). */
  note: string | null
  onNote: (note: string | null) => void
  /** Öffnet „Lebensmittel verwalten“. */
  onManage: () => void
}

export function TagView({ data, date, today, onDate, reload, note, onNote, onManage }: TagViewProps) {
  const { items, foods, allEntries, goal } = data
  // Datum, für das „Essen hinzufügen“ geöffnet wurde; bleibt auch nach einem Tageswechsel (Mitternacht) erhalten
  const [addingDate, setAddingDate] = useState<DateString | null>(null)
  const [editing, setEditing] = useState<FoodEntryWithFood | null>(null)
  const [goalOpen, setGoalOpen] = useState(false)
  const { total, unknownCount } = daySummary(items)
  const isToday = date === today
  // Ziel 0 kcal heißt „kein Ziel“ (wie im Ring): dann gibt es nur „Ziel festlegen“ im Ring
  const hasGoal = Math.round(goal?.kcal ?? 0) > 0
  const daysWithEntries = [...new Set(allEntries.map((e) => e.date))]

  return (
    <>
      <WeekStrip className="mx-4 mb-2" selected={date} today={today} marked={daysWithEntries} onSelect={onDate} />

      <div className="mx-5 mb-3 flex min-h-11 items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-body font-semibold">{dayLabel(date, today)}</p>
          <p className="text-footnote text-label-2">{formatDateDe(date)}</p>
        </div>
        {!isToday ? (
          <Button variant="gray" onClick={() => onDate(today)}>
            Heute
          </Button>
        ) : null}
      </div>

      {note ? (
        <div className="mb-3">
          <Notice tone="success">{note}</Notice>
        </div>
      ) : null}

      <SummaryCard
        total={total}
        goal={goal}
        unknownCount={unknownCount}
        emptyHint={items.length > 0 ? undefined : isToday ? 'Heute noch nichts gegessen' : 'Für diesen Tag ist nichts eingetragen'}
        onSetGoal={() => setGoalOpen(true)}
      />

      <div className="mx-4 mt-3">
        <Button fullWidth size="large" onClick={() => setAddingDate(date)}>
          <PlusIcon width={20} height={20} />
          Essen hinzufügen
        </Button>
      </div>

      {/* Ohne Einträge und ohne Ziel gäbe es nur eine Überschrift ohne Inhalt */}
      {items.length > 0 || hasGoal ? (
        <SectionHeader
          action={
            hasGoal ? (
              <Button variant="text" className="-mr-3 px-3" onClick={() => setGoalOpen(true)}>
                Ziel ändern
              </Button>
            ) : undefined
          }
        >
          {isToday ? 'Heute gegessen' : `Gegessen am ${formatDayMonthDe(date, today)}`}
        </SectionHeader>
      ) : null}
      {items.length > 0 ? (
        <ListGroup footer="Tippen zum Ändern oder Löschen">
          {items.map((item) => {
            const { entry, food } = item
            return food ? (
              <ListRow
                key={entry.id}
                leading={<Avatar name={food.name} />}
                title={food.name}
                subtitle={entryAmountText(entry)}
                value={formatUnit(entryNutrition(food, entry.amountG).kcal, 'kcal')}
                onClick={() => setEditing(item)}
              />
            ) : (
              <ListRow
                key={entry.id}
                leading={<Avatar>?</Avatar>}
                title="Unbekanntes Lebensmittel"
                subtitle={`${entryAmountText(entry)} · zählt nicht mit`}
                value="–"
                onClick={() => setEditing(item)}
              />
            )
          })}
        </ListGroup>
      ) : null}

      <ListGroup className="mt-6">
        <ListRow title="Lebensmittel verwalten" onClick={onManage} />
      </ListGroup>

      <AddEntrySheet
        open={addingDate !== null}
        date={addingDate ?? date}
        foods={foods}
        allEntries={allEntries}
        onClose={() => setAddingDate(null)}
        onSaved={reload}
        onAdded={(addedDate) => onNote(addedDate !== date ? `Eintrag für ${formatDayMonthDe(addedDate, today)} gespeichert.` : null)}
      />
      <EditEntrySheet item={editing} onClose={() => setEditing(null)} onSaved={reload} />
      <GoalSheet open={goalOpen} goal={goal} onClose={() => setGoalOpen(false)} onSaved={reload} />
    </>
  )
}
