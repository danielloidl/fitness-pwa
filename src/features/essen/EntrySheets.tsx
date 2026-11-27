import { useEffect, useId, useRef, useState } from 'react'
import { addFoodEntry, deleteFoodEntry, portionMatchesAmount, updateFoodEntry } from '../../db'
import { Button, ConfirmDialog, ListGroup, ListRow, Notice, SearchIcon, Sheet, TextField, formatUnit, formatValue } from '../../ui'
import type { Food, FoodEntry, FoodEntryWithFood } from '../../types'
import { errorMessage, toInput } from './forms'
import { FoodSheet } from './FoodSheet'
import { DEFAULT_LIMIT, FoodTakeoverError, ensureFoodFromCatalog, removeFoodIfUnused, searchFoods, searchTokens, useCatalog } from './catalog'
import type { CatalogItem } from './catalog'
import { formatDateShortDe } from './nutrition'
import { QuantityFields } from './QuantityFields'
import { GRAM_KEY, amountAfterSwitch, defaultAmount, entryAmountText, portionSummary, preselectedUnit, quantityFor, unitsFor } from './units'
import type { Unit } from './units'

/** Zeitstempel in ms (als Funktion außerhalb der Komponenten, damit er nie beim Rendern ausgewertet wird). */
function nowMs(): number {
  return Date.now()
}

/** „372 kcal · E 13,5 g · KH 58,7 g · F 7 g“ – Werte pro 100 g. */
export function per100Text(food: Pick<Food, 'kcal' | 'protein' | 'carbs' | 'fat'>): string {
  return `pro 100 g: ${formatUnit(food.kcal, 'kcal')} · E ${formatValue(food.protein)} · KH ${formatValue(food.carbs)} · F ${formatValue(food.fat)}`
}

/** Zweite Zeile in der Such- und Zuletzt-Liste: mit Portion „1 Stück (ca. 52 g) · 81 kcal“, sonst die Werte pro 100 g. */
function hitText(food: Parameters<typeof portionSummary>[0], foodId?: number, entries?: FoodEntry[]): string {
  return portionSummary(food, foodId, entries) ?? per100Text(food)
}

// ---------------------------------------------------------------------------
// Essen hinzufügen
// ---------------------------------------------------------------------------

interface AddEntrySheetProps {
  open: boolean
  date: string
  foods: Food[]
  allEntries: FoodEntry[]
  onClose: () => void
  onSaved: () => void
  /** Nach dem Speichern eines Eintrags (nicht beim Anlegen eines Lebensmittels), mit dem Zieltag. */
  onAdded?: (date: string) => void
}

export function AddEntrySheet({ open, ...rest }: AddEntrySheetProps) {
  return (
    <Sheet open={open} onClose={rest.onClose} title="Essen hinzufügen">
      <AddEntryForm {...rest} />
    </Sheet>
  )
}

type Selection = { kind: 'own'; id: number } | { kind: 'catalog'; item: CatalogItem }

