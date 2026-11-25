import { lazy, Suspense } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from './AppRoutes'
import { ErrorBoundary } from './ErrorBoundary'

// Die Demo-Seite enthält ein Diagramm; recharts muss hier nicht geladen werden (schnell, deterministisch).
vi.mock('../ui/LineChartInner', () => ({ default: () => <div data-testid="chart" /> }))

let scrollTo: ReturnType<typeof vi.fn>
beforeEach(() => {
  scrollTo = vi.fn()
  vi.stubGlobal('scrollTo', scrollTo)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  )
}

const tabs = ['Training', 'Essen', 'Gewicht', 'Einstellungen']

describe('App-Shell', () => {
  it.each(tabs)('zeigt 4 Tabs; auf der Route von „%s“ ist nur dieser Tab aktiv', async (aktiv) => {
    renderAt(`/${aktiv.toLowerCase()}`)
    const nav = screen.getByRole('navigation', { name: 'Hauptnavigation' })
    expect(nav.querySelectorAll('a')).toHaveLength(4)
    expect(await screen.findByRole('heading', { level: 1, name: aktiv })).toBeInTheDocument()
    for (const t of tabs) {
      const link = screen.getByRole('link', { name: t })
      if (t === aktiv) expect(link).toHaveAttribute('aria-current', 'page')
      else expect(link).not.toHaveAttribute('aria-current')
    }
  })

  it('wechselt per Tab-Bar zwischen den Seiten', async () => {
    const user = userEvent.setup()
    renderAt('/training')
    expect(await screen.findByRole('heading', { level: 1, name: 'Training' })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Gewicht' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Gewicht' })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Einstellungen' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Einstellungen' })).toBeInTheDocument()
  })

  it.each(['/', '/gibt-es-nicht'])('leitet %s auf /training um', async (pfad) => {
    renderAt(pfad)
    expect(await screen.findByRole('heading', { level: 1, name: 'Training' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Training' })).toHaveAttribute('aria-current', 'page')
  })

  it('scrollt nach einem Seitenwechsel nach oben', async () => {
    const user = userEvent.setup()
    renderAt('/training')
    await screen.findByRole('heading', { level: 1, name: 'Training' })
    scrollTo.mockClear()
    await user.click(screen.getByRole('link', { name: 'Essen' }))
    await screen.findByRole('heading', { level: 1, name: 'Essen' })
    expect(scrollTo).toHaveBeenCalledWith(0, 0)
  })

  it('Demo-Route ist im Entwicklungsmodus erreichbar, aber nicht in der Tab-Bar; Zahlen sind deutsch formatiert', async () => {
    renderAt('/demo')
    expect(await screen.findByRole('heading', { level: 1, name: 'Demo' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Demo' })).not.toBeInTheDocument()
    expect(screen.getByText('1.840 kcal', { normalizer: (s) => s })).toBeInTheDocument()
  })
})

describe('Demo-Route im Produktivbuild', () => {
  it('/demo gibt es dort nicht: fällt auf /training zurück', async () => {
    vi.stubEnv('DEV', false)
    renderAt('/demo')
    expect(await screen.findByRole('heading', { level: 1, name: 'Training' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1, name: 'Demo' })).not.toBeInTheDocument()
  })
})

describe('ErrorBoundary', () => {
  it('zeigt bei einer nicht ladbaren Lazy-Seite die deutsche Fehleransicht mit „Neu laden“', async () => {
    const user = userEvent.setup()
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const onReload = vi.fn()
    const Kaputt = lazy(() => Promise.reject(new Error('Chunk nicht erreichbar')))
    render(
      <ErrorBoundary onReload={onReload}>
        <Suspense fallback={<p>Lädt</p>}>
          <Kaputt />
        </Suspense>
      </ErrorBoundary>,
    )
    expect(await screen.findByRole('heading', { name: 'Etwas ist schiefgelaufen' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Neu laden' }))
    expect(onReload).toHaveBeenCalledTimes(1)
    spy.mockRestore()
  })

  it('zeigt während des Ladens den Ladeindikator statt einer leeren Seite', async () => {
    let finish: (m: { default: () => React.ReactElement }) => void = () => {}
    const Langsam = lazy(() => new Promise<{ default: () => React.ReactElement }>((r) => (finish = r)))
    const { RouteFallback } = await import('./RouteFallback')
    render(
      <Suspense fallback={<RouteFallback />}>
        <Langsam />
      </Suspense>,
    )
    expect(screen.getByRole('status', { name: 'Lädt …' })).toBeInTheDocument()
    finish({ default: () => <p>Fertig</p> })
    expect(await screen.findByText('Fertig')).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
