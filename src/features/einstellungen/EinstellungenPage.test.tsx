import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  addExercise,
  addFood,
  addFoodEntry,
  addSet,
  addTemplate,
  addWorkout,
  db,
  getAllTableData,
  getSetting,
  setDailyGoal,
  setSetting,
  upsertBodyWeightByDate,
  type TableData,
} from '../../db'
import { makeExercise, makeFood, makeFoodEntry, makeSet, makeTemplate, makeWorkout, resetDb } from '../../db/testing'
import EinstellungenPage from './EinstellungenPage'
import { MAX_IMPORT_BYTES, buildExport } from './exportImport'

const NOW = new Date(2026, 10, 22, 9, 30)

let downloads: { name: string; blob: Blob }[] = []
let lastBlob: Blob | null = null

beforeEach(async () => {
  await resetDb()
  vi.setSystemTime(NOW)
  downloads = []
  lastBlob = null
  vi.stubGlobal('URL', {
    ...URL,
    createObjectURL: (b: Blob) => {
      lastBlob = b
      return 'blob:test'
    },
    revokeObjectURL: () => {},
  })
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    if (lastBlob) downloads.push({ name: this.download, blob: lastBlob })
  })
})

afterEach(async () => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  if (!db.isOpen()) await db.open()
})

/** Füllt alle 8 Tabellen, inkl. templateId ins Leere und Tagesziel. */
async function seedAll() {
  const ex = await addExercise(makeExercise())
  const w = await addWorkout(makeWorkout({ templateId: 999 }))
  await addSet(makeSet(w, ex, { weightKg: 82.5 }))
  await addTemplate(makeTemplate({ items: [{ exerciseId: ex, sets: 3 }] }))
  const f = await addFood(makeFood())
  await addFoodEntry(makeFoodEntry(f, { amountG: 80 }))
  await upsertBodyWeightByDate('2026-01-15', 82.5)
  await setDailyGoal({ kcal: 2500, protein: 150, carbs: 280, fat: 70 })
}

function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(r.error)
    r.readAsText(blob)
  })
}

async function renderPage() {
  const user = userEvent.setup()
  render(<EinstellungenPage />)
  await screen.findByText(/Datensätze$/)
  return user
}

function jsonFile(content: string | object, name = 'fitness-sicherung-2026-11-20.json') {
  return new File([typeof content === 'string' ? content : JSON.stringify(content)], name, { type: 'application/json' })
}

async function upload(user: ReturnType<typeof userEvent.setup>, file: File) {
  await user.upload(screen.getByTestId('import-file'), file)
}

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

function exportOf(data: TableData) {
  return buildExport(data, new Date(2026, 10, 20, 8, 0))
}

const SAVE = 'Sicherung speichern/teilen'
const ARRIVED = 'Datei ist angekommen'

/** Download-Variante (ohne Share): speichern, Download wird ausgelöst, danach Ankunft bestätigen. */
async function downloadAndConfirm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: SAVE }))
  await user.click(await screen.findByRole('button', { name: ARRIVED }))
}

async function createFile(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Daten exportieren' }))
  return screen.findByTestId('export-ready')
}

function stubShare(share: (data: ShareData) => Promise<void>) {
  vi.stubGlobal('navigator', { ...navigator, canShare: () => true, share })
}

