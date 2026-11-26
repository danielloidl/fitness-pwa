import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getAllBodyWeights, todayDateString, upsertBodyWeightByDate } from '../../db'
import { makeBodyWeight, resetDb } from '../../db/testing'
import { db } from '../../db'
import type { LineChartPoint } from '../../ui'
import GewichtPage from './GewichtPage'

// Das Diagramm selbst (recharts) wird ersetzt; die Daten, die es bekommt, werden geprüft.
const chartProps = vi.hoisted(() => ({ last: undefined as unknown }))
vi.mock('../../ui/LineChartInner', () => ({
  default: (props: { data: LineChartPoint[]; unit: string }) => {
    chartProps.last = props
    return <div data-testid="chart" />
  },
}))

beforeEach(async () => {
  await resetDb()
  chartProps.last = undefined
})
afterEach(async () => {
  vi.unstubAllGlobals()
  // Tests, die die Datenbank schließen, dürfen den nächsten Test nicht beeinflussen
  if (!db.isOpen()) await db.open()
  await resetDb()
})

const NBSP = String.fromCharCode(0xa0)
// Testing Library normalisiert Leerraum (auch das geschützte Leerzeichen) zu einem normalen Leerzeichen.
const kg = (s: string) => `${s} kg`
// Rohtext (textContent) behält das geschützte Leerzeichen zwischen Wert und Einheit.
const kgRaw = (s: string) => `${s}${NBSP}kg`

/** M2: Wert und Datum des letzten Eintrags stehen in der Hero-Karte (vorher ein Satz „Letzter Eintrag: …“). */
async function latest(value: string, day?: string) {
  await waitFor(() => {
    const hero = screen.getByTestId('current-weight')
    expect(within(hero).getByText(kg(value))).toBeInTheDocument()
    if (day) expect(within(hero).getByText(`Letzter Eintrag am ${day}`)).toBeInTheDocument()
  })
}

