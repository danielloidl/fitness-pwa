import type { Food } from '../../../types'
import { STANDARDSORTE, dishMarkers, isDish } from './gerichte'
import { orderFoodsByUsage } from './usage'
import type { UsageEntry } from './usage'
import { normalize } from './normalize'
import { MAX_FORM_WORDS, expandTerm } from './synonyme'
import type { Expansion } from './synonyme'

/** Ein Eintrag der eingebauten Lebensmittelliste; alle Nährwerte gelten pro 100 g. */
export interface CatalogItem {
  name: string
  kcal: number
  protein: number
  carbs: number
  fat: number
  /** Zubereitete Speise laut BLS-Schlüssel (siehe loader.ts); zählt nur für die Reihenfolge. */
  dish?: true
}

export const DEFAULT_LIMIT = 50

interface Prepared<T> {
  item: T
  /** Normalisierter Name, mit je einem Leerzeichen davor und dahinter (Wortgrenzen sind damit einfach zu finden). */
  key: string
  /** Normalisierter Name ohne Leerzeichen („Hafer Flocken“ → „haferflocken“). */
  compact: string
  index: number
  /** Hinweise auf ein zusammengesetztes Gericht (siehe gerichte.ts). */
  markers: string[]
  /** Der Name enthält das Wort „roh“. */
  raw: boolean
  /** Erstes Wort des Namens (für das Grundwort einer Zusammensetzung: „Speisequark“ ist ein Quark). */
  first: string
  /** Wörter, die per Bindestrich ein folgendes näher bestimmen („Sahne-Eclairs“ sind Eclairs, keine Sahne). */
  modifiers: ReadonlySet<string>
}

function prepareOne<T extends { name: string }>(item: T, index: number, catalog: boolean): Prepared<T> {
  const name = item.name
  const n = normalize(name)
  const key = ` ${n} `
  // nur Katalognamen: eigene Lebensmittel werden nie abgewertet
  const modifiers = new Set(!catalog ? [] : Array.from(name.matchAll(/(\p{L}+)-(?=\p{L})/gu), (m) => normalize(m[1]!)))
  const first = n.split(' ')[0]!
  return { item, key, compact: n.replace(/ /g, ''), index, markers: dishMarkers(name), raw: key.includes(' roh '), first, modifiers }
}

const preparedCache = new WeakMap<readonly unknown[], Prepared<unknown>[]>()

/** Normalisierte Namen einmalig je Katalogliste berechnen (zwischengespeichert an der Listen-Instanz; die Liste darf danach nicht verändert werden). */
function prepare<T extends { name: string }>(items: readonly T[], catalog: boolean): Prepared<T>[] {
  if (!catalog) return items.map((item, i) => prepareOne(item, i, false))
  let prepared = preparedCache.get(items) as Prepared<T>[] | undefined
  if (!prepared) {
    prepared = items.map((item, i) => prepareOne(item, i, true))
    preparedCache.set(items, prepared)
  }
  return prepared
}

/** Suchwörter eines Suchtexts (normalisiert); leer bei leerer oder nur aus Leerzeichen/Zeichen bestehender Eingabe. */
export function searchTokens(query: string): string[] {
  const q = normalize(query)
  return q === '' ? [] : q.split(' ')
}

/** Ab dieser Länge zählt ein Suchwort als Grundwort; darunter wäre es meist Zufall („ei“ in „Brei“). */
const MIN_HEAD_LENGTH = 4
/** So viele Buchstaben muss das Bestimmungswort davor mindestens haben („Speise|quark“, „Schlag|sahne“). */
const MIN_MODIFIER_LENGTH = 4
/** Güte eines Grundworts am Namensanfang: hinter dem Wort selbst, vor „Wort ist nur Bestimmungswort“. */
const HEAD_SCORE = 0.5

/** Das erste Wort ist eine Zusammensetzung mit `t` als Grundwort (auch Mehrzahl): es ist eine Art von `t`. */
function isHead(first: string, t: string): boolean {
  if (t.length < MIN_HEAD_LENGTH || t.includes(' ')) return false
  return ['', 'n', 'e', 'en'].some((e) => first.endsWith(t + e) && first.length - t.length - e.length >= MIN_MODIFIER_LENGTH)
}

