import { describe, expect, it } from 'vitest'
import { validateTableData, type TableData } from '../../db'
import {
  buildExport,
  countRecords,
  describeLastExport,
  exportFileName,
  ImportFileError,
  LAST_EXPORT_KEY,
  parseImport,
  serializeExport,
  totalRecords,
} from './exportImport'

const EMPTY: TableData = {
  exercises: [],
  workouts: [],
  workoutSets: [],
  templates: [],
  foods: [],
  foodEntries: [],
  bodyWeights: [],
  settings: [],
}
const NOW = new Date(2026, 10, 22, 9, 30)

function file(overrides: Record<string, unknown> = {}) {
  return JSON.stringify({ ...buildExport(EMPTY, NOW), ...overrides })
}

describe('buildExport / parseImport', () => {
  it('Kopf mit App, Version 1 und ISO-Datum; Round-Trip über Text liefert dieselben Daten', () => {
    const data: TableData = { ...EMPTY, foods: [{ id: 3, name: 'Quark', kcal: 67, protein: 12, carbs: 4, fat: 0.3 }] }
    const exp = buildExport(data, NOW)
    expect(exp).toMatchObject({ app: 'fitness-pwa', version: 1, exportedAt: NOW.toISOString() })
    const parsed = parseImport(serializeExport(exp))
    expect(parsed.exportedAt).toBe(NOW.toISOString())
    expect(parsed.data).toEqual(data)
  })

  it('Dateiname nutzt das lokale Datum', () => {
    expect(exportFileName(new Date(2026, 0, 5, 23, 59))).toBe('fitness-sicherung-2026-01-05.json')
  })

  it.each([
    ['kein JSON', 'das ist nichts', /kein lesbares JSON/],
    ['Array statt Objekt', '[]', /nicht aus dieser App/],
    ['fremde App', file({ app: 'andere-app' }), /nicht aus dieser App/],
    ['falsche Version', file({ version: 2 }), /Version 2/],
    ['fehlende Version', file({ version: undefined }), /unbekannten Version/],
    ['ungültiges Datum', file({ exportedAt: 'gestern' }), /Exportdatum/],
    ['Daten fehlen', file({ data: null }), /fehlen die Daten/],
    ['Tabelle fehlt', JSON.stringify({ ...buildExport(EMPTY, NOW), data: { ...EMPTY, foods: undefined } }), /fehlen Bereiche: Lebensmittel/],
  ])('lehnt ab: %s', (_name, text, message) => {
    expect(() => parseImport(text)).toThrow(ImportFileError)
    expect(() => parseImport(text)).toThrow(message)
  })
})

describe('Zählen und Letzte-Sicherung-Text', () => {
  it('zählt Datensätze je Bereich und gesamt', () => {
    const counts = countRecords({ ...EMPTY, settings: [{ key: 'a', value: 1 }], bodyWeights: [{ id: 1, date: '2026-01-01', kg: 80 }] })
    expect(counts.settings).toBe(1)
    expect(counts.bodyWeights).toBe(1)
    expect(totalRecords(counts)).toBe(2)
  })

  it('noch nie / heute / gestern / vor X Tagen (Kalendertage)', () => {
    expect(describeLastExport(undefined, NOW)).toBe('noch nie')
    expect(describeLastExport('x', NOW)).toBe('noch nie')
    expect(describeLastExport(new Date(2026, 10, 22, 0, 1).getTime(), NOW)).toBe('heute')
    expect(describeLastExport(new Date(2026, 10, 21, 23, 59).getTime(), NOW)).toBe('gestern')
    expect(describeLastExport(new Date(2026, 10, 15, 12).getTime(), NOW)).toBe('vor 7 Tagen')
  })
})

describe('Konstanten und Serialisierung', () => {
  it('Importlimit ist festgeschrieben: 20 MB', async () => {
    const { MAX_IMPORT_BYTES } = await import('./exportImport')
    expect(MAX_IMPORT_BYTES).toBe(20 * 1024 * 1024)
  })

  it('serializeExport ist kompakt (ohne Einrückung/Zeilenumbrüche) und bleibt lesbar', () => {
    const text = serializeExport(buildExport(EMPTY, NOW))
    expect(text).not.toContain('\n')
    expect(parseImport(text).exportedAt).toBe(NOW.toISOString())
  })
})

describe('describeLastExport: ungültige und ungewöhnliche Werte', () => {
  it.each([
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['-Infinity', Number.NEGATIVE_INFINITY],
    ['außerhalb des Date-Bereichs', 1e20],
    ['null', null],
    ['Objekt', {}],
    ['Text mit Zahl', '1763800000000'],
  ])('%s → „noch nie“ (kein „vor NaN Tagen“)', (_name, value) => {
    expect(describeLastExport(value, NOW)).toBe('noch nie')
  })

  it('später am selben Tag ist noch „heute“, ein späterer Kalendertag (Zukunft) ist „unbekannt“', () => {
    expect(describeLastExport(new Date(2026, 10, 22, 23, 59).getTime(), NOW)).toBe('heute')
    expect(describeLastExport(new Date(2026, 10, 23, 0, 1).getTime(), NOW)).toBe('unbekannt')
    expect(describeLastExport(new Date(2030, 0, 1).getTime(), NOW)).toBe('unbekannt')
  })

  it('sehr alter Wert (Zeitpunkt 0) ergibt eine endliche Tageszahl', () => {
    expect(describeLastExport(0, NOW)).toMatch(/^vor \d+ Tagen$/)
  })
})

