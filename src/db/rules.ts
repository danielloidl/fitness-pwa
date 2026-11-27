import { MUSCLE_GROUPS } from '../types'
import type { DailyGoal } from '../types'
import { isValidDateString } from './dates'
import { InvalidDateError, ValidationError } from './errors'

/**
 * Gemeinsame Regeltabelle: dieselben Wertebereiche gelten für die Schreib-API (add/update/upsert) und für den Import.
 * Was die App speichern kann, lässt sich dadurch auch wieder importieren.
 */

/**
 * Größte erlaubte id, eine Konstante für Import UND Schreib-API: Der Import akzeptiert ids bis 2^30, und die Repository-Funktionen
 * (add/upsert) vergeben nie eine id darüber (ValidationError, die Transaktion wird zurückgerollt). Dadurch bleibt jeder Bestand
 * exportier- und wieder importierbar, auch nach weiteren add-Aufrufen, und ein riesiger importierter Wert kann den
 * ++id-Generator nicht dauerhaft sperren (IndexedDB-Schlüsselgenerator läuft bis 2^53, der hier gewählte Rand liegt weit davor).
 */
export const MAX_ID = 2 ** 30

export type FieldKind =
  | 'id'
  | 'name'
  | 'text'
  | 'nonNeg'
  | 'positive'
  | 'nonNegInt'
  | 'positiveInt'
  | 'date'
  | 'muscle'

export interface FieldRule {
  kind: FieldKind
  optional?: boolean
}

/** Tabellen mit ++id (ohne settings). */
export type RuleTable =
  | 'exercises'
  | 'workouts'
  | 'workoutSets'
  | 'templates'
  | 'foods'
  | 'foodEntries'
  | 'bodyWeights'

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

const KINDS: Record<FieldKind, { expect: string; test: (v: unknown) => boolean }> = {
  id: {
    expect: `eine ganze Zahl von 1 bis ${MAX_ID}`,
    test: (v) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 1 && v <= MAX_ID,
  },
  name: { expect: 'einen nicht leeren Text', test: (v) => typeof v === 'string' && v.trim() !== '' },
  text: { expect: 'einen Text', test: (v) => typeof v === 'string' },
  nonNeg: { expect: 'eine endliche Zahl ≥ 0', test: (v) => finite(v) && v >= 0 },
  positive: { expect: 'eine endliche Zahl > 0', test: (v) => finite(v) && v > 0 },
  nonNegInt: { expect: 'eine ganze Zahl ≥ 0', test: (v) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 },
  positiveInt: { expect: 'eine ganze Zahl ≥ 1', test: (v) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 1 },
  date: {
    expect: 'einen echten Kalendertag im Format YYYY-MM-DD (Jahr 1900–9999)',
    test: isValidDateString,
  },
  muscle: {
    expect: `eine Muskelgruppe (${MUSCLE_GROUPS.join(', ')})`,
    test: (v) => typeof v === 'string' && (MUSCLE_GROUPS as readonly string[]).includes(v),
  },
}

/** Feldregeln je Tabelle (ohne `id`, die für alle ++id-Tabellen gleich gilt). */
export const TABLE_RULES: Record<RuleTable, Record<string, FieldRule>> = {
  exercises: {
    name: { kind: 'name' },
    muscleGroup: { kind: 'muscle' },
    createdAt: { kind: 'nonNeg' },
  },
  workouts: {
    date: { kind: 'date' },
    startedAt: { kind: 'nonNeg' },
    endedAt: { kind: 'nonNeg', optional: true },
    name: { kind: 'text', optional: true },
    templateId: { kind: 'id', optional: true },
    note: { kind: 'text', optional: true },
  },
  workoutSets: {
    workoutId: { kind: 'id' },
    exerciseId: { kind: 'id' },
    order: { kind: 'nonNegInt' },
    weightKg: { kind: 'nonNeg' },
    reps: { kind: 'nonNegInt' },
    createdAt: { kind: 'nonNeg' },
  },
  templates: { name: { kind: 'name' }, createdAt: { kind: 'nonNeg' } },
  foods: {
    name: { kind: 'name' },
    kcal: { kind: 'nonNeg' },
    protein: { kind: 'nonNeg' },
    carbs: { kind: 'nonNeg' },
    fat: { kind: 'nonNeg' },
  },
  foodEntries: {
    date: { kind: 'date' },
    foodId: { kind: 'id' },
    amountG: { kind: 'positive' },
    createdAt: { kind: 'nonNeg' },
  },
  bodyWeights: { date: { kind: 'date' }, kg: { kind: 'positive' } },
}

