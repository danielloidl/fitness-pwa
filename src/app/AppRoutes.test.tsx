import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { lazy, Suspense } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from './AppRoutes'
import { ErrorBoundary } from './ErrorBoundary'

// Die Demo-Seite enthält ein Diagramm; recharts muss hier nicht geladen werden (schnell, deterministisch).
vi.mock('../ui/LineChartInner', () => ({ default: () => <div data-testid="chart" /> }))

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

const tabs = ['Essen', 'Training', 'Gewicht', 'Einstellungen']

describe('App-Shell', () => {
  it.each(tabs)('zeigt 4 Tabs; auf der Route von „%s“ ist nur dieser Tab aktiv', async (aktiv) => {
    renderAt(`/${aktiv.toLowerCase()}`)
    const nav = screen.getByRole('navigation', { name: 'Hauptnavigation' })
    expect([...nav.querySelectorAll('a')].map((a) => a.textContent)).toEqual(tabs) // Reihenfolge: Essen zuerst
    expect(await screen.findByRole('heading', { level: 1, name: aktiv })).toBeInTheDocument()
    for (const t of tabs) {
      const link = screen.getByRole('link', { name: t })
      if (t === aktiv) expect(link).toHaveAttribute('aria-current', 'page')
      else expect(link).not.toHaveAttribute('aria-current')
    }
  })

  it('Tab-Pill: aktiver Tab getönt, jede Tippfläche mindestens 64 × 52 px (Klassen)', async () => {
    renderAt('/essen')
    await screen.findByRole('heading', { level: 1, name: 'Essen' })
    const active = screen.getByRole('link', { name: 'Essen' })
    expect(active).toHaveClass('bg-accent-soft', 'text-on-accent-soft')
    expect(screen.getByRole('link', { name: 'Training' })).not.toHaveClass('bg-accent-soft')
    for (const t of tabs) expect(screen.getByRole('link', { name: t })).toHaveClass('h-[52px]', 'min-w-16', 'min-h-11', 'rounded-pill')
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

  it.each(['/', '/xyz', '/gibt-es-nicht'])('leitet %s auf /essen um (K21)', async (pfad) => {
    renderAt(pfad)
    expect(await screen.findByRole('heading', { level: 1, name: 'Essen' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Essen' })).toHaveAttribute('aria-current', 'page')
  })

  it('setzt beim Seitenwechsel den Scroll-Container (nicht das Fenster) auf 0', async () => {
    const user = userEvent.setup()
    const { container } = renderAt('/training')
    await screen.findByRole('heading', { level: 1, name: 'Training' })
    const scroller = container.querySelector<HTMLElement>('[data-scroll-container]')!
    // jsdom hat kein Layout: scrollTop als echte Variable nachbilden
    let top = 300
    Object.defineProperty(scroller, 'scrollTop', { get: () => top, set: (v: number) => (top = v), configurable: true })
    await user.click(screen.getByRole('link', { name: 'Essen' }))
    await screen.findByRole('heading', { level: 1, name: 'Essen' })
    expect(top).toBe(0)
    expect(scroller.isConnected).toBe(true) // derselbe Container bleibt über den Wechsel bestehen
  })

  it('Demo-Route ist im Entwicklungsmodus erreichbar, aber nicht in der Tab-Bar; Zahlen sind deutsch formatiert', async () => {
    renderAt('/demo')
    expect(await screen.findByRole('heading', { level: 1, name: 'Demo' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Demo' })).not.toBeInTheDocument()
    expect(screen.getByText('1.840 kcal', { normalizer: (s) => s })).toBeInTheDocument()
  })
})

describe('Layoutstruktur (K22: Tab-Bar springt nicht)', () => {
  const klassen = (el: Element) => (el.getAttribute('class') ?? '').split(/\s+/)

  it('genau ein Scroll-Container; die Tab-Bar ist nicht fixed und folgt ihm als Geschwister', async () => {
    const { container } = renderAt('/training')
    await screen.findByRole('heading', { level: 1, name: 'Training' })
    const nav = screen.getByRole('navigation', { name: 'Hauptnavigation' })
    const scroller = [...container.querySelectorAll('*')].filter((el) => klassen(el).some((k) => /^overflow(-y)?-(auto|scroll)$/.test(k)))
    expect(scroller).toHaveLength(1)
    const inhalt = scroller[0]!
    expect(inhalt).toHaveAttribute('data-scroll-container')
    expect(klassen(inhalt)).toEqual(expect.arrayContaining(['overflow-y-auto', 'overscroll-contain', 'flex-1', 'min-h-0']))
    expect(inhalt).toContainElement(screen.getByRole('main'))
    expect(inhalt).not.toContainElement(nav)
    expect(inhalt.nextElementSibling).toBe(nav)
    for (const k of ['fixed', 'absolute', 'sticky']) expect(klassen(nav)).not.toContain(k)
    expect(nav.style.position).toBe('')
    expect(klassen(nav)).toContain('shrink-0')
    expect(nav.style.paddingBottom).toBe('calc(8px + var(--sab))')
    expect(klassen(inhalt.parentElement!)).toEqual(expect.arrayContaining(['flex', 'flex-col']))
  })

  /** CSS-Regeln aus index.css (ohne Kommentare), deren Selektor html, body oder #root trifft. */
  const seitenRegeln = () => {
    const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(([, selektor]) => selektor!.split(',').some((s) => /^(html|body|#root)$/.test(s.trim())))
      .map(([, , inhalt]) => inhalt!)
      .join('\n')
  }

  it('eine einzige Höhenquelle: Wurzel fixed inset-0; weder html/body noch die Wurzel setzen eine Höhe', async () => {
    renderAt('/training')
    await screen.findByRole('heading', { level: 1, name: 'Training' })
    const wurzel = screen.getByRole('navigation', { name: 'Hauptnavigation' }).parentElement!
    expect(klassen(wurzel)).toEqual(expect.arrayContaining(['fixed', 'inset-0']))
    expect(klassen(wurzel).filter((k) => /(^|:)(min-|max-)?(h|size)-/.test(k))).toEqual([])
    expect(wurzel.style.height + wurzel.style.minHeight).toBe('')
    const regeln = seitenRegeln()
    expect(regeln).toMatch(/overflow:\s*hidden;/) // das Fenster selbst scrollt nicht
    expect(regeln).not.toMatch(/(^|[\s;])(min-|max-)?height\s*:/)
  })

  it.each([
    ['links', 'paddingLeft', '--sal'],
    ['rechts', 'paddingRight', '--sar'],
  ] as const)('die Safe-Area %s wird genau einmal eingerückt (Querformat)', async (_seite, eigenschaft, variable) => {
    const { container } = renderAt('/training')
    await screen.findByRole('heading', { level: 1, name: 'Training' })
    const nav = screen.getByRole('navigation', { name: 'Hauptnavigation' })
    // Alle Stellen, die den Inset auf dem Weg zur Tab-Bar anwenden: Inline-Styles, Klassen, index.css
    const elemente = [...container.querySelectorAll<HTMLElement>('nav, nav *'), nav.parentElement!]
    const inline = elemente.filter((el) => el.style[eigenschaft].includes(variable) || (el.getAttribute('class') ?? '').includes(variable))
    expect(inline).toEqual([nav.parentElement])
    expect(seitenRegeln()).not.toContain(`var(${variable})`)
  })
})

describe('Demo-Route im Produktivbuild', () => {
  it('/demo gibt es dort nicht: fällt auf /essen zurück', async () => {
    vi.stubEnv('DEV', false)
    renderAt('/demo')
    expect(await screen.findByRole('heading', { level: 1, name: 'Essen' })).toBeInTheDocument()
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
