import { useCallback, useEffect, useState } from 'react'
import {
  deleteBodyWeight,
  getAllBodyWeights,
  InvalidDateError,
  todayDateString,
  upsertBodyWeightByDate,
  ValidationError,
} from '../../db'
import type { BodyWeight } from '../../types'
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  formatUnit,
  LineChart,
  ListGroup,
  ListRow,
  Notice,
  NumberField,
  Page,
  parseDecimal,
  PlusIcon,
  ScaleIcon,
  SectionHeader,
  Sheet,
  TextField,
} from '../../ui'
import {
  buildChartData,
  changeToPreviousWeek,
  formatDateFull,
  formatDateShort,
  latestEntry,
  parseWeight,
  sortNewestFirst,
  weightToInput,
} from './gewichtLogik'

function errorText(e: unknown): string {
  if (e instanceof InvalidDateError) return 'Bitte ein gültiges Datum wählen.'
  if (e instanceof ValidationError) return 'Das Gewicht muss eine Zahl größer als 0 sein.'
  return 'Das hat leider nicht geklappt. Bitte versuche es noch einmal.'
}

/** Sheet-Zustand: neuer Eintrag (editing = undefined) oder bestehenden ändern. */
interface SheetState {
  editing?: BodyWeight
  date: string
  value: string
  /** true, sobald der Nutzer das kg-Feld selbst bearbeitet hat (dann nie still überschreiben). */
  edited?: boolean
}

/** „+0,3 kg zur Vorwoche“; Zu- oder Abnahme wird nicht bewertet (keine Warn- oder Erfolgsfarbe). */
function changeText(change: number): string {
  if (change === 0) return 'Unverändert zur Vorwoche'
  return `${change > 0 ? '+' : '−'}${formatUnit(Math.abs(change), 'kg')} zur Vorwoche`
}

