import { useEffect, useId, useRef, useState } from 'react'
import { addFoodEntry, deleteFoodEntry, updateFoodEntry } from '../../db'
import { Button, ConfirmDialog, ListGroup, ListRow, Notice, NumberField, SearchIcon, Sheet, TextField, formatUnit, formatValue } from '../../ui'
import type { Food, FoodEntry, FoodEntryWithFood } from '../../types'
import { errorMessage, toInput, validateAmount } from './forms'
import { FoodSheet } from './FoodSheet'
import { DEFAULT_LIMIT, FoodTakeoverError, ensureFoodFromCatalog, removeFoodIfUnused, searchFoods, searchTokens, useCatalog } from './catalog'
import type { CatalogItem } from './catalog'
import { entryNutrition, formatDateShortDe, lastAmountFor } from './nutrition'

/** Zeitstempel in ms (als Funktion außerhalb der Komponenten, damit er nie beim Rendern ausgewertet wird). */
function nowMs(): number {
  return Date.now()
}

/** „372 kcal · E 13,5 g · KH 58,7 g · F 7 g“ – Werte pro 100 g. */
export function per100Text(food: Pick<Food, 'kcal' | 'protein' | 'carbs' | 'fat'>): string {
  return `pro 100 g: ${formatUnit(food.kcal, 'kcal')} · E ${formatValue(food.protein)} · KH ${formatValue(food.carbs)} · F ${formatValue(food.fat)}`
}

function Preview({ food, amountText }: { food: Pick<Food, 'kcal' | 'protein' | 'carbs' | 'fat'>; amountText: string }) {
  const r = validateAmount(amountText)
  if ('error' in r) return null
  const n = entryNutrition(food, r.value)
  return (
    <p className="mb-3 px-1 text-footnote text-label-2" data-testid="entry-preview">
      {formatUnit(n.kcal, 'kcal')} · Eiweiß {formatUnit(n.protein, 'g')} · Kohlenhydrate {formatUnit(n.carbs, 'g')} · Fett {formatUnit(n.fat, 'g')}
    </p>
  )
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
  const selected: Pick<Food, 'name' | 'kcal' | 'protein' | 'carbs' | 'fat'> | undefined =
    selection?.kind === 'catalog' ? selection.item : selectedFood

  const chooseOwn = (food: Food) => {
    setSelection({ kind: 'own', id: food.id })
    const last = lastAmountFor(food.id, allEntries)
    setAmount(last !== undefined ? toInput(last) : '')
    setError(undefined)
  }
  const chooseCatalog = (item: CatalogItem) => {
    setSelection({ kind: 'catalog', item })
    setAmount('')
    setError(undefined)
  }

  const save = async () => {
    if (!selection || !selected || saving.current) return
    const r = validateAmount(amount)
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
      await addFoodEntry({ date, foodId, amountG: r.value, createdAt: nowMs() })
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
            <ListRow key={f.id} title={f.name} titleLines={2} subtitle={per100Text(f)} onClick={() => chooseOwn(f)} />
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
            <ListRow key={`${i}-${item.name}`} title={item.name} titleLines={2} subtitle={per100Text(item)} onClick={() => chooseCatalog(item)} />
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

      {selected ? (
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
          <NumberField label="Menge" unit="g" value={amount} onChange={setAmount} error={error} autoFocus placeholder="z. B. 150" />
          <Preview food={selected} amountText={amount} />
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
  const [amount, setAmount] = useState(toInput(entry.amountG))
  const [error, setError] = useState<string | undefined>()
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const save = async () => {
    const r = validateAmount(amount)
    if ('error' in r) {
      setError(r.error)
      return
    }
    setError(undefined)
    setBusy(true)
    try {
      const changed = await updateFoodEntry(entry.id, { amountG: r.value })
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
      <NumberField label="Menge" unit="g" value={amount} onChange={setAmount} error={error} />
      {food ? <Preview food={food} amountText={amount} /> : null}
      <Button type="submit" fullWidth size="large" disabled={busy}>
        Speichern
      </Button>
      <Button variant="destructive" fullWidth className="mt-3" disabled={busy} onClick={() => setConfirmDelete(true)}>
        Eintrag löschen
      </Button>
      <ConfirmDialog
        open={confirmDelete}
        title="Eintrag löschen?"
        message={food ? `${food.name}, ${formatUnit(entry.amountG, 'g')}` : undefined}
        confirmLabel="Löschen"
        destructive
        onConfirm={() => void remove()}
        onCancel={() => setConfirmDelete(false)}
      />
    </form>
  )
}
