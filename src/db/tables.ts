import type {
  BodyWeight,
  Exercise,
  Food,
  FoodEntry,
  Setting,
  Workout,
  WorkoutSet,
  WorkoutTemplate,
} from '../types'
import { db } from './db'
import { InvalidTableDataError, ValidationError } from './errors'
import {
  TABLE_RULES,
  describeValue,
  findConsistencyProblem,
  findItemsProblem,
  findProblem,
  isPlainRecord,
  normalizeSetting,
  own,
  checkKind,
  applyNested,
  dropUndefined,
  nestedFields,
  portionMatchesAmount,
  type RuleTable,
} from './rules'

/** Namen aller Tabellen (für Export/Import und Test-Helfer). */
export const TABLE_NAMES = [
  'exercises',
  'workouts',
  'workoutSets',
  'templates',
  'foods',
  'foodEntries',
  'bodyWeights',
  'settings',
] as const

export type TableName = (typeof TABLE_NAMES)[number]
export const ALL_TABLES = TABLE_NAMES

export interface TableData {
  exercises: Exercise[]
  workouts: Workout[]
  workoutSets: WorkoutSet[]
  templates: WorkoutTemplate[]
  foods: Food[]
  foodEntries: FoodEntry[]
  bodyWeights: BodyWeight[]
  settings: Setting[]
}

/** Liest alle Tabellen konsistent (eine Transaktion) als { tabellenname: datensätze[] }. */
export async function getAllTableData(): Promise<TableData> {
  return db.transaction(
    'r',
    [db.exercises, db.workouts, db.workoutSets, db.templates, db.foods, db.foodEntries, db.bodyWeights, db.settings],
    async () => ({
      exercises: await db.exercises.toArray(),
      workouts: await db.workouts.toArray(),
      workoutSets: await db.workoutSets.toArray(),
      templates: await db.templates.toArray(),
      foods: await db.foods.toArray(),
      foodEntries: await db.foodEntries.toArray(),
      bodyWeights: await db.bodyWeights.toArray(),
      settings: await db.settings.toArray(),
    }),
  )
}

// ---------------------------------------------------------------------------
// Validierung
// ---------------------------------------------------------------------------

function fail(table: string, index: number, detail: string): never {
  throw new InvalidTableDataError(`Tabelle "${table}", Index ${index}: ${detail}`)
}

function failField(table: string, index: number, field: string, detail: string): never {
  throw new InvalidTableDataError(`Tabelle "${table}", Index ${index}, Feld "${field}": ${detail}`)
}

function checkReference(table: string, index: number, field: string, id: unknown, target: string, ids: Set<number>): void {
  if (!ids.has(id as number)) {
    failField(table, index, field, `verweist auf nicht vorhandene ${target} mit id ${describeValue(id)}.`)
  }
}

/** Prüft eine ++id-Zeile gegen die gemeinsame Regeltabelle und liefert eine NEUE Zeile nur mit den bekannten Feldern. */
function copyRow(table: RuleTable, index: number, row: unknown, seenIds: Set<number>): Record<string, unknown> {
  if (!isPlainRecord(row)) fail(table, index, 'Eintrag ist kein einfaches Objekt.')
  // Jedes Feld wird genau EINMAL gelesen; geprüft und geschrieben wird ausschließlich diese Kopie.
  const copy: Record<string, unknown> = {}
  for (const field of ['id', ...Object.keys(TABLE_RULES[table]), ...nestedFields(table)]) {
    const v = own(row, field)
    if (v !== undefined) copy[field] = v
  }
  const idDetail = checkKind('id', false, copy['id'])
  if (idDetail) failField(table, index, 'id', idDetail)
  const id = copy['id'] as number
  if (seenIds.has(id)) fail(table, index, `doppelte id ${id}.`)
  seenIds.add(id)

  const problem = findProblem(table, copy, true)
  if (problem) failField(table, index, problem.field, problem.detail)
  const nested = applyNested(table, copy, false)
  if (nested) failField(table, index, nested.field, nested.detail)
  dropUndefined(copy)
  // amountG ist maßgeblich: Eine nicht (mehr) passende portion, z. B. nach einer Änderung durch einen älteren App-Stand,
  // wird verworfen, statt deshalb die ganze Sicherung abzulehnen. Formfehler in portion bleiben Fehler (oben).
  if (table === 'foodEntries' && 'portion' in copy) {
    if (!portionMatchesAmount(copy['amountG'] as number, copy['portion'] as { grams: number; count: number })) delete copy['portion']
  }
  const consistency = findConsistencyProblem(table, copy)
  if (consistency) failField(table, index, consistency.field, consistency.detail)
  return copy
}