describe('Round-Trip über mehrere Tabellen (Export → Text → parseImport → validateTableData)', () => {
  const FULL: TableData = {
    exercises: [{ id: 1, name: 'Bankdrücken', muscleGroup: 'Brust', createdAt: 1000 }],
    workouts: [{ id: 1, date: '2026-01-05', startedAt: 1000, endedAt: 2000, templateId: 1 }],
    workoutSets: [{ id: 1, workoutId: 1, exerciseId: 1, order: 0, weightKg: 82.5, reps: 8, createdAt: 1500 }],
    templates: [{ id: 1, name: 'Push', items: [{ exerciseId: 1, sets: 3 }], createdAt: 900 }],
    foods: [{ id: 1, name: 'Quark', kcal: 67, protein: 12, carbs: 4, fat: 0.3 }],
    foodEntries: [{ id: 1, date: '2026-01-05', foodId: 1, amountG: 80, createdAt: 1600 }],
    bodyWeights: [{ id: 1, date: '2026-01-05', kg: 82.5 }],
    settings: [
      { key: 'dailyGoal', value: { kcal: 2500, protein: 150, carbs: 280, fat: 70 } },
      { key: 'lastExportAt', value: 1_700_000_000_000 },
    ],
  }

  it('alle 8 Tabellen bleiben nach Export, Serialisierung, Lesen und Prüfen deep-equal', () => {
    for (const name of Object.keys(FULL) as (keyof TableData)[]) expect(FULL[name].length).toBeGreaterThan(0)
    const parsed = parseImport(serializeExport(buildExport(FULL, NOW)))
    expect(validateTableData(parsed.data)).toEqual(FULL)
    expect(countRecords(validateTableData(parsed.data))).toEqual(countRecords(FULL))
  })

  it('lastExportAt aus der Sicherung bleibt unverändert erhalten (Wert der Datei, nicht „jetzt“)', () => {
    const parsed = validateTableData(parseImport(serializeExport(buildExport(FULL, NOW))).data)
    expect(parsed.settings.find((s) => s.key === LAST_EXPORT_KEY)?.value).toBe(1_700_000_000_000)
  })
})

/** Wörtlich im Format, das die App vor K30 geschrieben hat (Version 1, ohne portions/portion). Nicht anpassen. */
const OLD_BACKUP =
  '{"app":"fitness-pwa","version":1,"exportedAt":"2026-11-20T08:00:00.000Z","data":{"exercises":[],"workouts":[],"workoutSets":[],"templates":[],' +
  '"foods":[{"id":1,"name":"Quark","kcal":67,"protein":12,"carbs":4,"fat":0.3}],' +
  '"foodEntries":[{"id":1,"date":"2026-11-19","foodId":1,"amountG":80,"createdAt":1600}],"bodyWeights":[],"settings":[]}}'

describe('K30: Portionen in der Sicherung', () => {
  it('eine alte Sicherung ohne die Felder wird unverändert gelesen', () => {
    const data = validateTableData(parseImport(OLD_BACKUP).data)
    expect(data.foods).toEqual([{ id: 1, name: 'Quark', kcal: 67, protein: 12, carbs: 4, fat: 0.3 }])
    expect(data.foodEntries).toEqual([{ id: 1, date: '2026-11-19', foodId: 1, amountG: 80, createdAt: 1600 }])
  })

  const withPortions: TableData = {
    ...EMPTY,
    foods: [{ id: 1, name: 'Brot', kcal: 250, protein: 8, carbs: 48, fat: 2, portions: [{ label: 'Scheibe', grams: 45.5 }] }],
    foodEntries: [{ id: 1, date: '2026-11-19', foodId: 1, amountG: 91, createdAt: 1, portion: { label: 'Scheibe', grams: 45.5, count: 2 } }],
  }

  it('neue Sicherung: Export → Text → Import liefert die Portionen wertgleich, Version bleibt 1', () => {
    const text = serializeExport(buildExport(withPortions, NOW))
    expect(JSON.parse(text)).toMatchObject({ version: 1 })
    expect(validateTableData(parseImport(text).data)).toEqual(withPortions)
  })

  it('eine Sicherung mit ungültiger Portion wird mit deutscher Meldung abgelehnt', () => {
    const entry = { ...withPortions.foodEntries[0]!, portion: { label: 'Scheibe', grams: 0, count: 2 } }
    const text = JSON.stringify({ ...buildExport(EMPTY, NOW), data: { ...withPortions, foodEntries: [entry] } })
    expect(() => validateTableData(parseImport(text).data)).toThrow(/Tabelle "foodEntries", Index 0, Feld "portion\.grams"/)
  })

  it('Export lässt eine nicht mehr passende portion weg, passende bleiben; die Eingabedaten bleiben unverändert', () => {
    const fits = withPortions.foodEntries[0]!
    const stale = { ...fits, id: 2, amountG: 500 }
    const input: TableData = { ...withPortions, foodEntries: [fits, stale] }
    const out = buildExport(input, NOW).data.foodEntries
    expect(out[0]).toEqual(fits)
    expect(out[1]).toEqual({ id: 2, date: '2026-11-19', foodId: 1, amountG: 500, createdAt: 1 })
    expect(Object.keys(out[1]!)).not.toContain('portion')
    expect(input.foodEntries[1]).toEqual(stale)
  })
})