function AddEntryForm({ date, foods, allEntries, onClose, onSaved, onAdded }: Omit<AddEntrySheetProps, 'open'>) {
  const [query, setQuery] = useState('')
  const [selection, setSelection] = useState<Selection | null>(null)
  const [amount, setAmount] = useState('')
  const [unitKey, setUnitKey] = useState(GRAM_KEY)
  const [error, setError] = useState<string | undefined>()
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [creating, setCreating] = useState(false)
  // Gerade im Sheet angelegte Lebensmittel sind sofort wählbar, auch bevor die Seite neu geladen hat
  const [created, setCreated] = useState<Food[]>([])
  const catalog = useCatalog()
  // Sperre gegen Doppeltippen: der State `busy` ist erst nach dem nächsten Rendern sichtbar
  const saving = useRef(false)
  const searchId = useId()
  const noSelection = selection === null
  // Das Sheet setzt den Fokus beim Öffnen selbst auf den Dialog; danach (nächster Tick) gehört er dem Suchfeld
  useEffect(() => {
    if (!noSelection) return
    // preventScroll: iOS soll die Seite hinter dem Sheet nicht verschieben, um das Feld sichtbar zu machen
    const t = window.setTimeout(() => document.getElementById(searchId)?.focus({ preventScroll: true }), 0)
    return () => window.clearTimeout(t)
  }, [noSelection, searchId])

  const allFoods = [...foods, ...created.filter((c) => !foods.some((f) => f.id === c.id))]
  const selectedFood = selection?.kind === 'own' ? allFoods.find((f) => f.id === selection.id) : undefined
  const selected: Pick<Food, 'name' | 'kcal' | 'protein' | 'carbs' | 'fat' | 'portions'> | undefined =
    selection?.kind === 'catalog' ? selection.item : selectedFood
  const selectedId = selection?.kind === 'own' ? selection.id : undefined
  const units = selected ? unitsFor(selected) : []
  const unit = units.find((u) => u.key === unitKey) ?? units[0]

  const startWith = (u: Unit, foodId: number | undefined) => {
    setUnitKey(u.key)
    setAmount(defaultAmount(u, foodId, allEntries))
    setError(undefined)
  }
  const chooseOwn = (food: Food) => {
    setSelection({ kind: 'own', id: food.id })
    startWith(preselectedUnit(unitsFor(food), food.id, allEntries), food.id)
  }
  const chooseCatalog = (item: CatalogItem) => {
    setSelection({ kind: 'catalog', item })
    startWith(unitsFor(item)[0]!, undefined)
  }

  const save = async () => {
    if (!selection || !unit || saving.current) return
    const r = quantityFor(unit, amount)
    if ('error' in r) {
      setError(r.error)
      return
    }
    setError(undefined)
    setProblem(null)
    saving.current = true
    setBusy(true)
    let newFoodId: number | null = null
    try {
      // Ein Katalogeintrag wird erst jetzt als Lebensmittel übernommen (Abbrechen legt nichts an)
      let foodId: number
      if (selection.kind === 'catalog') {
        const ensured = await ensureFoodFromCatalog(selection.item)
        foodId = ensured.id
        if (ensured.created) newFoodId = ensured.id
      } else {
        foodId = selection.id
      }
      await addFoodEntry({ date, foodId, ...r.value, createdAt: nowMs() })
      onSaved()
      onAdded?.(date)
      onClose()
    } catch (e) {
      // Scheitert der Eintrag nach dem Anlegen, bleibt kein verwaistes Lebensmittel zurück
      if (newFoodId !== null) await removeFoodIfUnused(newFoodId)
      setProblem(e instanceof FoodTakeoverError ? e.message : errorMessage(e))
      saving.current = false
      setBusy(false)
    }
  }

  // Nur Eingaben mit mindestens einem Buchstaben/einer Ziffer sind eine Suche (Leerzeichen/Sonderzeichen allein nicht)
  const searching = searchTokens(query).length > 0
  // Leere Eingabe liefert die eigenen Lebensmittel nach Nutzung sortiert (K25, siehe orderFoodsByUsage)
  const hits = searchFoods(query, allFoods, catalog.items, { entries: allEntries })
  const ownHits = hits.flatMap((h) => (h.kind === 'own' ? [h.food] : []))
  const catalogHits = hits.flatMap((h) => (h.kind === 'catalog' ? [h] : []))
  // Treffer, die nicht alle Suchwörter enthalten, getrennt zeigen – aber nur, wenn es auch vollständige gibt
  const hasFull = hits.some((h) => !h.partial)
  const mainHits = catalogHits.filter((h) => !(hasFull && h.partial)).map((h) => h.item)
  const moreHits = catalogHits.filter((h) => hasFull && h.partial).map((h) => h.item)

  // Ohne Suche: Benutztes unter „Zuletzt verwendet“, noch nie Benutztes darunter (bleibt so ohne Tippen erreichbar)
  const usedIds = new Set(allEntries.map((e) => e.foodId))
  const recent = searching ? [] : ownHits.filter((f) => usedIds.has(f.id))
  const others = searching ? ownHits : ownHits.filter((f) => !usedIds.has(f.id))

  // Beim Suchen trennt „Meine Lebensmittel“ nur dann etwas, wenn auch Listentreffer folgen
  const ownHeading = !searching || catalogHits.length > 0

  const ownList = (label: string, list: Food[], heading = true) =>
    list.length > 0 ? (
      <div className="-mx-4 mb-3">
        {heading ? <h3 className="mx-4 mb-1.5 text-footnote text-label-2">{label}</h3> : null}
        <ListGroup aria-label={label}>
          {list.map((f) => (
            <ListRow key={f.id} title={f.name} titleLines={2} subtitle={hitText(f, f.id, allEntries)} onClick={() => chooseOwn(f)} />
          ))}
        </ListGroup>
      </div>
    ) : null
  const catalogList = (label: string, heading: string, list: CatalogItem[]) =>
    list.length > 0 ? (
      <div className="-mx-4 mb-3">
        <h3 className="mx-4 mb-1.5 text-footnote text-label-2">{heading}</h3>
        <ListGroup aria-label={label}>
          {list.map((item, i) => (
            <ListRow key={`${i}-${item.name}`} title={item.name} titleLines={2} subtitle={hitText(item)} onClick={() => chooseCatalog(item)} />
          ))}
        </ListGroup>
      </div>
    ) : null

  return (
    <>
      <p className="mb-3 px-1 text-footnote text-label-2" data-testid="entry-target-day">
        Für {formatDateShortDe(date)}
      </p>
      {problem ? (
        <div className="-mx-4 mb-3">
          <Notice tone="error">{problem}</Notice>
        </div>
      ) : null}

      {selected && unit ? (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            void save()
          }}
        >
          <div className="-mx-4 mb-3">
            <ListGroup>
              <ListRow title={selected.name} subtitle={per100Text(selected)} value="Ändern" onClick={() => setSelection(null)} />
            </ListGroup>
          </div>
          <QuantityFields
            units={units}
            unit={unit}
            amount={amount}
            error={error}
            food={selected}
            autoFocus
            onAmount={setAmount}
            onUnit={(next) => {
              if (next.key === unit.key) return
              setUnitKey(next.key)
              setAmount(amountAfterSwitch(unit, amount, next, defaultAmount(next, selectedId, allEntries)))
              setError(undefined)
            }}
          />
          <Button type="submit" fullWidth size="large" disabled={busy}>
            Hinzufügen
          </Button>
        </form>
      ) : (
        <>
          <TextField
            label="Lebensmittel suchen"
            leadingIcon={<SearchIcon />}
            value={query}
            onChange={setQuery}
            placeholder="z. B. Apfel, Haferflocken"
            autoComplete="off"
            id={searchId}
            type="search"
            enterKeyHint="search"
          />

          {/* Dauerhaft im DOM, nur der Inhalt wechselt (Screenreader sagen Änderungen zuverlässig an) */}
          <div role="status">
            {catalog.status === 'loading' ? (
              <p className="mb-3 px-1 text-footnote text-label-2">Lebensmittelliste wird geladen …</p>
            ) : searching ? (
              <span className="sr-only">{hits.length === 1 ? '1 Treffer' : `${hits.length} Treffer`}</span>
            ) : null}
          </div>
          {catalog.status === 'error' ? (
            <div className="-mx-4 mb-3">
              <Notice tone="error">Die Lebensmittelliste konnte nicht geladen werden. Deine eigenen Lebensmittel kannst du trotzdem nutzen.</Notice>
              <div className="mx-4 mt-2">
                <Button variant="secondary" onClick={catalog.reload}>
                  Erneut laden
                </Button>
              </div>
            </div>
          ) : null}

          {!searching && recent.length === 0 ? (
            <p className="mb-3 px-1 text-footnote text-label-2">Hier stehen bald deine zuletzt verwendeten Lebensmittel.</p>
          ) : null}
          {ownList('Zuletzt verwendet', recent)}
          {ownList('Meine Lebensmittel', others, ownHeading)}
          {catalogList('Lebensmittelliste', 'Lebensmittelliste (BLS)', mainHits)}
          {catalogList('Weitere Treffer', 'Weitere Treffer', moreHits)}
          {catalogHits.length >= DEFAULT_LIMIT ? (
            <p className="mb-3 px-1 text-footnote text-label-2">Es werden die ersten {DEFAULT_LIMIT} Treffer gezeigt. Grenze die Suche ein.</p>
          ) : null}

          {searching && hits.length === 0 && catalog.status !== 'loading' ? (
            <p className="mb-3 px-1 text-callout text-label-2">Kein Lebensmittel gefunden.</p>
          ) : null}
          {!searching && ownHits.length === 0 ? (
            <p className="mb-3 px-1 text-callout text-label-2">Tippe einen Namen ein, um in der Lebensmittelliste zu suchen.</p>
          ) : null}

          <Button variant="secondary" fullWidth onClick={() => setCreating(true)}>
            Eigenes Lebensmittel anlegen
          </Button>
        </>
      )}

      <FoodSheet
        open={creating}
        initialName={query.trim()}
        onClose={() => setCreating(false)}
        onSaved={(food) => {
          setCreated((c) => [...c, food])
          onSaved() // Seite neu laden, damit das Lebensmittel auch ohne Eintrag in der Liste steht
          chooseOwn(food)
        }}
      />
    </>
  )
}