/**
 * Prüft den Inhalt eines Exports vollständig und liefert eine bereinigte KOPIE getypt zurück; wirft sonst
 * InvalidTableDataError mit deutscher Meldung (Tabelle, Index, Feld). Berührt die Datenbank nicht.
 *
 * Es gelten dieselben Regeln wie in der Schreib-API (rules.ts): ids sind ganze Zahlen 1…2^30 (MAX_ID) und je Tabelle
 * eindeutig; Namen nicht leer; Zahlen endlich und im Wertebereich (z. B. weightKg ≥ 0, amountG > 0, kg > 0,
 * reps/order ganze Zahlen ≥ 0, items[].sets ≥ 1); endedAt ≥ startedAt; Datumsfelder echte Kalendertage (Jahr 1900–9999);
 * foods.portions und foodEntries.portion sind optional (alte Sicherungen haben sie nicht) und werden, wenn vorhanden,
 * wie in der Schreib-API geprüft; nur eine portion, die nicht zu amountG passt, wird weggelassen statt abgelehnt;
 * muscleGroup aus MUSCLE_GROUPS; bodyWeights.date eindeutig; settings: Schlüssel nicht leer/eindeutig, Wert JSON-tauglich,
 * dailyGoal mit vier Zahlen ≥ 0. Verweise: workoutSets→workouts/exercises, foodEntries→foods, templates.items→exercises.
 * `workouts.templateId` darf ins Leere zeigen (deleteTemplate lässt das ebenfalls zu).
 *
 * Die Kopie enthält nur bekannte Felder (unbekannte Tabellen/Felder werden verworfen), liest nur eigene Eigenschaften und
 * verlangt Object.prototype oder null als Prototyp. Ein leerer Bestand (alle Tabellen leer) ist gültig; die Warnung davor
 * ist Sache der Oberfläche.
 */
export function validateTableData(data: unknown): TableData {
  if (!isPlainRecord(data)) {
    throw new InvalidTableDataError('Die Daten müssen ein Objekt mit allen Tabellen sein.')
  }
  const raw = {} as Record<TableName, unknown[]>
  for (const name of TABLE_NAMES) {
    const t = own(data, name)
    if (!Array.isArray(t)) throw new InvalidTableDataError(`Tabelle "${name}" fehlt oder ist kein Array.`)
    raw[name] = t
  }

  const ids = {} as Record<RuleTable, Set<number>>
  const out = {} as Record<TableName, unknown[]>
  for (const name of TABLE_NAMES) {
    if (name === 'settings') continue
    ids[name] = new Set<number>()
    out[name] = raw[name].map((row, i) => copyRow(name, i, row, ids[name]))
  }

  // settings: nur key/value
  const keys = new Set<string>()
  out.settings = raw.settings.map((row, i) => {
    if (!isPlainRecord(row)) fail('settings', i, 'Eintrag ist kein einfaches Objekt.')
    let normalized: { key: string; value: unknown }
    try {
      normalized = normalizeSetting(own(row, 'key'), own(row, 'value'))
    } catch (e) {
      if (e instanceof ValidationError) failField('settings', i, e.field, e.message.replace(/^Feld "[^"]*": /, ''))
      throw e
    }
    if (keys.has(normalized.key)) fail('settings', i, `doppelter Schlüssel ${describeValue(normalized.key)}.`)
    keys.add(normalized.key)
    return normalized
  })

  // Positionen der Vorlagen und Verweise (alle Zeilen sind jetzt bereinigte Kopien)
  const rows = out as unknown as {
    workoutSets: { workoutId: number; exerciseId: number }[]
    foodEntries: { foodId: number }[]
    templates: { items: unknown }[]
    bodyWeights: { date: string }[]
  }
  rows.workoutSets.forEach((r, i) => {
    checkReference('workoutSets', i, 'workoutId', r.workoutId, 'Training', ids.workouts)
    checkReference('workoutSets', i, 'exerciseId', r.exerciseId, 'Übung', ids.exercises)
  })
  rows.foodEntries.forEach((r, i) => checkReference('foodEntries', i, 'foodId', r.foodId, 'Lebensmittel', ids.foods))

  const rawTemplates = raw.templates
  rows.templates.forEach((copy, i) => {
    const rawItems = own(rawTemplates[i] as object, 'items')
    // Positionen einmal in Kopien überführen (Nicht-Objekte bleiben stehen und werden unten gemeldet)
    const snapshot: unknown = Array.isArray(rawItems)
      ? rawItems.map((it: unknown) =>
          isPlainRecord(it) ? { exerciseId: own(it, 'exerciseId'), sets: own(it, 'sets') } : it,
        )
      : rawItems
    const p = findItemsProblem(snapshot)
    if (p) failField('templates', i, p.field, p.detail)
    const list = snapshot as { exerciseId: number; sets: number }[]
    list.forEach((it, j) => checkReference('templates', i, `items[${j}].exerciseId`, it.exerciseId, 'Übung', ids.exercises))
    copy.items = list
  })

  const days = new Set<string>()
  rows.bodyWeights.forEach((r, i) => {
    if (days.has(r.date)) fail('bodyWeights', i, `zweiter Eintrag für den Tag ${r.date}.`)
    days.add(r.date)
  })

  return out as unknown as TableData
}

/**
 * Ersetzt den gesamten Datenbestand in EINER Transaktion (inkl. originaler ids).
 * Der Inhalt wird vorher mit validateTableData geprüft (InvalidTableDataError) und nur die bereinigte Kopie geschrieben;
 * bei jedem Fehler bleibt der alte Stand erhalten.
 */
export async function replaceAllTableData(data: unknown): Promise<void> {
  const valid = validateTableData(data)
  await db.transaction(
    'rw',
    [db.exercises, db.workouts, db.workoutSets, db.templates, db.foods, db.foodEntries, db.bodyWeights, db.settings],
    async () => {
      await Promise.all(TABLE_NAMES.map((name) => db.table(name).clear()))
      for (const name of TABLE_NAMES) {
        await db.table(name).bulkAdd(valid[name])
      }
    },
  )
}