/**
 * Güte eines Suchworts im Namen (kleiner = besser), -1 = kein Treffer:
 * 0 ganzes Wort am Namensanfang, 0,5 Grundwort des ersten Worts („quark“ in „Speisequark“), 1 Wortanfang am
 * Namensanfang (auch „haferflocken“ in „Hafer Flocken“) oder Bestimmungswort mit Bindestrich („Sahne-Eclairs“),
 * 2 ganzes Wort später im Namen, 3 Wortanfang später (auch mit Bindestrich), 4 Teilstring mitten im Wort,
 * 5 nur ohne Leerzeichen gefunden. 0,5 gibt es nur mit `head` (siehe namesBasicProduct).
 */
function tokenScore(p: Pick<Prepared<unknown>, 'key' | 'compact' | 'first' | 'modifiers'>, t: string, head = false): number {
  if (p.key.startsWith(` ${t} `)) return p.modifiers.has(t) ? 1 : 0
  if (head && isHead(p.first, t)) return HEAD_SCORE
  if (p.key.startsWith(` ${t}`) || p.compact.startsWith(t)) return 1
  if (p.key.includes(` ${t} `)) return p.modifiers.has(t) ? 3 : 2
  if (p.key.includes(` ${t}`)) return 3
  if (p.key.includes(t)) return 4
  if (p.compact.includes(t)) return 5
  return -1
}

/** Zubereitete Speise laut BLS-Schlüssel (siehe loader.ts). */
const isPrepared = (item: unknown) => (item as { dish?: true }).dish === true

/** So viele Grundprodukte mit dem Wort mitten im Namen („Rind Filet“, „Mais Mehl“) heißen: die Liste benennt damit selbst. */
const MIN_NAMED = 3

/**
 * Benennt die Liste ein Grundprodukt mit dem Wort selbst? Ja, wenn eines damit beginnt („Apfel roh“, „Wein alkoholfrei“)
 * oder mindestens MIN_NAMED es als eigenes Wort führen; dann ist dieses gemeint. Nein bei Wörtern wie „Quark“ oder
 * „Sahne“, für die nur Sorten in der Liste stehen („Speisequark“, „Schlagsahne“): dann zählt das Grundwort einer
 * Zusammensetzung, damit die Sorten vor Gerichten wie „Quarkremoulade“ stehen.
 */
function namesBasicProduct(prepared: readonly Prepared<unknown>[], t: string): boolean {
  const word = ` ${t} `
  let named = 0
  for (const p of prepared) {
    if (!p.key.includes(word) || p.modifiers.has(t) || p.markers.length > 0 || isPrepared(p.item)) continue
    if (p.key.startsWith(word) || ++named >= MIN_NAMED) return true
  }
  return false
}

/** Ein Suchwort (oder eine österreichische Wortfolge) mit allen Schreibweisen, die für es zählen. */
interface Term {
  text: string
  expansion: Expansion | null
  /** Für das getippte Wort zählt auch das Grundwort einer Zusammensetzung (nur Katalog). */
  head?: boolean
}

/**
 * Strafe für das österreichische Wort selbst, wenn es nur als Wortteil im Namen steht („obers“ in „Oberschale“,
 * „germ“ in „Magermilchpulver“): solche Treffer stehen hinter allen Treffern der deutschen Entsprechung (Güte 0–5).
 */
const NOISE_PENALTY = 6
/** Unvollständige Treffer brauchen mindestens ein passendes Suchwort mit so vielen Zeichen (sonst Flut durch „tb“, „e“). */
export const MIN_PARTIAL_LENGTH = 3
/** Ab so vielen Treffern mit ALLEN Suchwörtern gilt die Suche als gelungen; unvollständige werden dann nicht angehängt. */
export const ENOUGH_FULL_HITS = 5

/**
 * Abzug auf die Güte für zusammengesetzte Gerichte. 3 ist so groß, dass ein Grundprodukt mit dem Begriff später im Namen
 * („Rind Hackfleisch, roh“, Güte 2) vor einem Gericht steht, das mit ihm beginnt („Hackfleisch-Kohlpudding“, 0 + 3).
 */
const DISH_PENALTY = 3

/** Suchwörter zu Termen bündeln; österreichische Wortfolgen („rote rüben“) werden ein Term. */
function toTerms(tokens: string[]): Term[] {
  const terms: Term[] = []
  for (let i = 0; i < tokens.length; ) {
    let size = 1
    let expansion: Expansion | null = null
    for (let n = Math.min(MAX_FORM_WORDS, tokens.length - i); n >= 1; n--) {
      expansion = expandTerm(tokens.slice(i, i + n).join(' '))
      if (expansion) {
        size = n
        break
      }
    }
    const text = tokens.slice(i, i + size).join(' ')
    const standard = Object.hasOwn(STANDARDSORTE, text) ? STANDARDSORTE[text] : undefined
    if (!expansion && standard) expansion = { kind: 'compound', terms: [{ term: standard, penalty: 0 }], stems: [] }
    terms.push({ text, expansion })
    i += size
  }
  return terms
}

