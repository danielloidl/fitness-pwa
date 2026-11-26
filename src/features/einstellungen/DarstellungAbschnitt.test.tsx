import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TABLE_NAMES, addExercise, db } from '../../db'
import { makeExercise, resetDb } from '../../db/testing'
import EinstellungenPage from './EinstellungenPage'

// Absichtlich über die ganze Seite: Die Tests werden rot, wenn die Auswahl dort fehlt oder nicht speichert.

const resetTheme = () => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
}

beforeEach(async () => {
  await resetDb()
  resetTheme()
})

afterEach(async () => {
  if (!db.isOpen()) await db.open()
  resetTheme()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const group = () => screen.getByRole('radiogroup', { name: 'Darstellung' })
const option = (name: string) => within(group()).getByRole('radio', { name })
const checked = () => within(group()).getAllByRole('radio', { checked: true }).map((r) => r.textContent)

async function renderPage() {
  const user = userEvent.setup()
  render(<EinstellungenPage />)
  await screen.findByText(/Datens(atz|ätze)$/)
  return user
}

describe('Darstellung in den Einstellungen (K23)', () => {
  it('steht als erster Abschnitt mit „Hell“ als Vorauswahl, ohne etwas zu speichern', async () => {
    await renderPage()
    expect(screen.getAllByRole('heading', { level: 2 })[0]).toHaveTextContent('Darstellung')
    expect(within(group()).getAllByRole('radio').map((r) => r.textContent)).toEqual(['Hell', 'Dunkel', 'System'])
    expect(checked()).toEqual(['Hell'])
    expect(document.documentElement.dataset.theme).toBe('hell')
    expect(localStorage.getItem('fta-theme')).toBeNull()
  })

  it('setzt beim Umschalten data-theme und speichert unter „fta-theme“', async () => {
    const user = await renderPage()
    for (const [label, value] of [
      ['Dunkel', 'dunkel'],
      ['System', 'system'],
      ['Hell', 'hell'],
    ] as const) {
      await user.click(option(label))
      expect(checked()).toEqual([label])
      expect(document.documentElement.dataset.theme).toBe(value)
      expect(localStorage.getItem('fta-theme')).toBe(value)
    }
  })

  it('behält die Auswahl nach einem Neustart (nur noch der Speicherwert vorhanden)', async () => {
    const user = await renderPage()
    await user.click(option('Dunkel'))
    cleanup()
    delete document.documentElement.dataset.theme

    await renderPage()
    expect(checked()).toEqual(['Dunkel'])
    expect(document.documentElement.dataset.theme).toBe('dunkel')
  })

  it('zeigt bei einem ungültigen Speicherwert „Hell“ und setzt data-theme auf hell', async () => {
    localStorage.setItem('fta-theme', 'lila')
    await renderPage()
    expect(checked()).toEqual(['Hell'])
    expect(document.documentElement.dataset.theme).toBe('hell')
  })

  it('schreibt die Auswahl nicht in die Sicherungsdatei', async () => {
    let blob: Blob | undefined
    vi.stubGlobal('URL', { ...URL, createObjectURL: (b: Blob) => ((blob = b), 'blob:test'), revokeObjectURL: () => {} })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    await addExercise(makeExercise())
    const user = await renderPage()
    await user.click(option('Dunkel'))
    expect(localStorage.getItem('fta-theme')).toBe('dunkel')

    await user.click(screen.getByRole('button', { name: 'Daten exportieren' }))
    await user.click(await screen.findByRole('button', { name: 'Sicherung speichern/teilen' }))
    await waitFor(() => expect(blob).toBeDefined())
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.readAsText(blob!)
    })
    const file = JSON.parse(text) as Record<string, unknown>
    expect(Object.keys(file).sort()).toEqual(['app', 'data', 'exportedAt', 'version'])
    expect(Object.keys(file.data as object).sort()).toEqual([...TABLE_NAMES].sort())
    expect(text).not.toMatch(/fta-theme|theme|dunkel|darstellung/i)
  })

  it('bleibt bedienbar, wenn die Daten nicht gelesen werden können', async () => {
    db.close({ disableAutoOpen: true })
    const user = userEvent.setup()
    render(<EinstellungenPage />)
    expect(await screen.findByText(/Daten konnten nicht gelesen werden/)).toBeInTheDocument()
    await user.click(option('Dunkel'))
    expect(localStorage.getItem('fta-theme')).toBe('dunkel')
  })
})
