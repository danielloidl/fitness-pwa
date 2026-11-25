import { ValidationError, addFood, deleteFood, getAllFoods } from '../../../db'
import { foodKey } from './search'
import type { CatalogItem } from './search'

/** Übernahme eines Katalogeintrags schlug fehl; `message` ist deutsch und für Nutzer gedacht. */
export class FoodTakeoverError extends Error {
  constructor(item: CatalogItem, options?: { cause?: unknown }) {
    const detail = options?.cause instanceof ValidationError ? ` (${options.cause.message})` : ''
    super(`„${item.name}“ konnte nicht als Lebensmittel übernommen werden${detail}. Bitte versuche es noch einmal.`, options)
    this.name = 'FoodTakeoverError'
  }
}

/** Ergebnis der Übernahme: id des Lebensmittels und ob es dabei NEU angelegt wurde (sonst war es schon vorhanden). */
export interface EnsuredFood {
  id: number
  created: boolean
}

const inflight = new Map<string, Promise<EnsuredFood>>()

/**
 * Liefert die id eines Lebensmittels zum Katalogeintrag (`created: false`, wenn schon eines mit gleichem Namen UND
 * gleichen Nährwerten existiert, sonst wird es über die Repository-Funktion neu angelegt und `created` ist true). Gleichzeitige Aufrufe für denselben Eintrag teilen sich
 * ein Promise (kein Doppelanlegen beim Doppeltippen).
 */
export function ensureFoodFromCatalog(item: CatalogItem): Promise<EnsuredFood> {
  const key = foodKey(item)
  const running = inflight.get(key)
  if (running) return running
  const run = (async () => {
    try {
      const wanted = foodKey(item)
      const existing = (await getAllFoods()).find((f) => foodKey(f) === wanted)
      if (existing) return { id: existing.id, created: false }
      const id = await addFood({ name: item.name.trim(), kcal: item.kcal, protein: item.protein, carbs: item.carbs, fat: item.fat })
      return { id, created: true }
    } catch (e) {
      throw new FoodTakeoverError(item, { cause: e })
    } finally {
      inflight.delete(key)
    }
  })()
  inflight.set(key, run)
  return run
}

/**
 * Räumt ein eben neu übernommenes Lebensmittel wieder auf (z. B. weil der Essenseintrag danach nicht gespeichert werden konnte).
 * Nur wenn es noch von keinem Eintrag verwendet wird (deleteFood prüft das atomar); Fehler dabei bleiben still,
 * der eigentliche Fehler wird vom Aufrufer gemeldet.
 */
export async function removeFoodIfUnused(id: number): Promise<void> {
  try {
    await deleteFood(id)
  } catch {
    // bewusst still
  }
}