/** Beste Güte eines Terms im Namen (Wort selbst oder deutsche Entsprechung), -1 = kein Treffer. */
function termScore(p: Parameters<typeof tokenScore>[0], term: Term): number {
  let best = tokenScore(p, term.text, term.head)
  if (!term.expansion) return best
  if (term.expansion.kind === 'word' && best >= 0 && best !== 0 && best !== 2) best += NOISE_PENALTY
  for (const { term: t, penalty } of term.expansion.terms) {
    const g = tokenScore(p, t)
    if (g >= 0 && (best < 0 || g + penalty < best)) best = g + penalty
  }
  return best
}

/** Notbehelf für Zusammensetzungen: der Name enthält wenigstens den deutschen Stamm an einem Wortanfang. */
function stemScore(p: Parameters<typeof tokenScore>[0], term: Term): number {
  for (const [i, t] of (term.expansion?.stems ?? []).entries()) {
    const g = tokenScore(p, t)
    if (g >= 0 && g <= 3) return g + 2 * i // frühere Stämme sind das Grundprodukt
  }
  return -1
}

interface Hit<T> {
  item: T
  score: number
  /** Anzahl passender Suchwörter (nur bei unvollständigen Treffern unterschiedlich). */
  matched: number
  raw: boolean
  len: number
  index: number
}

interface Ranked<T> {
  /** Alle Suchwörter passen. */
  full: T[]
  /** Nur ein Teil passt; immer nach `full` zu zeigen. */
  partial: T[]
}

/**
 * Treffer, bestes zuerst. Vollständig: jedes Suchwort (oder seine deutsche Entsprechung, siehe synonyme.ts) kommt als
 * Teilstring im Namen vor. Ranking: kleinere Summe der Wortgüten zuerst (siehe tokenScore: Namensanfang vor später,
 * ganzes Wort vor Wortanfang vor Teilstring), Gerichte mit Abzug DISH_PENALTY; dann Grundprodukte mit „roh“, dann kürzerer Name,
 * dann ursprüngliche Reihenfolge (stabil).
 *
 * Unvollständig: bei mehreren Suchwörtern zählt auch ein Name, in dem nur manche passen, sofern darunter eines mit
 * mindestens MIN_PARTIAL_LENGTH Zeichen ist („tb topfen“ → Speisequark); mehr passende Wörter zuerst, dann das Ranking
 * wie oben. Der Aufrufer hängt sie nur an, wenn es weniger als ENOUGH_FULL_HITS vollständige Treffer gibt. Findet die
 * Suche sonst gar nichts („Topfenknödel“), zählt der erste Wortteil eines zusammengesetzten österreichischen Worts.
 *
 * `catalog: false` (eigene Lebensmittel): kein Gerichts-Abzug, keine Bindestrich-Regel und kein „roh“-Vorrang (was jemand selbst angelegt hat,
 * wird nicht abgewertet), und die veränderliche Liste wird nicht zwischengespeichert.
 */
function rank<T extends { name: string }>(tokens: string[], items: readonly T[], { catalog = true } = {}): Ranked<T> {
  if (tokens.length === 0) return { full: [], partial: [] }
  const terms = toTerms(tokens)
  const queryTerms = terms.flatMap((t) => [t.text, ...(t.expansion?.terms.map((e) => e.term) ?? [])])
  const full: Hit<T>[] = []
  const partial: Hit<T>[] = []
  const stemOnly: Hit<T>[] = []
  const prepared = prepare(items, catalog)
  if (catalog) for (const term of terms) term.head = !namesBasicProduct(prepared, term.text)
  for (const p of prepared) {
    let score = 0
    let matched = 0
    let longest = 0
    for (const term of terms) {
      const g = termScore(p, term)
      if (g < 0) continue
      score += g
      matched++
      longest = Math.max(longest, term.text.length)
    }
    // Zubereitete Speise laut Schlüssel: Abzug, außer der Name beginnt mit genau dem gesuchten Wort
    const recipe = isPrepared(p.item) && !queryTerms.includes(p.first)
    const penalty = catalog && (recipe || isDish(p.markers, queryTerms)) ? DISH_PENALTY : 0
    const hit = { item: p.item, score: score + penalty, matched, raw: catalog && p.raw && p.markers.length === 0 && !isPrepared(p.item), len: p.key.length, index: p.index }
    if (matched === terms.length) full.push(hit)
    else if (longest >= MIN_PARTIAL_LENGTH) partial.push(hit)
    else {
      const stems = terms.map((t) => stemScore(p, t)).filter((g) => g >= 0)
      if (stems.length > 0) stemOnly.push({ ...hit, score: Math.min(...stems) + penalty })
    }
  }
  const order = (a: Hit<T>, b: Hit<T>) => b.matched - a.matched || a.score - b.score || Number(b.raw) - Number(a.raw) || a.len - b.len || a.index - b.index
  full.sort(order)
  partial.sort(order)
  if (full.length === 0 && partial.length === 0) partial.push(...stemOnly.sort(order))
  return { full: full.map((h) => h.item), partial: partial.map((h) => h.item) }
}

