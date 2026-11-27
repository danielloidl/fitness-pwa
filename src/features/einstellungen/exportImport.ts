import { TABLE_NAMES, portionMatchesAmount, toDateString, type TableData, type TableName } from '../../db'
import type { FoodEntry } from '../../types'
import { formatValue } from '../../ui/format'

/**
 * Kennung und Version des Sicherungsformats. Unbekannte Versionen werden abgelehnt, nicht geraten.
 * Die Portionsfelder (K30: foods.portions, foodEntries.portion) kamen ohne neue Version dazu: Sie sind optional, alte
 * Sicherungen bleiben unverändert gültig. Eine ältere App liest neue Sicherungen weiterhin; sie verwirft dabei die
 * unbekannten Felder, die Mengen (amountG) und damit alle Summen bleiben richtig.
 */
export const EXPORT_APP = 'fitness-pwa'
export const EXPORT_VERSION = 1
/** Größte erlaubte Sicherungsdatei beim Import (20 MB). */
export const MAX_IMPORT_BYTES = 20 * 1024 * 1024
/**
 * Schlüssel in der Tabelle settings für den Zeitpunkt der letzten Sicherung.
 * Round-Trip: Die Einstellungen sind Teil der Sicherung. Eine neue Sicherung wird VOR dem Speichern des neuen
 * Zeitpunkts erstellt und enthält daher den VORHERIGEN Wert (oder keinen). Nach einem Import steht in der App der
 * Wert aus der Sicherung (nicht „jetzt“): „Letzte Sicherung“ zeigt dann das Alter der wiederhergestellten Daten.
 */
export const LAST_EXPORT_KEY = 'lastExportAt'

export interface ExportFile {
  app: typeof EXPORT_APP
  version: typeof EXPORT_VERSION
  exportedAt: string
  data: TableData
}

export interface ParsedImport {
  exportedAt: string
  /** Noch NICHT inhaltlich geprüft: validateTableData(data) aus der Datenschicht übernimmt das. */
  data: unknown
}

/** Fehler beim Lesen einer Sicherungsdatei; Meldung ist deutsch und für die Anzeige bestimmt. */
export class ImportFileError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ImportFileError'
  }
}

export const TABLE_LABELS: Record<TableName, string> = {
  exercises: 'Übungen',
  workouts: 'Trainings',
  workoutSets: 'Sätze',
  templates: 'Vorlagen',
  foods: 'Lebensmittel',
  foodEntries: 'Essenseinträge',
  bodyWeights: 'Körpergewichte',
  settings: 'Einstellungen',
}

/** Einzahl je Bereich; TABLE_LABELS ist die Mehrzahl und zugleich der Name des Bereichs. */
const TABLE_SINGULAR: Record<TableName, string> = {
  exercises: 'Übung',
  workouts: 'Training',
  workoutSets: 'Satz',
  templates: 'Vorlage',
  foods: 'Lebensmittel',
  foodEntries: 'Essenseintrag',
  bodyWeights: 'Körpergewicht',
  settings: 'Einstellung',
}

/** „1 Übung“, „2 Übungen“, „0 Übungen“. */
export function tableCountText(name: TableName, n: number): string {
  return `${formatValue(n)} ${n === 1 ? TABLE_SINGULAR[name] : TABLE_LABELS[name]}`
}

/** „1 Datensatz“, „1.840 Datensätze“. */
export function recordCountText(n: number): string {
  return `${formatValue(n)} ${n === 1 ? 'Datensatz' : 'Datensätze'}`
}

/** Eine portion, die nicht (mehr) zu amountG passt, kommt nicht in die Sicherung (amountG ist maßgeblich). */
function withoutStalePortion(entry: FoodEntry): FoodEntry {
  if (!entry.portion || portionMatchesAmount(entry.amountG, entry.portion)) return entry
  const copy = { ...entry }
  delete copy.portion
  return copy
}

export function buildExport(data: TableData, now: Date): ExportFile {
  const foodEntries = data.foodEntries.map(withoutStalePortion)
  return { app: EXPORT_APP, version: EXPORT_VERSION, exportedAt: now.toISOString(), data: { ...data, foodEntries } }
}

export function exportFileName(now: Date): string {
  return `fitness-sicherung-${toDateString(now)}.json`
}

export function serializeExport(file: ExportFile): string {
  return JSON.stringify(file)
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** Liest den Text einer Sicherungsdatei. Wirft nur ImportFileError (deutsche Meldung). */
export function parseImport(text: string): ParsedImport {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new ImportFileError('Die Datei ist keine gültige Sicherung (kein lesbares JSON).')
  }
  if (!isRecord(raw) || raw.app !== EXPORT_APP) {
    throw new ImportFileError('Diese Datei stammt nicht aus dieser App.')
  }
  if (raw.version !== EXPORT_VERSION) {
    throw new ImportFileError(
      `Die Sicherung hat das Format ${typeof raw.version === 'number' ? `Version ${raw.version}` : 'einer unbekannten Version'}. Diese App liest nur Version ${EXPORT_VERSION}.`,
    )
  }
  if (typeof raw.exportedAt !== 'string' || Number.isNaN(Date.parse(raw.exportedAt))) {
    throw new ImportFileError('In der Sicherung fehlt ein gültiges Exportdatum.')
  }
  if (!isRecord(raw.data)) {
    throw new ImportFileError('In der Sicherung fehlen die Daten.')
  }
  const missing = TABLE_NAMES.filter((name) => !Array.isArray((raw.data as Record<string, unknown>)[name]))
  if (missing.length > 0) {
    throw new ImportFileError(`In der Sicherung fehlen Bereiche: ${missing.map((n) => TABLE_LABELS[n]).join(', ')}.`)
  }
  return { exportedAt: raw.exportedAt, data: raw.data }
}

export function countRecords(data: TableData): Record<TableName, number> {
  const out = {} as Record<TableName, number>
  for (const name of TABLE_NAMES) out[name] = data[name].length
  return out
}

export function totalRecords(counts: Record<TableName, number>): number {
  return TABLE_NAMES.reduce((sum, name) => sum + counts[name], 0)
}

/**
 * „Letzte Sicherung“-Text: noch nie / heute / gestern / vor X Tagen (nach Kalendertagen, lokal).
 * Kein Zahlenwert, NaN, Infinity oder ein Wert außerhalb des Date-Bereichs → „noch nie“.
 * Ein Zeitpunkt an einem späteren Kalendertag als heute (Uhr umgestellt, Datei von anderem Gerät) → „unbekannt“.
 */
export function describeLastExport(lastExportAt: unknown, now: Date): string {
  if (typeof lastExportAt !== 'number' || !Number.isFinite(lastExportAt)) return 'noch nie'
  const last = new Date(lastExportAt)
  if (Number.isNaN(last.getTime())) return 'noch nie'
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((startOf(now) - startOf(last)) / 86_400_000)
  if (days < 0) return 'unbekannt'
  if (days === 0) return 'heute'
  if (days === 1) return 'gestern'
  return `vor ${days} Tagen`
}