describe('Leerzustand', () => {
  it('zeigt „Noch kein Gewicht eingetragen“ mit Button, der das Sheet öffnet', async () => {
    const user = userEvent.setup()
    render(<GewichtPage />)
    expect(await screen.findByText('Noch kein Gewicht eingetragen')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Gewicht eintragen' }))
    expect(await screen.findByRole('dialog', { name: 'Gewicht eintragen' })).toBeInTheDocument()
  })
})

describe('Erfassen', () => {
  it('speichert mit Komma, schließt das Sheet und zeigt Liste und Kopfzeile', async () => {
    const user = userEvent.setup()
    render(<GewichtPage />)
    await user.click(await screen.findByRole('button', { name: 'Gewicht eintragen' }))
    const dialog = await screen.findByRole('dialog')
    const field = within(dialog).getByLabelText('Gewicht')
    expect(field).toHaveAttribute('inputmode', 'decimal')
    await user.type(field, '82,4')
    await user.click(within(dialog).getByRole('button', { name: 'Speichern' }))

    await latest('82,4')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const rows = await getAllBodyWeights()
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ date: todayDateString(), kg: 82.4 })
  })

  it('belegt das Feld mit dem letzten Wert vor', async () => {
    await upsertBodyWeightByDate('2026-01-01', 80)
    await upsertBodyWeightByDate('2026-03-01', 81.5)
    const user = userEvent.setup()
    render(<GewichtPage />)
    await user.click(await screen.findByRole('button', { name: 'Gewicht eintragen' }))
    expect(within(await screen.findByRole('dialog')).getByLabelText('Gewicht')).toHaveValue('81,5')
  })

  it.each([
    ['', 'Bitte ein Gewicht eingeben.'],
    ['abc', 'Bitte eine Zahl eingeben, z. B. 82,4.'],
    ['0', 'Das Gewicht muss größer als 0 sein.'],
  ])('zeigt für „%s“ einen Feldfehler und speichert nichts', async (input, message) => {
    const user = userEvent.setup()
    render(<GewichtPage />)
    await user.click(await screen.findByRole('button', { name: 'Gewicht eintragen' }))
    const dialog = await screen.findByRole('dialog')
    if (input) await user.type(within(dialog).getByLabelText('Gewicht'), input)
    await user.click(within(dialog).getByRole('button', { name: 'Speichern' }))
    expect(await within(dialog).findByText(message)).toBeInTheDocument()
    expect(await getAllBodyWeights()).toHaveLength(0)
  })

  it('zeigt einen verständlichen Fehler bei leerem Datum', async () => {
    const user = userEvent.setup()
    render(<GewichtPage />)
    await user.click(await screen.findByRole('button', { name: 'Gewicht eintragen' }))
    const dialog = await screen.findByRole('dialog')
    await user.clear(within(dialog).getByLabelText('Datum'))
    await user.type(within(dialog).getByLabelText('Gewicht'), '80')
    await user.click(within(dialog).getByRole('button', { name: 'Speichern' }))
    expect(await within(dialog).findByText('Bitte ein Datum wählen.')).toBeInTheDocument()
    expect(await getAllBodyWeights()).toHaveLength(0)
  })

  it('zeigt einen deutschen Fehler, wenn die Datenschicht ablehnt', async () => {
    const user = userEvent.setup()
    render(<GewichtPage />)
    await user.click(await screen.findByRole('button', { name: 'Gewicht eintragen' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText('Gewicht'), '80')
    // Datenbank schließen: Schreiben scheitert mit einem unerwarteten Fehler
    db.close()
    await user.click(within(dialog).getByRole('button', { name: 'Speichern' }))
    expect(await within(dialog).findByText('Das hat leider nicht geklappt. Bitte versuche es noch einmal.')).toBeInTheDocument()
    await db.open()
  })
})

describe('Pro Tag ein Eintrag', () => {
  it('sagt vorher, dass ein vorhandener Eintrag ersetzt wird, belegt vor und überschreibt', async () => {
    const today = todayDateString()
    await upsertBodyWeightByDate(today, 83)
    const user = userEvent.setup()
    render(<GewichtPage />)
    await user.click(await screen.findByRole('button', { name: 'Gewicht eintragen' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(/gibt es schon einen Eintrag/)).toHaveTextContent(`${kg('83')}). Speichern ersetzt ihn.`)
    const field = within(dialog).getByLabelText('Gewicht')
    expect(field).toHaveValue('83')
    await user.clear(field)
    await user.type(field, '82,6')
    await user.click(within(dialog).getByRole('button', { name: 'Ersetzen' }))

    await latest('82,6')
    const rows = await getAllBodyWeights()
    expect(rows).toHaveLength(1)
    expect(rows[0]!.kg).toBe(82.6)
  })

  it('zeigt den Hinweis auch, wenn das Datum auf einen belegten Tag geändert wird', async () => {
    await upsertBodyWeightByDate('2026-02-10', 79.5)
    const user = userEvent.setup()
    render(<GewichtPage />)
    await user.click(await screen.findByRole('button', { name: 'Gewicht eintragen' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).queryByText(/gibt es schon einen Eintrag/)).not.toBeInTheDocument()
    const date = within(dialog).getByLabelText('Datum')
    await user.clear(date)
    await user.type(date, '2026-02-10')
    expect(await within(dialog).findByText(/gibt es schon einen Eintrag/)).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Gewicht')).toHaveValue('79,5')
  })
})

describe('Datumswechsel und Eingabeschutz', () => {
  it('überschreibt einen selbst getippten Wert beim Datumswechsel nicht', async () => {
    await upsertBodyWeightByDate('2026-02-10', 79.5)
    const user = userEvent.setup()
    render(<GewichtPage />)
    await user.click(await screen.findByRole('button', { name: 'Gewicht eintragen' }))
    const dialog = await screen.findByRole('dialog')
    const field = within(dialog).getByLabelText('Gewicht')
    await user.clear(field)
    await user.type(field, '81,2')
    const date = within(dialog).getByLabelText('Datum')
    await user.clear(date)
    await user.type(date, '2026-02-10')
    expect(await within(dialog).findByText(/gibt es schon einen Eintrag/)).toBeInTheDocument()
    expect(field).toHaveValue('81,2')
  })

  it('lehnt unplausible Eingaben ab und speichert nichts', async () => {
    const user = userEvent.setup()
    render(<GewichtPage />)
    await user.click(await screen.findByRole('button', { name: 'Gewicht eintragen' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText('Gewicht'), '824')
    await user.click(within(dialog).getByRole('button', { name: 'Speichern' }))
    expect(await within(dialog).findByText(/höchstens 500 kg/)).toBeInTheDocument()
    expect(await getAllBodyWeights()).toHaveLength(0)
  })

  it('belegt beim Ändern 82,45 unverändert vor', async () => {
    await upsertBodyWeightByDate('2026-02-10', 82.45)
    const user = userEvent.setup()
    render(<GewichtPage />)
    await user.click(await screen.findByText('10.02.2026'))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByLabelText('Gewicht')).toHaveValue('82,45')
  })
})

describe('Liste, Ändern und Löschen', () => {
  async function seed() {
    for (const [date, w] of [
      ['2026-11-01', 82.4],
      ['2026-11-04', 82.1],
      ['2026-10-30', 82.9],
    ] as const) {
      await upsertBodyWeightByDate(date, w)
    }
  }

  it('listet neueste zuerst mit deutschem Datum und Wert, Kopfzeile nennt den letzten Eintrag', async () => {
    await seed()
    render(<GewichtPage />)
    await latest('82,1', '04.11.')
    const items = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(items.map((li) => li.textContent)).toEqual([
      `04.11.2026${kgRaw('82,1')}`,
      `01.11.2026${kgRaw('82,4')}`,
      `30.10.2026${kgRaw('82,9')}`,
    ])
  })

  it('übergibt dem Diagramm aufsteigend sortierte Daten mit Einheit kg', async () => {
    await seed()
    render(<GewichtPage />)
    await screen.findByTestId('chart')
    expect(chartProps.last).toEqual({
      unit: 'kg',
      area: true,
      data: [
        { x: '30.10.', y: 82.9 },
        { x: '01.11.', y: 82.4 },
        { x: '04.11.', y: 82.1 },
      ],
    })
  })

  it('zeigt bei nur einem Eintrag den Diagramm-Leerzustand statt des Diagramms', async () => {
    await upsertBodyWeightByDate('2026-11-04', 82.1)
    render(<GewichtPage />)
    expect(await screen.findByText('Für den Verlauf braucht es mindestens zwei Einträge.')).toBeInTheDocument()
    expect(screen.queryByTestId('chart')).not.toBeInTheDocument()
  })

  it('ändert einen Eintrag (Datum bleibt fest)', async () => {
    await seed()
    const user = userEvent.setup()
    render(<GewichtPage />)
    await user.click(await screen.findByRole('button', { name: new RegExp('01.11.2026') }))
    const dialog = await screen.findByRole('dialog', { name: 'Eintrag ändern' })
    expect(within(dialog).getByLabelText('Datum')).toBeDisabled()
    const field = within(dialog).getByLabelText('Gewicht')
    expect(field).toHaveValue('82,4')
    await user.clear(field)
    await user.type(field, '81,9')
    await user.click(within(dialog).getByRole('button', { name: 'Speichern' }))
    await screen.findByText(new RegExp(kg('81,9')))
    const rows = await getAllBodyWeights()
    expect(rows).toHaveLength(3)
    expect(rows.find((r) => r.date === '2026-11-01')!.kg).toBe(81.9)
  })

  it('löscht erst nach Bestätigung; Abbrechen löscht nichts', async () => {
    await seed()
    const user = userEvent.setup()
    render(<GewichtPage />)
    await user.click(await screen.findByRole('button', { name: new RegExp('04.11.2026') }))
    await user.click(await screen.findByRole('button', { name: 'Eintrag löschen' }))
    const alert = await screen.findByRole('alertdialog', { name: 'Eintrag löschen?' })
    await user.click(within(alert).getByRole('button', { name: 'Abbrechen' }))
    expect(await getAllBodyWeights()).toHaveLength(3)

    await user.click(screen.getByRole('button', { name: 'Eintrag löschen' }))
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Löschen' }))
    await latest('82,4', '01.11.')
    const rows = await getAllBodyWeights()
    expect(rows.map((r) => r.date)).toEqual(['2026-10-30', '2026-11-01'])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('zeigt einen Eintrag am Jahresende in der Kopfzeile', async () => {
    const d = makeBodyWeight({ date: '2026-12-31', kg: 90 })
    await upsertBodyWeightByDate(d.date, d.kg)
    render(<GewichtPage />)
    await latest('90', '31.12.')
  })
})

describe('Laden und Fehler', () => {
  it('zeigt beim Laden „Lädt …“ und danach den Inhalt', async () => {
    render(<GewichtPage />)
    expect(screen.getByRole('status')).toHaveTextContent('Lädt …')
    await screen.findByText('Noch kein Gewicht eingetragen')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('Ladefehler: Meldung mit „Erneut laden“; nach dem Öffnen der Datenbank erscheinen die Einträge', async () => {
    await upsertBodyWeightByDate('2026-11-04', 82.1)
    db.close()
    const user = userEvent.setup()
    render(<GewichtPage />)
    expect(await screen.findByText('Gewicht konnte nicht geladen werden')).toBeInTheDocument()
    expect(screen.queryByTestId('current-weight')).not.toBeInTheDocument()

    await db.open()
    await user.click(screen.getByRole('button', { name: 'Erneut laden' }))
    await latest('82,1', '04.11.')
    expect(screen.queryByText('Gewicht konnte nicht geladen werden')).not.toBeInTheDocument()
  })

  it('Löschfehler: deutsche Meldung im Sheet, der Eintrag bleibt erhalten', async () => {
    await upsertBodyWeightByDate('2026-11-04', 82.1)
    const user = userEvent.setup()
    render(<GewichtPage />)
    await user.click(await screen.findByRole('button', { name: new RegExp('04.11.2026') }))
    const dialog = await screen.findByRole('dialog', { name: 'Eintrag ändern' })
    await user.click(within(dialog).getByRole('button', { name: 'Eintrag löschen' }))
    const alert = await screen.findByRole('alertdialog')
    db.close() // Löschen scheitert mit einem unerwarteten Fehler
    await user.click(within(alert).getByRole('button', { name: 'Löschen' }))
    expect(await within(dialog).findByText('Das hat leider nicht geklappt. Bitte versuche es noch einmal.')).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Eintrag ändern' })).toBeInTheDocument()
    await db.open()
    expect(await getAllBodyWeights()).toHaveLength(1)
  })
})

describe('Diagramm und Reihenfolge (Seite)', () => {
  it('bei genau zwei Einträgen wird das Diagramm gezeigt (kein Leerzustand) und bekommt beide Punkte', async () => {
    await upsertBodyWeightByDate('2026-11-04', 82.1)
    await upsertBodyWeightByDate('2026-11-01', 82.4)
    render(<GewichtPage />)
    await screen.findByTestId('chart')
    expect(screen.queryByText('Für den Verlauf braucht es mindestens zwei Einträge.')).not.toBeInTheDocument()
    expect((chartProps.last as { data: LineChartPoint[] }).data).toEqual([
      { x: '01.11.', y: 82.4 },
      { x: '04.11.', y: 82.1 },
    ])
  })

  it('Jahreswechsel: das Diagramm bekommt Beschriftungen mit Jahr (auch gleiche Tage verschiedener Jahre bleiben unterscheidbar)', async () => {
    await upsertBodyWeightByDate('2027-01-02', 81)
    await upsertBodyWeightByDate('2026-12-30', 82)
    await upsertBodyWeightByDate('2026-01-02', 85)
    render(<GewichtPage />)
    await screen.findByTestId('chart')
    expect((chartProps.last as { data: LineChartPoint[] }).data).toEqual([
      { x: '02.01.26', y: 85 },
      { x: '30.12.26', y: 82 },
      { x: '02.01.27', y: 81 },
    ])
  })

  it('Liste zeigt neueste zuerst, auch wenn die Einträge in aufsteigender Reihenfolge angelegt wurden (ids aufsteigend nach Datum)', async () => {
    for (const [date, w] of [
      ['2026-10-30', 82.9],
      ['2026-11-01', 82.4],
      ['2026-11-04', 82.1],
    ] as const) {
      await upsertBodyWeightByDate(date, w)
    }
    render(<GewichtPage />)
    await latest('82,1', '04.11.')
    const items = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(items.map((li) => li.textContent?.slice(0, 10))).toEqual(['04.11.2026', '01.11.2026', '30.10.2026'])
  })
})

describe('Hero-Karte und Veränderung zur Vorwoche', () => {
  const hero = () => screen.findByTestId('current-weight')

  it('zeigt den letzten Wert nach Datum und die Differenz zum letzten Eintrag der Vorwoche', async () => {
    // Woche 02.–08.11.: 83 und 82,4 (der spätere zählt); Woche 09.–15.11.: 82,1
    await upsertBodyWeightByDate('2026-11-11', 82.1)
    await upsertBodyWeightByDate('2026-11-08', 82.4)
    await upsertBodyWeightByDate('2026-11-02', 83)
    render(<GewichtPage />)
    await latest('82,1', '11.11.')
    expect(await hero()).toHaveTextContent('Aktuelles Gewicht')
    expect(await hero()).toHaveTextContent('−0,3 kg zur Vorwoche')
  })

  it('Zunahme mit Pluszeichen', async () => {
    await upsertBodyWeightByDate('2026-11-05', 81)
    await upsertBodyWeightByDate('2026-11-12', 82.5)
    render(<GewichtPage />)
    expect(await hero()).toHaveTextContent('+1,5 kg zur Vorwoche')
  })

  it('gleicher Wert: „Unverändert zur Vorwoche“', async () => {
    await upsertBodyWeightByDate('2026-11-05', 82)
    await upsertBodyWeightByDate('2026-11-12', 82.04)
    render(<GewichtPage />)
    expect(await hero()).toHaveTextContent('Unverändert zur Vorwoche')
  })

  it.each([
    ['nur ein Eintrag', [['2026-11-12', 82]]],
    ['nur Einträge derselben Woche', [['2026-11-09', 83], ['2026-11-12', 82]]],
    ['letzter früherer Eintrag liegt vor der Vorwoche', [['2026-10-30', 85], ['2026-11-12', 82]]],
  ] as const)('ohne Vergleichswert kein Etikett: %s', async (_, data) => {
    for (const [date, w] of data) await upsertBodyWeightByDate(date, w)
    render(<GewichtPage />)
    await latest('82')
    expect(await hero()).not.toHaveTextContent('Vorwoche')
  })

  it('Reihenfolge auf der Seite: Hero, Diagramm, „Gewicht eintragen“, Verlauf', async () => {
    await upsertBodyWeightByDate('2026-11-05', 81)
    await upsertBodyWeightByDate('2026-11-12', 82)
    render(<GewichtPage />)
    const parts = [await hero(), await screen.findByRole('img', { name: /Körpergewicht/ }), screen.getByRole('button', { name: 'Gewicht eintragen' }), screen.getByRole('list')]
    for (let i = 1; i < parts.length; i++) {
      expect(parts[i - 1]!.compareDocumentPosition(parts[i]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    }
  })
})
