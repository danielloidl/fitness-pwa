import { MAX_NUTRIENT } from '../forms'
import type { CatalogItem } from './search'

/** Verständlicher Fehler beim Laden der eingebauten Liste (immer dieser Typ, nie ein unbekannter Wurf). */
export class CatalogLoadError extends Error {
  constructor(options?: { cause?: unknown }) {
    super('Die Lebensmittelliste konnte nicht geladen werden. Du kannst trotzdem eigene Lebensmittel nutzen.', options)
    this.name = 'CatalogLoadError'
  }
}

/**
 * ANNAHME, nicht aus der BLS-Dokumentation belegt: BLS-Schlüssel, die mit X oder Y beginnen, sind zubereitete Speisen
 * (Suppen, Saucen, Aufläufe, Beilagen, Desserts …). Die Dokumentation sagt nur, dass der erste Buchstabe die
 * Hauptlebensmittelgruppe kennzeichnet, nennt aber nicht, welche zu X und Y gehört (siehe docs/datenquelle-bls.md).
 * Das nutzt nur die Reihenfolge der Suche (K25).
 */
const PREPARED_CODE = /^[XY]/

const finiteNonNeg = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= MAX_NUTRIENT

/**
 * EINZIGE Stelle, die das Dateiformat kennt: wandelt den Inhalt der JSON-Datei in CatalogItems.
 * Aktuelles (vorläufiges) Format: Array aus Objekten { i: BLS-Schlüssel, n: Name, k: kcal, p: Eiweiß, c: Kohlenhydrate, f: Fett } je 100 g.
 * Ungültige Einträge (leerer Name, keine endliche Zahl, negativ oder über der App-Obergrenze) werden ausgelassen.
 * Ändert sich das Format (Spaltenlisten o. Ä.), wird nur diese Funktion angepasst.
 */
export function mapRawCatalog(raw: unknown): CatalogItem[] {
  if (!Array.isArray(raw)) throw new TypeError('Katalog hat nicht die erwartete Form (Liste).')
  const items: CatalogItem[] = []
  for (const row of raw as unknown[]) {
    if (typeof row !== 'object' || row === null) continue
    const { i, n, k, p, c, f } = row as Record<string, unknown>
    if (typeof n !== 'string' || n.trim() === '') continue
    if (!finiteNonNeg(k) || !finiteNonNeg(p) || !finiteNonNeg(c) || !finiteNonNeg(f)) continue
    const item: CatalogItem = { name: n.trim(), kcal: k, protein: p, carbs: c, fat: f }
    if (typeof i === 'string' && PREPARED_CODE.test(i)) item.dish = true
    items.push(item)
  }
  return items
}

export type CatalogImporter = () => Promise<unknown>

/**
 * Lader mit Zwischenspeicher: der Import läuft erst beim ersten Aufruf; derselbe Aufruf (auch gleichzeitig) lädt nie
 * zweimal. Schlägt das Laden fehl, wird der Zwischenspeicher geleert und ein weiterer Aufruf versucht es neu.
 */
export type CatalogLoader = (() => Promise<CatalogItem[]>) & { reset: () => void }

export function createCatalogLoader(importer: CatalogImporter): CatalogLoader {
  let cached: Promise<CatalogItem[]> | null = null
  const load = () => {
    if (!cached) {
      const attempt = (async () => {
        try {
          const mod = await importer()
          const raw = mod !== null && typeof mod === 'object' && 'default' in mod ? (mod as { default: unknown }).default : mod
          return mapRawCatalog(raw)
        } catch (e) {
          throw e instanceof CatalogLoadError ? e : new CatalogLoadError({ cause: e })
        }
      })()
      cached = attempt
      attempt.catch(() => {
        if (cached === attempt) cached = null
      })
    }
    return cached
  }
  /** Zwischenspeicher leeren (für Tests). */
  load.reset = () => {
    cached = null
  }
  return load
}