// ---------------------------------------------------------------------------
// Eintrag ändern / löschen
// ---------------------------------------------------------------------------

interface EditEntrySheetProps {
  item: FoodEntryWithFood | null
  onClose: () => void
  onSaved: () => void
}

export function EditEntrySheet({ item, onClose, onSaved }: EditEntrySheetProps) {
  return (
    <Sheet open={item !== null} onClose={onClose} title="Eintrag bearbeiten">
      {item ? <EditEntryForm key={item.entry.id} item={item} onClose={onClose} onSaved={onSaved} /> : null}
    </Sheet>
  )
}

function EditEntryForm({ item, onClose, onSaved }: { item: FoodEntryWithFood; onClose: () => void; onSaved: () => void }) {
  const { entry, food } = item
  // Wiederherstellung aus der Portion; passt sie nicht (mehr) zur Menge, gilt die Menge in g
  const stored = entry.portion && portionMatchesAmount(entry.amountG, entry.portion) ? entry.portion : undefined
  const units = unitsFor(food ?? { name: '' }, stored)
  const initialKey = stored ? stored.label.trim().toLowerCase() : GRAM_KEY
  const initialAmount = toInput(stored ? stored.count : entry.amountG)
  const [unitKey, setUnitKey] = useState(initialKey)
  const [amount, setAmount] = useState(initialAmount)
  const unit = units.find((u) => u.key === unitKey) ?? units[units.length - 1]!
  const unchanged = unit.key === initialKey && amount === initialAmount
  const [error, setError] = useState<string | undefined>()
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const changeUnit = (next: Unit) => {
    if (next.key === unit.key) return
    setUnitKey(next.key)
    setError(undefined)
    const stored = toInput(entry.amountG)
    // war nichts geändert, auf g exakt die gespeicherte Menge (sie kann auf ganze g gerundet sein)
    setAmount(next.key === GRAM_KEY && unchanged ? stored : amountAfterSwitch(unit, amount, next, stored))
  }

  const save = async () => {
    const r = quantityFor(unit, amount)
    if ('error' in r) {
      setError(r.error)
      return
    }
    setError(undefined)
    setBusy(true)
    try {
      // Unverändert: gespeicherte Menge behalten (amountG ist maßgeblich). Bei g ausdrücklich `portion: null`.
      const changes = unchanged
        ? { amountG: entry.amountG, portion: stored ?? null }
        : { amountG: r.value.amountG, portion: r.value.portion ?? null }
      const changed = await updateFoodEntry(entry.id, changes)
      if (changed === 0) {
        setProblem('Dieser Eintrag existiert nicht mehr. Die Liste wurde aktualisiert.')
        onSaved()
        setBusy(false)
        return
      }
      onSaved()
      onClose()
    } catch (e) {
      setProblem(errorMessage(e))
      setBusy(false)
    }
  }

  const remove = async () => {
    setConfirmDelete(false)
    setBusy(true)
    try {
      await deleteFoodEntry(entry.id)
      onSaved()
      onClose()
    } catch (e) {
      setProblem(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      {problem ? (
        <div className="-mx-4 mb-3">
          <Notice tone="error">{problem}</Notice>
        </div>
      ) : null}
      <div className="-mx-4 mb-3">
        <ListGroup>
          <ListRow title={food ? food.name : 'Unbekanntes Lebensmittel'} subtitle={food ? per100Text(food) : 'Dieses Lebensmittel gibt es nicht mehr.'} />
        </ListGroup>
      </div>
      <QuantityFields units={units} unit={unit} amount={amount} error={error} food={food} onAmount={setAmount} onUnit={changeUnit} />
      <Button type="submit" fullWidth size="large" disabled={busy}>
        Speichern
      </Button>
      <Button variant="destructive" fullWidth className="mt-3" disabled={busy} onClick={() => setConfirmDelete(true)}>
        Eintrag löschen
      </Button>
      <ConfirmDialog
        open={confirmDelete}
        title="Eintrag löschen?"
        message={food ? `${food.name}, ${entryAmountText(entry)}` : undefined}
        confirmLabel="Löschen"
        destructive
        onConfirm={() => void remove()}
        onCancel={() => setConfirmDelete(false)}
      />
    </form>
  )
}
