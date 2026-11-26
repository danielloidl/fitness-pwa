import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { IconButton } from './IconButton'
import { Page } from './Page'

type Callback = (entries: { isIntersecting: boolean }[]) => void
let observed: { callback: Callback; rootMargin: string; elements: Element[] }[] = []

function stubObserver() {
  observed = []
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      entry: (typeof observed)[number]
      constructor(callback: Callback, options: { rootMargin: string }) {
        this.entry = { callback, rootMargin: options.rootMargin, elements: [] }
        observed.push(this.entry)
      }
      observe(el: Element) {
        this.entry.elements.push(el)
      }
      disconnect() {}
    },
  )
}
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const renderPage = () =>
  render(
    <Page title="Essen" trailing={<IconButton label="Hinzufügen">+</IconButton>}>
      <p>Inhalt</p>
    </Page>,
  )
const classes = (el: Element) => (el.getAttribute('class') ?? '').split(/\s+/)

describe('Page: Large Title und Aktionen in einer Zeile', () => {
  it('ohne Scrollen kein Leerstreifen: die Leiste hängt in einem Rahmen ohne Höhe, nur der Titelblock trägt die Safe-Area', () => {
    const { container } = renderPage()
    const bar = container.querySelector('header')!
    const frame = bar.parentElement!
    expect(classes(frame)).toEqual(expect.arrayContaining(['sticky', 'top-0', 'h-0', 'order-first']))
    expect(classes(bar)).toContain('absolute')
    expect(bar.style.backgroundColor).toBe('transparent')
    // Alle Kinder des Rahmens sind Überlagerungen, keins nimmt Platz im Fluss
    for (const child of frame.children) expect(classes(child)).toContain('absolute')
    const inFlow = [...container.querySelectorAll('*:not([data-compact-sentinel])')].filter((el) => classes(el).some((c) => /^p[ty]?-\[var\(--sat\)\]$/.test(c)))
    expect(inFlow).toHaveLength(1)
    expect(inFlow[0]).toContainElement(screen.getByRole('heading', { level: 1 }))
  })

  it('die Aktion steht genau einmal im DOM, nach dem Titel, auf Höhe der Titelzeile', () => {
    renderPage()
    const buttons = screen.getAllByRole('button', { name: 'Hinzufügen' })
    expect(buttons).toHaveLength(1)
    const heading = screen.getByRole('heading', { level: 1, name: 'Essen' })
    expect(heading.compareDocumentPosition(buttons[0]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(classes(buttons[0]!.parentElement!)).toEqual(expect.arrayContaining(['absolute', 'top-[var(--sat)]', 'h-11', 'pointer-events-auto']))
    expect(classes(buttons[0]!)).toEqual(expect.arrayContaining(['min-h-11', 'min-w-11']))
  })

  it('der Titel hält rechts so viel Platz frei, wie die Aktionen breit sind', () => {
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(96)
    renderPage()
    expect(screen.getByRole('heading', { level: 1 }).parentElement!.style.paddingRight).toBe('104px')
  })

  it('ohne Aktionen wird nichts frei gehalten', () => {
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(96)
    render(<Page title="Gewicht">Inhalt</Page>)
    expect(screen.getByRole('heading', { level: 1 }).parentElement!.style.paddingRight).toBe('0px')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('ohne Aktionen kommt die Leiste erst, wenn die Titelzeile weg ist (44 px)', () => {
    const { container } = render(<Page title="Gewicht">Inhalt</Page>)
    expect(classes(container.querySelector('[data-compact-sentinel]')!)).toContain('h-11')
    expect(classes(container.querySelector('[data-compact-sentinel]')!)).not.toContain('h-3')
  })

  it('kompakter Titel erst, wenn der Large Title weggescrollt ist; die Aktion bleibt dasselbe Element', () => {
    stubObserver()
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(91)
    const { container } = renderPage()
    const bar = container.querySelector('header')!
    const compactTitle = bar.querySelector('span')!
    const button = screen.getByRole('button', { name: 'Hinzufügen' })
    expect(observed).toHaveLength(1)
    const sentinel = container.querySelector('[data-compact-sentinel]')!
    expect(observed[0]!.elements).toEqual([sentinel])
    // mit Aktionen: Leiste ab 12 px Scrollweg (genau der Abstand zum Inhalt), sonst liefe Inhalt unter die Buttons
    expect(classes(sentinel)).toEqual(expect.arrayContaining(['absolute', 'top-[var(--sat)]', 'h-3']))
    expect(sentinel.parentElement).toContainElement(screen.getByRole('heading', { level: 1 }))
    expect(classes(sentinel.parentElement!)).toEqual(expect.arrayContaining(['relative', 'pb-3']))
    expect(observed[0]!.rootMargin).toBe('-47px 0px 0px 0px') // nur die Safe-Area, nicht die Leiste
    expect(compactTitle.style.opacity).toBe('0')

    act(() => observed[0]!.callback([{ isIntersecting: false }]))
    expect(compactTitle.style.opacity).toBe('1')
    expect(compactTitle).toHaveTextContent('Essen')
    expect(bar.style.backgroundColor).toBe('var(--c-bar)')
    expect(screen.getByRole('button', { name: 'Hinzufügen' })).toBe(button)

    act(() => observed[0]!.callback([{ isIntersecting: true }]))
    expect(compactTitle.style.opacity).toBe('0')
    expect(bar.style.backgroundColor).toBe('transparent')
  })
})