function shorten(s: string): string {
  return s.length > 80 ? `${s.slice(0, 79)}…` : s
}

export function describeValue(v: unknown): string {
  if (v === undefined) return 'nichts (Feld fehlt)'
  if (typeof v === 'string') return shorten(`"${v}"`)
  if (typeof v === 'function') return 'eine Funktion'
  try {
    return shorten(JSON.stringify(v) ?? String(v))
  } catch {
    return shorten(String(v))
  }
}

function hasOwn(o: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(o, key)
}

/** Liest nur eigene Eigenschaften (nie geerbte). */
export function own(o: object, key: string): unknown {
  return hasOwn(o, key) ? (o as Record<string, unknown>)[key] : undefined
}

export function isPlainRecord(v: unknown): v is Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false
  const proto = Object.getPrototypeOf(v) as unknown
  return proto === Object.prototype || proto === null
}

export interface Problem {
  field: string
  kind: FieldKind | 'other'
  value: unknown
  /** Beschreibung ohne Ortsangabe, z. B. „erwartet eine Zahl ≥ 0, gefunden -5“. */
  detail: string
}

export function checkKind(kind: FieldKind, optional: boolean, value: unknown): string | undefined {
  if (value === undefined && optional) return undefined
  if (KINDS[kind].test(value)) return undefined
  return `erwartet ${KINDS[kind].expect}, gefunden ${describeValue(value)}.`
}

/**
 * Erster Regelverstoß in `rec`. requireAll=true: alle Pflichtfelder müssen da sein (add/Import);
 * false: nur die Felder prüfen, die in `rec` vorkommen (update).
 */
export function findProblem(table: RuleTable, rec: object, requireAll: boolean): Problem | undefined {
  const rules = TABLE_RULES[table]
  const fields = requireAll ? Object.keys(rules) : Object.keys(rules).filter((f) => hasOwn(rec, f))
  for (const field of fields) {
    const rule = rules[field]!
    const value = own(rec, field)
    const detail = checkKind(rule.kind, rule.optional === true, value)
    if (detail) return { field, kind: rule.kind, value, detail }
  }
  return undefined
}

/** Feldübergreifende Regeln für einen vollständigen Datensatz (workouts: endedAt ≥ startedAt; foodEntries: portion passt zu amountG). */
export function findConsistencyProblem(table: RuleTable, rec: object): Problem | undefined {
  if (table === 'workouts') {
    const started = own(rec, 'startedAt')
    const ended = own(rec, 'endedAt')
    if (typeof started === 'number' && typeof ended === 'number' && ended < started) {
      return { field: 'endedAt', kind: 'other', value: ended, detail: `endedAt (${ended}) darf nicht vor startedAt (${started}) liegen.` }
    }
  }
  if (table === 'foodEntries') {
    const portion = own(rec, 'portion')
    const amount = own(rec, 'amountG')
    if (isPlainRecord(portion) && typeof amount === 'number') {
      const p = portion as { grams: number; count: number }
      if (!portionMatchesAmount(amount, p)) {
        const rounded = Math.round(p.count * p.grams * 100) / 100
        return {
          field: 'portion',
          kind: 'other',
          value: portion,
          detail: `passt nicht zur Menge: Anzahl × Gramm ergibt ${rounded} g, amountG ist ${amount} g.`,
        }
      }
    }
  }
  return undefined
}

// ---------------------------------------------------------------------------
// Portionen (verschachtelte Felder foods.portions und foodEntries.portion)
// ---------------------------------------------------------------------------

/** Längster erlaubter Portionsname („Messlöffel gestrichen“ passt gut hinein; verhindert Fließtext in Auswahllisten). */
export const MAX_PORTION_LABEL = 40
/** Größtes Gewicht EINER Portion: 10 kg liegt weit über jeder sinnvollen Packung und fängt Tippfehler ab. */
export const MAX_PORTION_GRAMS = 10_000
/** Größte Anzahl in einem Eintrag (wie die größte Menge in g, die die Oberfläche annimmt). */
export const MAX_PORTION_COUNT = 100_000
/** So viele eigene Portionen je Lebensmittel; mehr lässt sich nicht sinnvoll auswählen. */
export const MAX_FOOD_PORTIONS = 20
/**
 * Erlaubte Abweichung |amountG − count × grams| in g. 0,5 g ist der größte Fehler, der entsteht, wenn die Oberfläche
 * amountG auf ganze Gramm rundet; für Nährwerte ist er bedeutungslos. Der Zuschlag fängt Gleitkommareste ab.
 */
