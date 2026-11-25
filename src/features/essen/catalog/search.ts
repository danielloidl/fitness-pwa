import type { Food } from '../../../types'
import { normalize } from './normalize'

/** Ein Eintrag der eingebauten Lebensmittelliste; alle Nährwerte gelten pro 100 g. */
export interface CatalogItem {
  name: string
  kcal: number
  protein: number
  carbs: number
  fat: number
}

export const DEFAULT_LIMIT = 50

interface Prepared<T> {
  item: T
  /** Normalisierter Name, mit je einem Leerzeichen davor und dahinter (Wortgrenzen sind damit einfach zu finden). */
  key: string
  /** Normalisierter Name ohne Leerzeichen („Hafer Flocken“ → „haferflocken“). */
  compact: string
  index: number
}

function prepareOne<T extends { name: string }>(item: T, index: number): Prepared<T> {
  const n = normalize(item.name)
  return { item, key: ` ${n} `, compact: n.replace(/ /g, ''), index }
}

const preparedCache = new WeakMap<readonly unknown[], Prepared<unknown>[]>()

/** Normalisierte Namen einmalig je Liste berechnen (zwischengespeichert an der Listen-Instanz; die Liste darf danach nicht verändert werden). */
function prepare<T extends { name: string }>(items: readonly T[], cache: boolean): Prepared<T>[] {
  if (!cache) return items.map(prepareOne)
  let prepared = preparedCache.get(items) as Prepared<T>[] | undefined
  if (!prepared) {
    prepared = items.map(prepareOne)
    preparedCache.set(items, prepared)
  }
  return prepared
}

/** Suchwörter eines Suchtexts (normalisiert); leer bei leerer oder nur aus Leerzeichen/Zeichen bestehender Eingabe. */
export function searchTokens(query: string): string[] {
  const q = normalize(query)
  return q === '' ? [] : q.split(' ')
}

/**
 * Güte eines Suchworts im Namen (kleiner = besser), -1 = kein Treffer:
 * 0 ganzes Wort am Namensanfang, 1 Wortanfang am Namensanfang (auch „haferflocken“ in „Hafer Flocken“),
 * 2 ganzes Wort später im Namen, 3 Wortanfang später, 4 Teilstring mitten im Wort, 5 nur ohne Leerzeichen gefunden.
 */
function tokenScore(p: { key: string; compact: string }, t: string): number {
  if (p.key.startsWith(` ${t} `)) return 0
  if (p.key.startsWith(` ${t}`) || p.compact.startsWith(t)) return 1
  if (p.key.includes(` ${t} `)) return 2
  if (p.key.includes(` ${t}`)) return 3
  if (p.key.includes(t)) return 4
  if (p.compact.includes(t)) return 5
  return -1
}

/**
 * Alle Treffer, bestes zuerst: jedes Suchwort muss als Teilstring im Namen vorkommen. Ranking: kleinere Summe der
 * Wortgüten zuerst (siehe tokenScore: Namensanfang vor später, ganzes Wort vor Wortanfang vor Teilstring), dann kürzerer
 * Name, dann ursprüngliche Reihenfolge (stabil). Beispiel „apfel“: „Apfel roh“, „Apfelmus“, dann „Quarkauflauf mit Apfel“,
 * zuletzt „Bratapfel“.
 */
function rank<T extends { name: string }>(tokens: string[], items: readonly T[], cache = true): T[] {
  if (tokens.length === 0) return []
  const hits: { item: T; score: number; len: number; index: number }[] = []
  for (const p of prepare(items, cache)) {
    let score = 0
    for (const t of tokens) {
      const g = tokenScore(p, t)
      if (g < 0) {
        score = -1
        break
      }
      score += g
    }
    if (score >= 0) hits.push({ item: p.item, score, len: p.key.length, index: p.index })
  }
  hits.sort((a, b) => a.score - b.score || a.len - b.len || a.index - b.index)
  return hits.map((h) => h.item)
}

/**
 * Sucht im Katalog. Leere Eingabe → leeres Ergebnis (der Katalog wird nie komplett aufgelistet).
 * `opts.limit` begrenzt die Trefferzahl (Standard 50).
 */
export function searchCatalog(query: string, items: readonly CatalogItem[], opts: { limit?: number } = {}): CatalogItem[] {
  return rank(searchTokens(query), items).slice(0, opts.limit ?? DEFAULT_LIMIT)
}

/** Treffer der gemeinsamen Suche: eigenes Lebensmittel oder Katalogeintrag. */
export type FoodHit = { kind: 'own'; food: Food } | { kind: 'catalog'; item: CatalogItem }

/** Schlüssel „gleicher Name UND gleiche Nährwerte“ (Name ohne Rand-Leerzeichen). */
export function foodKey(f: CatalogItem): string {
  return JSON.stringify([f.name.trim(), f.kcal, f.protein, f.carbs, f.fat])
}

/**
 * Gemeinsame Suche: eigene Lebensmittel stehen vor Katalogtreffern. Leere Eingabe → nur die eigenen Lebensmittel,
 * alphabetisch (wie getAllFoods). Ein Katalogeintrag mit gleichem Namen UND gleichen Nährwerten wie ein eigenes
 * Lebensmittel wird nicht doppelt gezeigt. `opts.limit` gilt für die Katalogtreffer (nach dem Entfernen von Doppelten).
 */
export function searchFoods(
  query: string,
  ownFoods: readonly Food[],
  catalogItems: readonly CatalogItem[],
  opts: { limit?: number } = {},
): FoodHit[] {
  const tokens = searchTokens(query)
  if (tokens.length === 0) {
    return [...ownFoods].sort((a, b) => a.name.localeCompare(b.name, 'de')).map((food) => ({ kind: 'own', food }))
  }
  const own = rank(tokens, ownFoods, false) // kleine, veränderliche Liste: nicht zwischenspeichern
  const ownKeys = new Set(ownFoods.map(foodKey))
  const catalog = rank(tokens, catalogItems)
    .filter((item) => !ownKeys.has(foodKey(item)))
    .slice(0, opts.limit ?? DEFAULT_LIMIT)
  return [...own.map((food): FoodHit => ({ kind: 'own', food })), ...catalog.map((item): FoodHit => ({ kind: 'catalog', item }))]
}
