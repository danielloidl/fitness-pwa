import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from './AppRoutes'

// Die Essen-Seite lässt sich nicht laden (z. B. Chunk offline nicht verfügbar).
// Eigene Datei, weil das Mock für die ganze Datei gilt.
vi.mock('../features/essen/EssenPage', () => {
  throw new Error('Chunk nicht erreichbar')
})

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('AppRoutes: Ladefehler einer Seite', () => {
  it('zeigt die deutsche Fehleransicht; nach einem Tab-Wechsel rendert die nächste Seite wieder', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/essen']}>
        <AppRoutes />
      </MemoryRouter>,
    )
    expect(await screen.findByRole('heading', { name: 'Etwas ist schiefgelaufen' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Neu laden' })).toBeInTheDocument()
    // Tab-Bar bleibt bedienbar
    await user.click(screen.getByRole('link', { name: 'Gewicht' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Gewicht' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Etwas ist schiefgelaufen' })).not.toBeInTheDocument()
  })
})