export const PORTION_TOLERANCE_G = 0.5
const FLOAT_SLACK = 1e-9

/** Ergibt count × grams die Menge amountG (innerhalb der Toleranz)? */
export function portionMatchesAmount(amountG: number, portion: { grams: number; count: number }): boolean {
  // „≤“ ist bei NaN falsch, unbrauchbare Werte passen also nie
  return Math.abs(amountG - portion.count * portion.grams) <= PORTION_TOLERANCE_G + FLOAT_SLACK
}

type Parsed = { value: unknown } | { problem: Problem }

const nestedProblem = (field: string, value: unknown, detail: string): { problem: Problem } => ({
  problem: { field, kind: 'other', value, detail },
})

/** Liest eine Portion genau einmal in eine neue Kopie; `numbers` nennt die Zahlenfelder mit ihrer Obergrenze. */
function parsePortionObject(raw: unknown, path: string, numbers: readonly (readonly [string, number])[]): Parsed {
  if (!isPlainRecord(raw)) return nestedProblem(path, raw, `erwartet ein Objekt, gefunden ${describeValue(raw)}.`)
  const allowed = ['label', ...numbers.map(([n]) => n)]
  // auch ein eigener Schlüssel "__proto__" (z. B. aus JSON) ist hier ein unbekannter Schlüssel
  const unknownKey = Object.keys(raw).find((k) => !allowed.includes(k))
  if (unknownKey !== undefined) return nestedProblem(`${path}.${shorten(unknownKey)}`, own(raw, unknownKey), 'ist kein bekanntes Feld.')
  const rawLabel = own(raw, 'label')
  const label = typeof rawLabel === 'string' ? rawLabel.trim() : ''
  if (label === '' || label.length > MAX_PORTION_LABEL) {
    return nestedProblem(`${path}.label`, rawLabel, `erwartet einen Text mit 1 bis ${MAX_PORTION_LABEL} Zeichen, gefunden ${describeValue(rawLabel)}.`)
  }
  const out: Record<string, unknown> = { label }
  for (const [field, max] of numbers) {
    const v = own(raw, field)
    if (!(finite(v) && v > 0 && v <= max)) {
      return nestedProblem(`${path}.${field}`, v, `erwartet eine Zahl größer 0 und höchstens ${max}, gefunden ${describeValue(v)}.`)
    }
    out[field] = v
  }
  return { value: out }
}

/** foods.portions: Liste ohne doppelte Namen (Groß/klein egal). Eine leere Liste ergibt `undefined` (Feld entfällt). */
function parseFoodPortions(raw: unknown): Parsed {
  if (!Array.isArray(raw)) return nestedProblem('portions', raw, `erwartet eine Liste, gefunden ${describeValue(raw)}.`)
  if (raw.length > MAX_FOOD_PORTIONS) return nestedProblem('portions', raw.length, `höchstens ${MAX_FOOD_PORTIONS} Portionen.`)
  const seen = new Set<string>()
  const out: unknown[] = []
  // Array.from liest auch Lücken (als undefined), die map/forEach überspringen würden
  for (const [i, item] of Array.from(raw as unknown[]).entries()) {
    const parsed = parsePortionObject(item, `portions[${i}]`, [['grams', MAX_PORTION_GRAMS]])
    if ('problem' in parsed) return parsed
    const { label } = parsed.value as { label: string }
    const key = label.toLowerCase()
    if (seen.has(key)) return nestedProblem(`portions[${i}].label`, label, `die Portion ${describeValue(label)} gibt es doppelt.`)
    seen.add(key)
    out.push(parsed.value)
  }
  return { value: out.length > 0 ? out : undefined }
}

const NESTED: Partial<Record<RuleTable, Record<string, (raw: unknown) => Parsed>>> = {
  foods: { portions: parseFoodPortions },
  foodEntries: {
    portion: (raw) =>
      parsePortionObject(raw, 'portion', [
        ['grams', MAX_PORTION_GRAMS],
        ['count', MAX_PORTION_COUNT],
      ]),
  },
}