/**
 * Sucht im Katalog. Leere Eingabe → leeres Ergebnis (der Katalog wird nie komplett aufgelistet).
 * `opts.limit` begrenzt die Trefferzahl (Standard 50).
 */
export function searchCatalog(query: string, items: readonly CatalogItem[], opts: { limit?: number } = {}): CatalogItem[] {
  const { full, partial } = rank(searchTokens(query), items)
  const hits = full.length < ENOUGH_FULL_HITS ? [...full, ...partial] : full
  return hits.slice(0, opts.limit ?? DEFAULT_LIMIT)
}

/**
 * Treffer der gemeinsamen Suche: eigenes Lebensmittel oder Katalogeintrag. `partial: true` nur, wenn nicht alle
 * Suchwörter passen (für eine Abtrennung „Weitere Treffer“ in der Oberfläche); sonst fehlt das Feld.
 */
export type FoodHit = ({ kind: 'own'; food: Food } | { kind: 'catalog'; item: CatalogItem }) & { partial?: true }

/** Schlüssel „gleicher Name UND gleiche Nährwerte“ (Name ohne Rand-Leerzeichen). */
export function foodKey(f: CatalogItem): string {
  return JSON.stringify([f.name.trim(), f.kcal, f.protein, f.carbs, f.fat])
}

/**
 * Gemeinsame Suche: eigene Lebensmittel stehen vor Katalogtreffern. Leere Eingabe → nur die eigenen Lebensmittel:
 * mit `opts.entries` zuletzt/häufig genutzte zuerst (siehe orderFoodsByUsage), sonst alphabetisch (wie getAllFoods). Ein Katalogeintrag mit gleichem Namen UND gleichen Nährwerten wie ein eigenes
 * Lebensmittel wird nicht doppelt gezeigt. `opts.limit` gilt für die Katalogtreffer (nach dem Entfernen von Doppelten).
 * Gibt es irgendwo vollständige Treffer, entfallen unvollständige EIGENE Treffer (die Oberfläche zeigt eigene zuerst,
 * sie stünden sonst über den besseren Katalogtreffern).
 */
export function searchFoods(
  query: string,
  ownFoods: readonly Food[],
  catalogItems: readonly CatalogItem[],
  opts: { limit?: number; entries?: readonly UsageEntry[] } = {},
): FoodHit[] {
  const tokens = searchTokens(query)
  if (tokens.length === 0) {
    return orderFoodsByUsage(ownFoods, opts.entries ?? []).map((food) => ({ kind: 'own', food }))
  }
  const own = rank(tokens, ownFoods, { catalog: false })
  const ownKeys = new Set(ownFoods.map(foodKey))
  const found = rank(tokens, catalogItems)
  const isNew = (item: CatalogItem) => !ownKeys.has(foodKey(item))
  const catalogFull = found.full.filter(isNew)
  const fullCount = own.full.length + catalogFull.length // erst nach dem Entfernen von Doppelten zählen
  const catalogPartial = fullCount < ENOUGH_FULL_HITS ? found.partial.filter(isNew) : []
  const limit = opts.limit ?? DEFAULT_LIMIT
  const ownHit = (food: Food): FoodHit => ({ kind: 'own', food })
  const catalogHit = (item: CatalogItem): FoodHit => ({ kind: 'catalog', item })
  return [
    ...own.full.map(ownHit),
    ...(fullCount > 0 ? [] : own.partial.map((food): FoodHit => ({ ...ownHit(food), partial: true }))),
    ...[
      ...catalogFull.map(catalogHit),
      ...catalogPartial.map((item): FoodHit => ({ ...catalogHit(item), partial: true })),
    ].slice(0, limit),
  ]
}
