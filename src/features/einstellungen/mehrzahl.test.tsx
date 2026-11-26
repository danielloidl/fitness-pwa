import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TABLE_NAMES, addExercise, db, getAllTableData } from '../../db'
import { makeExercise, resetDb } from '../../db/testing'
import EinstellungenPage from './EinstellungenPage'
import { buildExport, recordCountText, serializeExport, tableCountText } from './exportImport'

beforeEach(async () => {
  await resetDb()
  vi.stubGlobal('URL', { ...URL, createObjectURL: () => 'blob:test', revokeObjectURL: () => {} })
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
})

afterEach(async () => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  if (!db.isOpen()) await db.open()
})

async function setup(exercises: number) {
  for (let i = 0; i < exercises; i++) await addExercise(makeExercise({ name: `Übung ${i}` }))
  const user = userEvent.setup()
  render(<EinstellungenPage />)
  await screen.findByText(/^\d+ Datens(atz|ätze)$/)
  return user
}

const text = (content: string) => screen.findByText(content)

describe('Zählwörter', () => {
  it.each([
    [0, 'Übungen, Trainings, Sätze, Vorlagen, Lebensmittel, Essenseinträge, Körpergewichte, Einstellungen'],
    [1, 'Übung, Training, Satz, Vorlage, Lebensmittel, Essenseintrag, Körpergewicht, Einstellung'],
    [2, 'Übungen, Trainings, Sätze, Vorlagen, Lebensmittel, Essenseinträge, Körpergewichte, Einstellungen'],
  ])('je Bereich bei %i', (n, words) => {
    expect(TABLE_NAMES.map((name) => tableCountText(name, n))).toEqual(words.split(', ').map((w) => `${n} ${w}`))
  })

  it('Datensätze: 0, 1, 2 und große Zahlen', () => {
    expect([0, 1, 2, 1840].map(recordCountText)).toEqual(['0 Datensätze', '1 Datensatz', '2 Datensätze', '1.840 Datensätze'])
  })
})

describe('Einstellungen: Einzahl und Mehrzahl auf der Seite', () => {
  it.each([
    [0, '0 Datensätze', 'keine Daten'],
    [1, '1 Datensatz', '1 Übung'],
    [2, '2 Datensätze', '2 Übungen'],
  ])('„Gespeichert“, „Sicherung bereit“ und „Sicherung erstellt“ bei %i', async (n, stored, list) => {
    const user = await setup(n)
    expect(screen.getByText(stored)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Daten exportieren' }))
    expect(
      await text(`Sicherung bereit: ${list}. Speichere oder teile die Datei, damit sie wirklich gesichert ist.`),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Sicherung speichern/teilen' }))
    await user.click(await screen.findByRole('button', { name: 'Datei ist angekommen' }))
    expect(await text(`Sicherung erstellt: ${list}.`)).toBeInTheDocument()
  })

  it.each([
    [0, null, 'Deine 0 gespeicherten Datensätze werden durch 0 aus der Sicherung ersetzt.', 'keine Daten'],
    [1, '1 Übung', 'Dein 1 gespeicherter Datensatz wird durch 1 aus der Sicherung ersetzt.', '1 Übung'],
    [2, '2 Übungen', 'Deine 2 gespeicherten Datensätze werden durch 2 aus der Sicherung ersetzt.', '2 Übungen'],
  ])('Vorschau, Rückfrage und Erfolgsmeldung des Imports bei %i', async (n, current, question, restored) => {
    const user = await setup(n)
    const file = new File([serializeExport(buildExport(await getAllTableData(), new Date()))], 'sicherung.json', {
      type: 'application/json',
    })
    fireEvent.change(screen.getByTestId('import-file'), { target: { files: [file] } })
    await screen.findByTestId('import-preview')

    if (current === null) expect(screen.queryByText(/Aktuell gespeichert/)).not.toBeInTheDocument()
    else expect(await text(`Aktuell gespeichert: ${current}. Das wird durch die Sicherung ersetzt.`)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Aktuelle Daten ersetzen …' }))
    expect(screen.getByRole('alertdialog').textContent).toContain(question)
    await user.click(screen.getByRole('button', { name: 'Ersetzen' }))
    await waitFor(() => expect(screen.queryByTestId('import-preview')).not.toBeInTheDocument())
    expect(await text(`Daten wiederhergestellt: ${restored}.`)).toBeInTheDocument()
  })
})