describe('Export (zweistufig)', () => {
  it('Leerzustand: noch nie gesichert, 0 Datensätze; leere Datei wird bereitgestellt und heruntergeladen', async () => {
    const user = await renderPage()
    expect(screen.getByText('noch nie')).toBeInTheDocument()
    expect(screen.getByText('0 Datensätze')).toBeInTheDocument()
    const ready = await createFile(user)
    expect(ready).toHaveTextContent('Sicherung bereit: keine Daten')
    expect(downloads).toHaveLength(0)
    await downloadAndConfirm(user)
    await screen.findByText(/Sicherung erstellt: keine Daten/)
    expect(downloads).toHaveLength(1)
  })

  it('Schritt 1 erstellt nur die Datei: Anzahl je Bereich sichtbar, noch kein Download, noch kein Zeitpunkt', async () => {
    await seedAll()
    const user = await renderPage()
    const ready = await createFile(user)
    expect(ready).toHaveTextContent('1 Übungen, 1 Trainings, 1 Sätze, 1 Vorlagen, 1 Lebensmittel, 1 Essenseinträge, 1 Körpergewichte, 1 Einstellungen')
    expect(downloads).toHaveLength(0)
    expect(screen.queryByText(/Sicherung erstellt/)).not.toBeInTheDocument()
    expect(await getSetting('lastExportAt')).toBeUndefined()
  })

  it('ohne Share-Unterstützung: Download mit Dateiname, kompaktem Inhalt und erwarteten Werten; danach „heute“', async () => {
    await seedAll()
    const before = await getAllTableData()
    const user = await renderPage()
    await createFile(user)
    await downloadAndConfirm(user)
    await screen.findByText(/Sicherung erstellt: 1 Übungen/)

    expect(downloads).toHaveLength(1)
    expect(downloads[0]?.name).toBe('fitness-sicherung-2026-11-22.json')
    const text = await readBlob(downloads[0]!.blob)
    expect(text).not.toContain('\n')
    const file = JSON.parse(text)
    expect(file).toMatchObject({ app: 'fitness-pwa', version: 1, exportedAt: NOW.toISOString() })
    // explizit erwartete Seed-Werte, nicht nur Vergleich mit dem Bestand
    expect(file.data.workoutSets[0].weightKg).toBe(82.5)
    expect(file.data.foodEntries[0].amountG).toBe(80)
    expect(file.data.foods[0].name).toBe('Haferflocken')
    expect(file.data.bodyWeights[0].kg).toBe(82.5)
    expect(file.data.settings[0]).toEqual({ key: 'dailyGoal', value: { kcal: 2500, protein: 150, carbs: 280, fat: 70 } })
    expect(file.data.workouts[0].templateId).toBe(999)
    expect(file.data).toEqual(before)

    expect(await getSetting('lastExportAt')).toBe(NOW.getTime())
    await waitFor(() => expect(screen.getByText('heute')).toBeInTheDocument())
  })

  it('share wird synchron im Tap aufgerufen (ohne vorheriges await) und liefert die Datei; danach Zeitpunkt gesetzt', async () => {
    await seedAll()
    const share = vi.fn().mockResolvedValue(undefined)
    stubShare(share)
    const user = await renderPage()
    await createFile(user)

    fireEvent.click(screen.getByRole('button', { name: SAVE }))
    expect(share).toHaveBeenCalledTimes(1) // im selben Tick wie der Klick
    const shared = (share.mock.calls[0]![0] as { files: File[] }).files[0]!
    expect(shared.name).toBe('fitness-sicherung-2026-11-22.json')

    await screen.findByText(/Sicherung erstellt/)
    expect(downloads).toHaveLength(0)
    expect(await getSetting('lastExportAt')).toBe(NOW.getTime())
    expect(screen.queryByTestId('export-ready')).not.toBeInTheDocument()
  })

  it('Download-Variante: nur „Download gestartet“, kein lastExportAt und kein „Sicherung erstellt“ vor der Bestätigung; Bestätigung setzt es', async () => {
    await seedAll()
    const user = await renderPage()
    await createFile(user)
    await user.click(screen.getByRole('button', { name: SAVE }))
    await screen.findByText(/Download gestartet. Prüfe in der Dateien-App\/Downloads, ob die Datei angekommen ist./)
    expect(downloads).toHaveLength(1)
    expect(screen.queryByText(/Sicherung erstellt/)).not.toBeInTheDocument()
    expect(screen.getByText('noch nie')).toBeInTheDocument()
    expect(await getSetting('lastExportAt')).toBeUndefined()

    await user.click(screen.getByRole('button', { name: ARRIVED }))
    await screen.findByText(/Sicherung erstellt: 1 Übungen/)
    expect(await getSetting('lastExportAt')).toBe(NOW.getTime())
    expect(screen.queryByRole('button', { name: ARRIVED })).not.toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('heute')).toBeInTheDocument())
  })

  it('Download-Variante: erneuter Download erlaubt, neue Datei erstellen setzt die Bestätigung zurück', async () => {
    await seedAll()
    const user = await renderPage()
    await createFile(user)
    await user.click(screen.getByRole('button', { name: SAVE }))
    await user.click(await screen.findByRole('button', { name: 'Datei herunterladen' }))
    expect(downloads).toHaveLength(2)
    await user.click(screen.getByRole('button', { name: 'Daten exportieren' }))
    await screen.findByRole('button', { name: SAVE })
    expect(screen.queryByRole('button', { name: ARRIVED })).not.toBeInTheDocument()
    expect(await getSetting('lastExportAt')).toBeUndefined()
  })

  it('navigator.share wirft synchron: Sperre wird freigegeben, Hinweis + Download-Button, erneuter Tipp möglich', async () => {
    await seedAll()
    const share = vi.fn(() => {
      throw new TypeError('kaputt')
    })
    vi.stubGlobal('navigator', { ...navigator, canShare: () => true, share })
    const user = await renderPage()
    await createFile(user)
    fireEvent.click(screen.getByRole('button', { name: SAVE }))
    await screen.findByText(/Das System hat das Teilen nicht erlaubt/)
    expect(await getSetting('lastExportAt')).toBeUndefined()
    // Sperre frei: Download lässt sich sofort auslösen
    await user.click(screen.getByRole('button', { name: 'Datei herunterladen' }))
    await screen.findByText(/Download gestartet/)
    expect(downloads).toHaveLength(1)
  })

  it('Teilen abgebrochen (AbortError): kein Fehler, nichts gesetzt, Button bleibt', async () => {
    await seedAll()
    stubShare(() => Promise.reject(new DOMException('abgebrochen', 'AbortError')))
    const user = await renderPage()
    await createFile(user)
    await user.click(screen.getByRole('button', { name: SAVE }))
    await waitFor(() => expect(screen.getByRole('button', { name: SAVE })).toBeInTheDocument())
    expect(screen.queryByText(/Sicherung erstellt/)).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByText(/nicht erlaubt/)).not.toBeInTheDocument()
    expect(await getSetting('lastExportAt')).toBeUndefined()
    expect(downloads).toHaveLength(0)
  })

  it('Teilen nicht erlaubt (NotAllowedError): Hinweis + Download-Button; erst der Download setzt den Zeitpunkt', async () => {
    await seedAll()
    stubShare(() => Promise.reject(new DOMException('keine Geste', 'NotAllowedError')))
    const user = await renderPage()
    await createFile(user)
    await user.click(screen.getByRole('button', { name: SAVE }))

    await screen.findByText(/Das System hat das Teilen nicht erlaubt/)
    expect(screen.queryByText(/Sicherung erstellt/)).not.toBeInTheDocument()
    expect(await getSetting('lastExportAt')).toBeUndefined()
    expect(downloads).toHaveLength(0)

    await user.click(screen.getByRole('button', { name: 'Datei herunterladen' }))
    await user.click(await screen.findByRole('button', { name: ARRIVED }))
    await screen.findByText(/Sicherung erstellt/)
    expect(downloads).toHaveLength(1)
    expect(await getSetting('lastExportAt')).toBe(NOW.getTime())
  })

  it('Doppeltipp auf „Daten exportieren“ erstellt nur eine Datei; Doppeltipp auf Speichern teilt nur einmal', async () => {
    await seedAll()
    const share = vi.fn().mockResolvedValue(undefined)
    stubShare(share)
    await renderPage()
    const transaction = vi.spyOn(db, 'transaction')
    const button = screen.getByRole('button', { name: 'Daten exportieren' })
    fireEvent.click(button)
    fireEvent.click(button)
    await screen.findByTestId('export-ready')
    expect(transaction).toHaveBeenCalledTimes(1)

    const save = screen.getByRole('button', { name: SAVE })
    fireEvent.click(save)
    fireEvent.click(save)
    await screen.findByText(/Sicherung erstellt/)
    expect(share).toHaveBeenCalledTimes(1)
  })

  it('Zeitpunkt lässt sich nicht speichern: eigener Hinweis statt „konnte nicht erstellt werden“', async () => {
    await seedAll()
    const user = await renderPage()
    await createFile(user)
    vi.spyOn(db.settings, 'put').mockRejectedValue(new Error('kaputt'))
    await downloadAndConfirm(user)
    await screen.findByText(/Zeitpunkt der letzten Sicherung konnte nicht gespeichert werden/)
    expect(screen.queryByText(/konnte nicht erstellt werden/)).not.toBeInTheDocument()
    expect(downloads).toHaveLength(1)
  })

  it('Datei erstellen scheitert (Lesefehler): Fehlermeldung, kein Speichern-Button', async () => {
    await seedAll()
    const user = await renderPage()
    vi.spyOn(db, 'transaction').mockRejectedValue(new Error('kaputt'))
    await user.click(screen.getByRole('button', { name: 'Daten exportieren' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Die Sicherung konnte nicht erstellt werden.')
    expect(screen.queryByRole('button', { name: SAVE })).not.toBeInTheDocument()
  })

  it('Download scheitert technisch: Fehlermeldung, nichts gesetzt', async () => {
    await seedAll()
    const user = await renderPage()
    await createFile(user)
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: () => {
        throw new Error('kein Speicher')
      },
      revokeObjectURL: () => {},
    })
    await user.click(screen.getByRole('button', { name: SAVE }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Die Datei konnte nicht gespeichert werden.')
    expect(await getSetting('lastExportAt')).toBeUndefined()
  })

  it('Datei über 20 MB: deutliche Warnung, dass sie sich nicht wieder importieren lässt', async () => {
    await setSetting('big', 'x'.repeat(MAX_IMPORT_BYTES + 1024))
    const user = await renderPage()
    const ready = await createFile(user)
    expect(within(ready).getByRole('alert')).toHaveTextContent('größer als 20 MB und lässt sich in dieser App nicht wieder importieren')
  })

  it('kleine Datei: keine Größenwarnung', async () => {
    await seedAll()
    const user = await renderPage()
    const ready = await createFile(user)
    expect(within(ready).queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('Import: Hinweistext', () => {
  it('„20 MB“ mit geschütztem Leerzeichen, damit „MB.“ nicht allein umbricht', async () => {
    await renderPage()
    // findByText normalisiert Leerzeichen (auch \u00A0), deshalb textContent direkt pr\u00FCfen
    const hint = await screen.findByText(/Maximal 20/)
    expect(hint.textContent).toContain('Maximal 20\u00A0MB.')
  })
})

describe('Round-Trip (K13)', () => {
  it('Export, Datenbank leeren, Import: alle 8 Tabellen deep-equal inkl. ids und templateId ins Leere', async () => {
    await seedAll()
    const original = await getAllTableData()
    for (const name of Object.keys(original) as (keyof TableData)[]) expect(original[name].length).toBeGreaterThan(0)
    expect(original.workouts[0]?.templateId).toBe(999)

    const user = await renderPage()
    await createFile(user)
    await downloadAndConfirm(user)
    await screen.findByText(/Sicherung erstellt/)
    const text = await readBlob(downloads[0]!.blob)

    await resetDb()
    expect((await getAllTableData()).exercises).toEqual([])

    await upload(user, jsonFile(text))
    await screen.findByTestId('import-preview')
    await user.click(screen.getByRole('button', { name: /Aktuelle Daten ersetzen/ }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Ersetzen' }))
    await screen.findByText(/Daten wiederhergestellt/)

    // lastExportAt wurde NACH dem Export gesetzt und ist deshalb nicht Teil der Sicherung
    expect(await getAllTableData()).toEqual(original)
  })
})

describe('Import: Fehler (Bestand bleibt unverändert)', () => {
  const valid = () => exportOf({ ...EMPTY, foods: [{ id: 1, name: 'Quark', kcal: 67, protein: 12, carbs: 4, fat: 0.3 }] })

  it.each([
    ['kein JSON', 'Hallo Welt', /kein lesbares JSON/],
    ['fremde App', { ...valid(), app: 'andere' }, /nicht aus dieser App/],
    ['falsche Version', { ...valid(), version: 2 }, /Version 2/],
    ['fehlende Tabelle', { ...valid(), data: { ...valid().data, foodEntries: undefined } }, /fehlen Bereiche: Essenseinträge/],
    [
      'ungültiger Datensatz',
      { ...valid(), data: { ...valid().data, foods: [{ id: 1, name: 'Quark', kcal: -5, protein: 0, carbs: 0, fat: 0 }] } },
      /Tabelle "foods", Index 0, Feld "kcal"/,
    ],
  ])('%s: deutsche Meldung, keine Vorschau, Daten unverändert', async (_n, content, message) => {
    await seedAll()
    const before = await getAllTableData()
    const user = await renderPage()
    await upload(user, jsonFile(content as string | object))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(message)
    expect(alert).toHaveTextContent('Es wurde nichts geändert.')
    expect(screen.queryByTestId('import-preview')).not.toBeInTheDocument()
    expect(await getAllTableData()).toEqual(before)
  })

  it('Datei über 20 MB: abgelehnt, Datei wird nicht gelesen, Bestand unverändert', async () => {
    await seedAll()
    const before = await getAllTableData()
    const user = await renderPage()
    const big = jsonFile(exportOf(EMPTY))
    Object.defineProperty(big, 'size', { value: MAX_IMPORT_BYTES + 1 })
    const read = vi.fn(() => Promise.resolve('{}'))
    Object.defineProperty(big, 'text', { value: read })
    await upload(user, big)
    expect(await screen.findByRole('alert')).toHaveTextContent('mehr als 20 MB')
    expect(read).not.toHaveBeenCalled()
    expect(screen.queryByTestId('import-preview')).not.toBeInTheDocument()
    expect(await getAllTableData()).toEqual(before)
  })

  it('Datei mit genau 20 MB wird noch akzeptiert (Vorschau)', async () => {
    const user = await renderPage()
    const edge = jsonFile(exportOf(EMPTY))
    Object.defineProperty(edge, 'size', { value: MAX_IMPORT_BYTES })
    await upload(user, edge)
    await screen.findByTestId('import-preview')
  })

  it('zwei Dateien nacheinander: nur das Ergebnis der jüngsten Wahl zählt, auch wenn die erste langsamer lädt', async () => {
    const user = await renderPage()
    const first = jsonFile(
      exportOf({ ...EMPTY, foods: [{ id: 1, name: 'Quark', kcal: 67, protein: 12, carbs: 4, fat: 0.3 }] }),
      'langsam.json',
    )
    const firstText = await readBlob(first)
    Object.defineProperty(first, 'text', { value: () => new Promise<string>((res) => setTimeout(() => res(firstText), 250)) })
    const second = jsonFile(exportOf(EMPTY), 'schnell.json')
    await upload(user, first)
    await upload(user, second)
    const preview = await screen.findByTestId('import-preview')
    expect(preview).toHaveTextContent('Datei: schnell.json')
    await new Promise((r) => setTimeout(r, 400))
    expect(screen.getByTestId('import-preview')).toHaveTextContent('Datei: schnell.json')
    expect(within(screen.getByTestId('import-preview')).getByText('Lebensmittel').closest('li')).toHaveTextContent('0')
  })

  it('Schreibfehler mitten im Import: Fehlermeldung, alter Bestand komplett erhalten (Rollback)', async () => {
    await seedAll()
    const before = await getAllTableData()
    const user = await renderPage()
    const replacement = exportOf({ ...EMPTY, exercises: [{ id: 77, name: 'Neu', muscleGroup: 'Brust', createdAt: 1 }], settings: [{ key: 'x', value: 1 }] })
    await upload(user, jsonFile(replacement))
    await screen.findByTestId('import-preview')

    type Bulk = { bulkAdd: (this: { name: string }, ...args: unknown[]) => Promise<unknown> }
    const proto = Object.getPrototypeOf(db.settings) as Bulk
    const original = proto.bulkAdd
    const spy = vi.spyOn(proto, 'bulkAdd').mockImplementation(function (this: { name: string }, ...args: unknown[]) {
      if (this.name === 'settings') return Promise.reject(new Error('Speicher voll'))
      return original.apply(this, args)
    })

    await user.click(screen.getByRole('button', { name: /Aktuelle Daten ersetzen/ }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Ersetzen' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Deine bisherigen Daten sind unverändert.')
    expect(spy).toHaveBeenCalled()
    vi.restoreAllMocks()
    expect(await getAllTableData()).toEqual(before)

    // zweiter Versuch mit derselben Datei klappt
    await upload(user, jsonFile(replacement))
    await screen.findByTestId('import-preview')
    await user.click(screen.getByRole('button', { name: /Aktuelle Daten ersetzen/ }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Ersetzen' }))
    await screen.findByText(/Daten wiederhergestellt/)
    expect((await getAllTableData()).exercises.map((e) => e.name)).toEqual(['Neu'])
  })
})

describe('Import: Vorschau und Sicherheitsabfrage', () => {
  it('Vorschau nennt Exportdatum und Anzahl je Tabelle; ersetzt wird erst nach Bestätigung', async () => {
    await seedAll()
    const before = await getAllTableData()
    const user = await renderPage()
    const incoming = exportOf({
      ...EMPTY,
      foods: [
        { id: 1, name: 'Quark', kcal: 67, protein: 12, carbs: 4, fat: 0.3 },
        { id: 2, name: 'Reis', kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 },
      ],
    })
    await upload(user, jsonFile(incoming))
    const preview = await screen.findByTestId('import-preview')
    expect(within(preview).getByText('Lebensmittel').closest('li')).toHaveTextContent('2')
    expect(within(preview).getByText('Übungen').closest('li')).toHaveTextContent('0')
    expect(within(preview).getByText('Erstellt').closest('li')).toHaveTextContent('20. November 2026')
    expect(screen.getByText(/Aktuell gespeichert: 1 Übungen/)).toBeInTheDocument()
    // noch nichts ersetzt
    expect(await getAllTableData()).toEqual(before)

    await user.click(screen.getByRole('button', { name: /Aktuelle Daten ersetzen/ }))
    const dialog = screen.getByRole('alertdialog')
    expect(dialog).toHaveTextContent('Aktuelle Daten werden ersetzt')
    expect(dialog).toHaveTextContent('Deine 8 gespeicherten Datensätze werden durch 2 aus der Sicherung ersetzt')
    expect(await getAllTableData()).toEqual(before)

    await user.click(within(dialog).getByRole('button', { name: 'Ersetzen' }))
    await screen.findByText(/Daten wiederhergestellt: 2 Lebensmittel\./)
    const after = await getAllTableData()
    expect(after.foods.map((f) => f.name)).toEqual(['Quark', 'Reis'])
    expect(after.exercises).toEqual([])
  })

  it('Abbrechen im Dialog ändert nichts; die Vorschau bleibt, „Abbrechen“ in der Vorschau schließt sie', async () => {
    await seedAll()
    const before = await getAllTableData()
    const user = await renderPage()
    await upload(user, jsonFile(exportOf(EMPTY)))
    await screen.findByTestId('import-preview')

    await user.click(screen.getByRole('button', { name: /Aktuelle Daten ersetzen/ }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Abbrechen' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(await getAllTableData()).toEqual(before)
    expect(screen.getByTestId('import-preview')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(screen.queryByTestId('import-preview')).not.toBeInTheDocument()
    expect(await getAllTableData()).toEqual(before)
  })

  it('leere Sicherung warnt deutlich, dass alle Daten gelöscht würden', async () => {
    await seedAll()
    const user = await renderPage()
    await upload(user, jsonFile(exportOf(EMPTY)))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Diese Sicherung ist leer. Beim Import würden alle deine Daten gelöscht.')
  })
})

describe('Speicherstatus', () => {
  it('ohne Persistenz: Hinweis und Button, der die Anfrage stellt; mit Persistenz kein Hinweis', async () => {
    const persist = vi.fn().mockResolvedValue(true)
    const persisted = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true)
    vi.stubGlobal('navigator', { ...navigator, storage: { persist, persisted } })
    const user = await renderPage()
    expect(screen.getByText('Daten können vom System gelöscht werden – regelmäßig exportieren.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Dauerhaften Speicher anfordern' }))
    expect(persist).toHaveBeenCalledTimes(1)
    await screen.findByText('Der Speicher ist jetzt als dauerhaft markiert.')
    await waitFor(() =>
      expect(screen.queryByText(/Daten können vom System gelöscht werden/)).not.toBeInTheDocument(),
    )
  })
})

describe('lastExportAt im Round-Trip', () => {
  const T0 = new Date(2026, 10, 10, 12).getTime()

  async function exportAndRead(user: ReturnType<typeof userEvent.setup>) {
    await createFile(user)
    await downloadAndConfirm(user)
    await screen.findByText(/Sicherung erstellt/)
    return readBlob(downloads[0]!.blob)
  }

  async function importText(user: ReturnType<typeof userEvent.setup>, text: string) {
    await upload(user, jsonFile(text))
    await screen.findByTestId('import-preview')
    await user.click(screen.getByRole('button', { name: /Aktuelle Daten ersetzen/ }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Ersetzen' }))
    await screen.findByText(/Daten wiederhergestellt/)
  }

  it('die Sicherung enthält den VORHERIGEN Wert; nach dem Import steht der Wert aus der Sicherung, nicht „jetzt“', async () => {
    await addFood(makeFood())
    await setSetting('lastExportAt', T0)
    const user = await renderPage()
    expect(screen.getByText('vor 12 Tagen')).toBeInTheDocument()

    const text = await exportAndRead(user)
    const inFile = JSON.parse(text).data.settings.find((s: { key: string }) => s.key === 'lastExportAt')
    expect(inFile).toEqual({ key: 'lastExportAt', value: T0 })
    expect(await getSetting('lastExportAt')).toBe(NOW.getTime())
    await waitFor(() => expect(screen.getByText('heute')).toBeInTheDocument())

    await importText(user, text)
    expect(await getSetting('lastExportAt')).toBe(T0)
    await waitFor(() => expect(screen.getByText('vor 12 Tagen')).toBeInTheDocument())
  })

  it('erste Sicherung enthält keinen Wert; nach dem Import steht dort wieder „noch nie“', async () => {
    await addFood(makeFood())
    const user = await renderPage()
    const text = await exportAndRead(user)
    expect(JSON.parse(text).data.settings.some((s: { key: string }) => s.key === 'lastExportAt')).toBe(false)
    expect(await getSetting('lastExportAt')).toBe(NOW.getTime())

    await importText(user, text)
    expect(await getSetting('lastExportAt')).toBeUndefined()
    await waitFor(() => expect(screen.getByText('noch nie')).toBeInTheDocument())
  })
})

describe('Export bei Lesefehler und Blob-URL', () => {
  it('Daten nicht lesbar: Grund statt endlosem „Lädt …“, Export gesperrt; „Erneut laden“ stellt alles wieder her', async () => {
    await addFood(makeFood())
    db.close()
    const user = userEvent.setup()
    render(<EinstellungenPage />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Die Daten konnten nicht gelesen werden.')
    expect(screen.getByText('Nicht lesbar')).toBeInTheDocument()
    expect(screen.queryByText('Lädt …')).not.toBeInTheDocument()
    expect(screen.getByText(/Der Export ist nicht möglich/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Daten exportieren' })).toBeDisabled()

    await db.open()
    await user.click(screen.getByRole('button', { name: 'Erneut laden' }))
    expect(await screen.findByText('1 Datensätze')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByText(/Der Export ist nicht möglich/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Daten exportieren' })).toBeEnabled()
  })

  it('Daten nicht lesbar: Import gesperrt (kein „0 Datensätze“-Ersetzen), Hinweis; nach „Erneut laden“ wieder möglich; Bestand unverändert', async () => {
    await seedAll()
    const before = await getAllTableData()
    db.close()
    const user = userEvent.setup()
    render(<EinstellungenPage />)
    await screen.findByText('Nicht lesbar')
    expect(screen.getByRole('button', { name: 'Sicherung importieren' })).toBeDisabled()
    expect(screen.getByText(/Der Import ist nicht möglich, solange die aktuellen Daten nicht gelesen werden können/)).toBeInTheDocument()

    await db.open()
    await user.click(screen.getByRole('button', { name: 'Erneut laden' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Sicherung importieren' })).toBeEnabled())
    expect(screen.queryByText(/Der Import ist nicht möglich/)).not.toBeInTheDocument()
    expect(await getAllTableData()).toEqual(before)
  })

  it('„Zuerst aktuelle Daten sichern“: erzeugt die Sicherung (bereit), Vorschau bleibt, Bestand unverändert, Import weiter nur nach Bestätigung', async () => {
    await seedAll()
    const before = await getAllTableData()
    const user = await renderPage()
    await upload(user, jsonFile(exportOf(EMPTY)))
    await screen.findByTestId('import-preview')
    expect(screen.getByText(/Danach kannst du den Import fortsetzen/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Zuerst aktuelle Daten sichern' }))
    const ready = await screen.findByTestId('export-ready')
    expect(ready).toHaveTextContent('Sicherung bereit: 1 Übungen')
    expect(screen.getByRole('button', { name: SAVE })).toBeInTheDocument()
    expect(screen.getByTestId('import-preview')).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(await getAllTableData()).toEqual(before)
    expect(await getSetting('lastExportAt')).toBeUndefined()

    // Import weiterhin nur nach Bestätigung
    await user.click(screen.getByRole('button', { name: /Aktuelle Daten ersetzen/ }))
    const dialog = screen.getByRole('alertdialog')
    expect(await getAllTableData()).toEqual(before)
    await user.click(within(dialog).getByRole('button', { name: 'Abbrechen' }))
    expect(await getAllTableData()).toEqual(before)
    await user.click(screen.getByRole('button', { name: /Aktuelle Daten ersetzen/ }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Ersetzen' }))
    await screen.findByText(/Daten wiederhergestellt/)
    expect((await getAllTableData()).exercises).toEqual([])
  })

  it('Sichern vor Import: Zweitschritt-Button direkt in der Vorschau; Ersetzen ohne Speichern warnt im Dialog', async () => {
    await seedAll()
    const user = await renderPage()
    await upload(user, jsonFile(exportOf(EMPTY)))
    const previewBox = await screen.findByTestId('import-preview')
    await user.click(screen.getByRole('button', { name: 'Zuerst aktuelle Daten sichern' }))
    const ready = await screen.findByTestId('export-ready')
    expect(previewBox).toContainElement(ready)
    expect(within(previewBox).getByRole('button', { name: SAVE })).toBeInTheDocument()
    expect(screen.getAllByTestId('export-ready')).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: /Aktuelle Daten ersetzen/ }))
    expect(within(screen.getByRole('alertdialog')).getByText(/Du hast die Sicherung noch nicht gespeichert. Sie geht beim Ersetzen verloren./)).toBeInTheDocument()
  })

  it('Sichern vor Import: nach erfolgreichem Teilen keine Warnung im Dialog', async () => {
    await seedAll()
    stubShare(() => Promise.resolve())
    const user = await renderPage()
    await upload(user, jsonFile(exportOf(EMPTY)))
    await screen.findByTestId('import-preview')
    await user.click(screen.getByRole('button', { name: 'Zuerst aktuelle Daten sichern' }))
    await user.click(await screen.findByRole('button', { name: SAVE }))
    await screen.findByText(/Sicherung erstellt/)
    expect(screen.queryByTestId('export-ready')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Aktuelle Daten ersetzen/ }))
    const dialog = screen.getByRole('alertdialog')
    expect(within(dialog).queryByText(/noch nicht gespeichert/)).not.toBeInTheDocument()
  })

  it('Sichern vor Import: nach bestätigtem Download keine Warnung, vor der Bestätigung schon', async () => {
    await seedAll()
    const user = await renderPage()
    await upload(user, jsonFile(exportOf(EMPTY)))
    await screen.findByTestId('import-preview')
    await user.click(screen.getByRole('button', { name: 'Zuerst aktuelle Daten sichern' }))
    await user.click(await screen.findByRole('button', { name: SAVE }))
    await screen.findByRole('button', { name: ARRIVED })
    await user.click(screen.getByRole('button', { name: /Aktuelle Daten ersetzen/ }))
    expect(within(screen.getByRole('alertdialog')).getByText(/noch nicht gespeichert/)).toBeInTheDocument()
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Abbrechen' }))
    await user.click(screen.getByRole('button', { name: ARRIVED }))
    await screen.findByText(/Sicherung erstellt/)
    await user.click(screen.getByRole('button', { name: /Aktuelle Daten ersetzen/ }))
    expect(within(screen.getByRole('alertdialog')).queryByText(/noch nicht gespeichert/)).not.toBeInTheDocument()
  })

  it('Teilen läuft (Promise hängt): Export und Ersetzen gesperrt; spätes Ende liefert die Sicherung korrekt aus', async () => {
    await seedAll()
    let finish: () => void = () => {}
    stubShare(() => new Promise<void>((resolve) => (finish = resolve)))
    const user = await renderPage()
    await createFile(user)
    fireEvent.click(screen.getByRole('button', { name: SAVE }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Daten exportieren' })).toBeDisabled())
    fireEvent.click(screen.getByRole('button', { name: 'Daten exportieren' }))
    expect(screen.getAllByTestId('export-ready')).toHaveLength(1)
    expect(await getSetting('lastExportAt')).toBeUndefined()

    finish()
    await screen.findByText(/Sicherung erstellt/)
    expect(await getSetting('lastExportAt')).toBe(NOW.getTime())
    expect(screen.getByRole('button', { name: 'Daten exportieren' })).toBeEnabled()
  })

  it('scrollIntoView: genau einmal nach „Zuerst aktuelle Daten sichern“ (center), nicht ohne Vorschau', async () => {
    await seedAll()
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    try {
      const user = await renderPage()
      // ohne Vorschau: Export oben erzeugt keinen Scroll
      await createFile(user)
      expect(scroll).not.toHaveBeenCalled()

      await upload(user, jsonFile(exportOf(EMPTY)))
      await screen.findByTestId('import-preview')
      // Achtung: Das obere ready (createFile) wandert beim Öffnen der Vorschau sofort in die Vorschau; es zählt erst das NEUE ready.
      // Deshalb auf das beobachtete Ergebnis (den Scroll-Aufruf) warten, nicht auf die Position des Blocks.
      await user.click(screen.getByRole('button', { name: 'Zuerst aktuelle Daten sichern' }))
      await waitFor(() => expect(scroll).toHaveBeenCalledTimes(1))
      expect(screen.getByTestId('import-preview')).toContainElement(screen.getByTestId('export-ready'))
      expect(scroll.mock.calls[0]?.[0]).toMatchObject({ block: 'center' })
      expect(scroll.mock.instances[0]).toBe(screen.getByTestId('export-ready'))

      // weitere Renders (Download-Hinweis) scrollen nicht erneut
      await user.click(screen.getByRole('button', { name: SAVE }))
      await screen.findByRole('button', { name: ARRIVED })
      expect(scroll).toHaveBeenCalledTimes(1)
    } finally {
      delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView
    }
  })

  it('scrollIntoView: ohne vorheriges oberes ready (null → ready) genau einmal, auf den Block in der Vorschau', async () => {
    await seedAll()
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    try {
      const user = await renderPage()
      await upload(user, jsonFile(exportOf(EMPTY)))
      await screen.findByTestId('import-preview')
      expect(scroll).not.toHaveBeenCalled()
      await user.click(screen.getByRole('button', { name: 'Zuerst aktuelle Daten sichern' }))
      await waitFor(() => expect(scroll).toHaveBeenCalledTimes(1))
      expect(scroll.mock.instances[0]).toBe(screen.getByTestId('export-ready'))
      expect(screen.getByTestId('import-preview')).toContainElement(screen.getByTestId('export-ready'))
    } finally {
      delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView
    }
  })

  it('scrollIntoView fehlt (jsdom): kein Fehler beim Sichern vor Import', async () => {
    await seedAll()
    expect(typeof Element.prototype.scrollIntoView).not.toBe('function')
    const user = await renderPage()
    await upload(user, jsonFile(exportOf(EMPTY)))
    await screen.findByTestId('import-preview')
    await user.click(screen.getByRole('button', { name: 'Zuerst aktuelle Daten sichern' }))
    expect(await screen.findByTestId('export-ready')).toBeInTheDocument()
  })

  it('die Blob-URL wird nicht nach 10 s widerrufen, sondern erst beim Verlassen der Seite', async () => {
    await addFood(makeFood())
    const revoke = vi.fn()
    vi.stubGlobal('URL', { ...URL, createObjectURL: () => 'blob:gross', revokeObjectURL: revoke })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const user = userEvent.setup()
    const view = render(<EinstellungenPage />)
    await screen.findByText(/Datensätze$/)
    await createFile(user)
    await downloadAndConfirm(user)
    await screen.findByText(/Sicherung erstellt/)

    await new Promise((r) => setTimeout(r, 50))
    expect(revoke).not.toHaveBeenCalled()
    view.unmount()
    expect(revoke).toHaveBeenCalledWith('blob:gross')
  })
})

describe('Import: Prototype-Pollution und riesige Arrays (Bestand bleibt unverändert)', () => {
  const EMPTY_TABLES = '"exercises":[],"workouts":[],"workoutSets":[],"templates":[],"foods":[],"foodEntries":[],"bodyWeights":[],"settings":[]'
  const HEAD = '{"app":"fitness-pwa","version":1,"exportedAt":"2026-11-20T08:00:00.000Z","data":'

  async function expectRejected(text: string, message: RegExp) {
    await seedAll()
    const before = await getAllTableData()
    const user = await renderPage()
    await upload(user, jsonFile(text))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(message)
    expect(alert).toHaveTextContent('Es wurde nichts geändert.')
    expect(screen.queryByTestId('import-preview')).not.toBeInTheDocument()
    expect(await getAllTableData()).toEqual(before)
    expect(({} as Record<string, unknown>)['polluted']).toBeUndefined()
  }

  it('Datensatz mit "__proto__"-Schlüssel: unbekannte Schlüssel werden verworfen, nichts wird verschmutzt, gespeichert werden nur bekannte Felder', async () => {
    const row = '{"id":1,"name":"Quark","kcal":67,"protein":12,"carbs":4,"fat":0.3,"__proto__":{"polluted":true}}'
    const text = `${HEAD}{${EMPTY_TABLES.replace('"foods":[]', `"foods":[${row}]`)}}}`
    await seedAll()
    const user = await renderPage()
    await upload(user, jsonFile(text))
    await screen.findByTestId('import-preview')
    await user.click(screen.getByRole('button', { name: /Aktuelle Daten ersetzen/ }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Ersetzen' }))
    await screen.findByText(/Daten wiederhergestellt/)
    const stored = (await getAllTableData()).foods
    expect(stored).toEqual([{ id: 1, name: 'Quark', kcal: 67, protein: 12, carbs: 4, fat: 0.3 }])
    expect(Object.keys(stored[0]!)).not.toContain('__proto__')
    expect(Object.getPrototypeOf(stored[0]!)).toBe(Object.prototype)
    expect(({} as Record<string, unknown>)['polluted']).toBeUndefined()
  })

  it('"__proto__" als Tabellenname liefert keine geerbten Tabellen: Bereich fehlt, abgelehnt', async () => {
    const tables = EMPTY_TABLES.replace('"exercises":[],', '')
    await expectRejected(`${HEAD}{${tables},"__proto__":{"exercises":[]}}}`, /fehlen Bereiche: Übungen/)
  })

  it('riesiges Array mit ungültigen Einträgen (300 000) wird mit Meldung zur Tabelle abgelehnt', async () => {
    const huge = `[${'0,'.repeat(299_999)}0]`
    await expectRejected(`${HEAD}{${EMPTY_TABLES.replace('"foods":[]', `"foods":${huge}`)}}}`, /foods/)
  })
})