export default function GewichtPage() {
  const [entries, setEntries] = useState<BodyWeight[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [sheet, setSheet] = useState<SheetState | null>(null)
  const [fieldError, setFieldError] = useState<string>()
  const [saveError, setSaveError] = useState<string>()
  const [confirmDelete, setConfirmDelete] = useState(false)

  const reload = useCallback(async () => {
    try {
      setEntries(await getAllBodyWeights())
      setLoadError(false)
    } catch {
      setLoadError(true)
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Daten einmalig aus IndexedDB laden
    void reload()
  }, [reload])

  const list = entries ?? []
  const last = latestEntry(list)
  const change = changeToPreviousWeek(list)
  const byDate = (date: string) => list.find((x) => x.date === date)

  function openNew() {
    const date = todayDateString()
    const prefill = byDate(date) ?? last
    setFieldError(undefined)
    setSaveError(undefined)
    setSheet({ date, value: prefill ? weightToInput(prefill.kg) : '' })
  }

  function openEdit(entry: BodyWeight) {
    setFieldError(undefined)
    setSaveError(undefined)
    setSheet({ editing: entry, date: entry.date, value: weightToInput(entry.kg) })
  }

  function closeSheet() {
    setSheet(null)
    setConfirmDelete(false)
  }

  function changeDate(date: string) {
    setSheet((s) => {
      if (!s) return s
      const existing = byDate(date)
      return { ...s, date, value: existing && !s.edited ? weightToInput(existing.kg) : s.value }
    })
    setFieldError(undefined)
    setSaveError(undefined)
  }

  async function save() {
    if (!sheet) return
    const parsed = parseWeight(sheet.value, parseDecimal)
    if (!parsed.ok) {
      setFieldError(parsed.error)
      return
    }
    if (sheet.date === '') {
      setSaveError('Bitte ein Datum wählen.')
      return
    }
    try {
      await upsertBodyWeightByDate(sheet.date, parsed.kg)
      closeSheet()
      await reload()
    } catch (e) {
      setSaveError(errorText(e))
    }
  }

  async function remove() {
    const target = sheet?.editing
    if (!target) return
    try {
      await deleteBodyWeight(target.id)
      closeSheet()
      await reload()
    } catch (e) {
      setConfirmDelete(false)
      setSaveError(errorText(e))
    }
  }

  const replacing = sheet && !sheet.editing ? byDate(sheet.date) : undefined

  return (
    <Page title="Gewicht">
      {loadError ? (
        <EmptyState
          tone="error"
          icon={<ScaleIcon width={56} height={56} />}
          title="Gewicht konnte nicht geladen werden"
          text="Bitte versuche es noch einmal."
          actionLabel="Erneut laden"
          onAction={() => void reload()}
        />
      ) : entries === null ? (
        <p className="px-4 text-callout text-label-2" role="status">
          Lädt …
        </p>
      ) : list.length === 0 ? (
        <EmptyState
          icon={<ScaleIcon width={56} height={56} />}
          title="Noch kein Gewicht eingetragen"
          text="Trage dein Gewicht ein, um den Verlauf zu sehen."
          actionLabel="Gewicht eintragen"
          onAction={openNew}
        />
      ) : (
        <>
          {last ? (
            <Card hero className="mx-4 flex flex-col items-center text-center" data-testid="current-weight">
              <p className="text-footnote text-label-2">Aktuelles Gewicht</p>
              <p className="font-rounded text-display">{formatUnit(last.kg, 'kg')}</p>
              <p className="mt-1 text-footnote text-label-2">Letzter Eintrag am {formatDateShort(last.date)}</p>
              {change !== undefined ? (
                <p className="mt-2">
                  <Badge tone="run">{changeText(change)}</Badge>
                </p>
              ) : null}
            </Card>
          ) : null}
          <div className="mx-4 mt-3">
            <LineChart
              data={buildChartData(list)}
              unit="kg"
              label="Körpergewicht"
              emptyText="Für den Verlauf braucht es mindestens zwei Einträge."
              area
            />
          </div>
          <div className="mx-4 mt-3">
            <Button fullWidth size="large" onClick={openNew}>
              <PlusIcon width={20} height={20} />
              Gewicht eintragen
            </Button>
          </div>
          <SectionHeader>Einträge</SectionHeader>
          <ListGroup footer="Tippen zum Ändern oder Löschen">
            {sortNewestFirst(list).map((x) => (
              <ListRow key={x.id} title={formatDateFull(x.date)} value={formatUnit(x.kg, 'kg')} onClick={() => openEdit(x)} />
            ))}
          </ListGroup>
        </>
      )}

      <Sheet open={sheet !== null} onClose={closeSheet} title={sheet?.editing ? 'Eintrag ändern' : 'Gewicht eintragen'}>
        {sheet ? (
          <>
            <TextField label="Datum" type="date" value={sheet.date} disabled={Boolean(sheet.editing)} onChange={changeDate} />
            {replacing ? (
              <div className="-mx-4 mb-3">
                <Notice tone="info">
                  Für den {formatDateFull(replacing.date)} gibt es schon einen Eintrag ({formatUnit(replacing.kg, 'kg')}).
                  Speichern ersetzt ihn.
                </Notice>
              </div>
            ) : null}
            <NumberField
              label="Gewicht"
              unit="kg"
              value={sheet.value}
              onChange={(v) => {
                setSheet({ ...sheet, value: v, edited: true })
                setFieldError(undefined)
              }}
              error={fieldError}
              placeholder="z. B. 82,4"
            />
            {saveError ? (
              <div className="-mx-4 mb-3">
                <Notice tone="error">{saveError}</Notice>
              </div>
            ) : null}
            <Button fullWidth size="large" onClick={() => void save()}>
              {replacing ? 'Ersetzen' : 'Speichern'}
            </Button>
            {sheet.editing ? (
              <Button className="mt-3" fullWidth variant="destructive" onClick={() => setConfirmDelete(true)}>
                Eintrag löschen
              </Button>
            ) : null}
          </>
        ) : null}
      </Sheet>

      <ConfirmDialog
        open={confirmDelete}
        title="Eintrag löschen?"
        message={
          sheet?.editing
            ? `${formatUnit(sheet.editing.kg, 'kg')} vom ${formatDateFull(sheet.editing.date)} wird gelöscht. Das kann nicht rückgängig gemacht werden.`
            : undefined
        }
        confirmLabel="Löschen"
        destructive
        onConfirm={() => void remove()}
        onCancel={() => setConfirmDelete(false)}
      />
    </Page>
  )
}