/** Verschachtelte, immer optionale Felder einer Tabelle. */
export function nestedFields(table: RuleTable): string[] {
  return Object.keys(NESTED[table] ?? {})
}

/**
 * Prüft die verschachtelten Felder in `copy` und ersetzt sie durch saubere Kopien. Bei Änderungen heißt `null`
 * „Feld entfernen“. Ergibt sich „nichts“ (null, leere Liste), steht in `copy` der Schlüssel mit `undefined`:
 * Dexie entfernt ihn beim update, für neue Datensätze streicht ihn der Aufrufer (dropUndefined).
 */
export function applyNested(table: RuleTable, copy: Record<string, unknown>, forChange: boolean): Problem | undefined {
  for (const [field, parse] of Object.entries(NESTED[table] ?? {})) {
    if (!hasOwn(copy, field)) continue
    if (forChange && copy[field] === null) {
      copy[field] = undefined
      continue
    }
    const parsed = parse(copy[field])
    if ('problem' in parsed) return parsed.problem
    copy[field] = parsed.value
  }
  return undefined
}

export function dropUndefined(copy: Record<string, unknown>): void {
  for (const k of Object.keys(copy)) if (copy[k] === undefined) delete copy[k]
}

/** Prüfung der Positionen einer Vorlage; liefert Pfad (z. B. "items[1].sets") und Beschreibung. */
export function findItemsProblem(items: unknown): Problem | undefined {
  if (!Array.isArray(items)) {
    return { field: 'items', kind: 'other', value: items, detail: 'erwartet eine Liste.' }
  }
  for (let j = 0; j < items.length; j++) {
    const item: unknown = items[j]
    if (!isPlainRecord(item)) {
      return { field: `items[${j}]`, kind: 'other', value: item, detail: 'Eintrag ist kein Objekt.' }
    }
    for (const [field, kind] of [['exerciseId', 'id'], ['sets', 'positiveInt']] as const) {
      const value = own(item, field)
      const detail = checkKind(kind, false, value)
      if (detail) return { field: `items[${j}].${field}`, kind, value, detail }
    }
  }
  return undefined
}

/** Kopie der Positionen nur mit den bekannten Feldern (nach erfolgreicher Prüfung). */
export function copyItems(items: { exerciseId: number; sets: number }[]): { exerciseId: number; sets: number }[] {
  return items.map((i) => ({ exerciseId: i.exerciseId, sets: i.sets }))
}

function throwProblem(p: Problem): never {
  if (p.kind === 'date') throw new InvalidDateError(p.value)
  throw new ValidationError(p.field, p.detail)
}

/** Alle erlaubten Schlüssel einer Tabelle (ohne `id`): Regeltabelle, verschachtelte Felder, bei Vorlagen `items`. Einzige Quelle für Import und Schreib-API. */
export function knownFields(table: RuleTable): string[] {
  const fields = [...Object.keys(TABLE_RULES[table]), ...nestedFields(table)]
  return table === 'templates' ? [...fields, 'items'] : fields
}

/**
 * Liest `data` einmal in eine neue Kopie, die nur bekannte Felder enthält. Unbekannte Schlüssel (auch `id` und Keypaths wie
 * "items.0.sets") werfen ValidationError mit dem Schlüssel als Feld; Nicht-Objekte ebenso.
 */
function snapshotKnown(table: RuleTable, data: unknown, forChange: boolean): Record<string, unknown> {
  if (!isPlainRecord(data)) throw new ValidationError('data', `erwartet ein Objekt, gefunden ${describeValue(data)}.`)
  const known = knownFields(table)
  const keys = Object.keys(data)
  for (const k of keys) {
    if (!known.includes(k)) {
      throw new ValidationError(
        k,
        k === 'id' ? 'darf nicht mitgegeben werden (die id wird automatisch vergeben und ist unveränderlich).' : 'ist kein bekanntes Feld.',
      )
    }
  }
  const copy: Record<string, unknown> = {}
  for (const k of keys) {
    const v = data[k]
    if (v === undefined) {
      if (forChange) throw new ValidationError(k, 'darf nicht undefined sein (Felder lassen sich so nicht löschen).')
      continue // beim Anlegen zählt undefined als nicht gesetzt
    }
    copy[k] = v
  }
  return copy
}

/**
 * Schreib-API, neuer Datensatz: prüft alle Regeln und liefert eine NEUE Kopie nur mit den bekannten Feldern
 * (bei Vorlagen auch items[] feldweise kopiert). Wirft InvalidDateError bzw. ValidationError.
 */
export function prepareNew<T extends object>(table: RuleTable, data: T): Record<string, unknown> {
  const copy = snapshotKnown(table, data, false)
  const p =
    findProblem(table, copy, true) ??
    (table === 'templates' ? findItemsProblem(copy['items']) : undefined) ??
    applyNested(table, copy, false) ??
    findConsistencyProblem(table, copy)
  if (p) throwProblem(p)
  dropUndefined(copy)
  if (table === 'templates') copy['items'] = copyItems(copy['items'] as { exerciseId: number; sets: number }[])
  return copy
}

/**
 * Schreib-API, Änderung: nur bekannte Felder, nie undefined, geänderte Felder gegen die Regeln geprüft; liefert eine
 * bereinigte Kopie. Verschachtelte Felder lassen sich mit `null` (portions auch mit []) entfernen: In der Kopie steht
 * dann `undefined`, was Dexie beim update als „Schlüssel löschen“ ausführt.
 */
export function prepareChanges<T extends object>(table: RuleTable, changes: T): Record<string, unknown> {
  const copy = snapshotKnown(table, changes, true)
  const p =
    findProblem(table, copy, false) ??
    ('items' in copy ? findItemsProblem(copy['items']) : undefined) ??
    applyNested(table, copy, true)
  if (p) throwProblem(p)
  if ('items' in copy) copy['items'] = copyItems(copy['items'] as { exerciseId: number; sets: number }[])
  return copy
}

/** Schreib-API: feldübergreifende Prüfung des Ergebnisses einer Änderung. */
export function assertConsistent(table: RuleTable, merged: object): void {
  const p = findConsistencyProblem(table, merged)
  if (p) throwProblem(p)
}

// ---------------------------------------------------------------------------
// Einstellungen
// ---------------------------------------------------------------------------

export const DAILY_GOAL_KEY = 'dailyGoal'
const GOAL_FIELDS = ['kcal', 'protein', 'carbs', 'fat'] as const
const MAX_JSON_DEPTH = 32

/** Wirft ValidationError; liefert eine saubere Kopie mit genau den vier Feldern. */
export function normalizeDailyGoal(value: unknown): DailyGoal {
  if (!isPlainRecord(value)) throw new ValidationError(DAILY_GOAL_KEY, 'erwartet ein Objekt mit kcal, protein, carbs, fat.')
  const out = {} as Record<string, number>
  for (const f of GOAL_FIELDS) {
    const detail = checkKind('nonNeg', false, own(value, f))
    if (detail) throw new ValidationError(`${DAILY_GOAL_KEY}.${f}`, detail)
    out[f] = own(value, f) as number
  }
  return out as unknown as DailyGoal
}

function copyJson(v: unknown, depth: number, path: string): unknown {
  if (depth > MAX_JSON_DEPTH) throw new ValidationError(path, 'zu tief verschachtelt.')
  if (v === null || typeof v === 'boolean' || typeof v === 'string') return v
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new ValidationError(path, 'erwartet eine endliche Zahl.')
    return v
  }
  if (Array.isArray(v)) return v.map((x, i) => copyJson(x, depth + 1, `${path}[${i}]`))
  if (isPlainRecord(v)) {
    const out: Record<string, unknown> = {}
    for (const k of Object.keys(v)) {
      // defineProperty statt Zuweisung, damit ein Schlüssel "__proto__" kein Prototyp-Setter auslöst
      Object.defineProperty(out, k, {
        value: copyJson(v[k], depth + 1, `${path}.${k}`),
        enumerable: true,
        writable: true,
        configurable: true,
      })
    }
    return out
  }
  throw new ValidationError(path, `nicht speicherbar (nur Zahl, Text, Wahrheitswert, null, Liste, Objekt erlaubt), gefunden ${describeValue(v)}.`)
}

/** Prüft/kopiert einen Einstellungswert: dailyGoal streng, alle anderen Schlüssel JSON-tauglich. Wirft ValidationError. */
export function normalizeSetting(key: unknown, value: unknown): { key: string; value: unknown } {
  if (typeof key !== 'string' || key === '') throw new ValidationError('key', `erwartet einen nicht leeren Text, gefunden ${describeValue(key)}.`)
  return { key, value: key === DAILY_GOAL_KEY ? normalizeDailyGoal(value) : copyJson(value, 0, 'value') }
}
