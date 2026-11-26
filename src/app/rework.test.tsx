import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { Button } from '../ui/Button'
import { MacroBar } from '../ui/MacroBar'
import { SectionHeader } from '../ui/SectionHeader'
import { useTheme } from '../ui/theme'
import { WeekStrip } from '../ui/WeekStrip'
import { AppRoutes } from './AppRoutes'

const root = process.cwd()
const read = (p: string) => readFileSync(resolve(root, p), 'utf8')

describe('Design-Tokens: jede in src/ui und src/app benutzte Klasse hat ein Token', () => {
  const css = read('src/index.css').replace(/\/\*[\s\S]*?\*\//g, '')
  const names = (prefix: string) => [...css.matchAll(new RegExp(`\\n\\s*--${prefix}-([a-z0-9-]+?):`, 'g'))].map((m) => m[1]!).filter((n) => !n.includes('--'))
  const colors = names('color')
  const allowed: Record<string, string[]> = {
    bg: [...colors, 'transparent', 'current', 'none'],
    text: [...colors, ...names('text'), 'left', 'center', 'right', 'transparent', 'current', 'ellipsis', 'wrap', 'nowrap'],
    border: [...colors, 'transparent', 'none', 'collapse', 'separate'],
    ring: [...colors, 'inset', '0', '1', '2', '4'], // Zahlen = Breite (ring-2, ring-offset-2)
    stroke: [...colors, 'none', 'current'],
    fill: [...colors, 'none', 'current'],
    shadow: [...names('shadow'), 'none'],
    rounded: [...names('radius'), 'full', 'none'],
    font: [...names('font'), 'thin', 'light', 'normal', 'medium', 'semibold', 'bold', 'extrabold', 'black'],
    animate: [...names('animate'), 'none', 'spin', 'pulse'],
  }
  /** Seiten-/Ecken-Zusätze (border-b-…, rounded-t-…, ring-offset-…) abstreifen. */
  const strip = (prefix: string, rest: string) => {
    if (prefix === 'border') return rest.replace(/^[trblxy](-|$)/, '')
    if (prefix === 'rounded') return rest.replace(/^(t|r|b|l|tl|tr|bl|br)(-|$)/, '')
    if (prefix === 'ring') return rest.replace(/^offset(-|$)/, '')
    return rest
  }

  const sources = ['src/ui', 'src/app'].flatMap((dir) =>
    readdirSync(resolve(root, dir))
      .filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.'))
      .map((f) => join(dir, f)),
  )
  const used = new Map<string, string>()
  for (const file of sources) {
    // nur Zeichenketten: Klassennamen stehen immer in Anführungszeichen oder Backticks
    const code = read(file)
      .replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '')
      .replace(/data-testid="[^"]*"/g, '') // Test-IDs sind keine Klassen
    for (const literal of code.match(/'[^'\n]*'|"[^"\n]*"|`[^`]*`/g) ?? []) {
      for (const raw of literal.slice(1, -1).split(/\s+/)) {
        const cls = raw.replace(/^(?:[a-z-]+:|after:|\[[^\]]*\]:)+/, '')
        const m = /^(bg|text|border|ring|stroke|fill|shadow|rounded|font|animate)-([a-z][a-z0-9-]*)(?:\/\d+)?$/.exec(cls)
        if (m) used.set(cls.replace(/\/\d+$/, ''), file)
      }
    }
  }

  it('findet die Klassen überhaupt (Selbstprüfung der Suche)', () => {
    for (const c of ['bg-accent-fill', 'text-on-accent-soft', 'rounded-pill', 'shadow-bar', 'bg-protein', 'text-large-title', 'font-rounded', 'border-sep'])
      expect([...used.keys()], c).toContain(c)
  })

  it('keine Klasse verweist ins Leere', () => {
    const unknown = [...used].filter(([cls]) => {
      const dash = cls.indexOf('-')
      const prefix = cls.slice(0, dash)
      const rest = strip(prefix, cls.slice(dash + 1))
      return rest !== '' && !allowed[prefix]!.includes(rest)
    })
    expect(unknown.map(([cls, file]) => `${cls} (${file})`)).toEqual([])
  })
})

describe('AppRoutes setzt das gespeicherte Theme (K23)', () => {
  let dark = false
  let listeners: Set<() => void>
  let store: Map<string, string>
  beforeEach(() => {
    dark = false
    listeners = new Set()
    store = new Map()
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) })
    vi.stubGlobal('matchMedia', () => ({
      get matches() {
        return dark
      },
      addEventListener: (_: string, fn: () => void) => listeners.add(fn),
      removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
    }))
    document.head.innerHTML = '<meta name="theme-color" content="#F4F5F7" data-hell="#F4F5F7" data-dunkel="#0F1114">'
    delete document.documentElement.dataset.theme
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    document.head.innerHTML = ''
    delete document.documentElement.dataset.theme
  })
  const themeColor = () => document.querySelector('meta[name="theme-color"]')!.getAttribute('content')
  const renderApp = () =>
    render(
      <MemoryRouter initialEntries={['/gibt-es-nicht']}>
        <AppRoutes />
      </MemoryRouter>,
    )

  it('fta-theme=dunkel: nach dem Rendern stehen Attribut und theme-color auf Dunkel', async () => {
    store.set('fta-theme', 'dunkel')
    renderApp()
    await screen.findByRole('navigation', { name: 'Hauptnavigation' })
    expect(document.documentElement.dataset.theme).toBe('dunkel')
    expect(themeColor()).toBe('#0F1114')
  })

  it('fta-theme=system: ein Wechsel des Gerätemodus wirkt, solange die App läuft', async () => {
    store.set('fta-theme', 'system')
    const view = renderApp()
    await screen.findByRole('navigation', { name: 'Hauptnavigation' })
    expect(themeColor()).toBe('#F4F5F7')
    act(() => {
      dark = true
      listeners.forEach((fn) => fn())
    })
    expect(themeColor()).toBe('#0F1114')
    view.unmount()
    expect(listeners.size).toBe(0)
  })

  function Probe() {
    return <output>{useTheme().theme}</output>
  }

  it('alte MediaQueryList (nur addListener/removeListener): hört zu und räumt auf', () => {
    const old = new Set<() => void>()
    vi.stubGlobal('matchMedia', () => ({
      get matches() {
        return dark
      },
      addListener: (fn: () => void) => old.add(fn),
      removeListener: (fn: () => void) => old.delete(fn),
    }))
    store.set('fta-theme', 'system')
    const view = render(<Probe />)
    expect(old.size).toBe(1)
    act(() => {
      dark = true
      old.forEach((fn) => fn())
    })
    expect(themeColor()).toBe('#0F1114')
    view.unmount()
    expect(old.size).toBe(0)
  })

  it('MediaQueryList ganz ohne Listener-Methoden: kein Absturz', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    store.set('fta-theme', 'system')
    expect(() => render(<Probe />).unmount()).not.toThrow()
    expect(themeColor()).toBe('#0F1114')
  })
})

describe('Komponenten: Nachträge aus dem Test-Review', () => {
  it('Button disabled: nicht klickbar, abgeblendet; aktiv klickbar', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    const view = render(<Button disabled onClick={onClick}>Speichern</Button>)
    const button = screen.getByRole('button', { name: 'Speichern' })
    expect(button).toBeDisabled()
    expect(button).toHaveClass('disabled:opacity-40', 'disabled:pointer-events-none')
    await user.click(button)
    expect(onClick).not.toHaveBeenCalled()
    view.rerender(<Button onClick={onClick}>Speichern</Button>)
    await user.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('soft und secondary sind bewusst dasselbe Aussehen, aber von jeder anderen Variante unterscheidbar', () => {
    const variants = ['primary', 'soft', 'secondary', 'gray', 'text', 'destructive'] as const
    render(<>{variants.map((v) => <Button key={v} variant={v}>{v}</Button>)}</>)
    const cls = Object.fromEntries(variants.map((v) => [v, screen.getByRole('button', { name: v }).className]))
    expect(cls.secondary).toBe(cls.soft)
    expect(new Set(Object.values(cls)).size).toBe(variants.length - 1)
  })

  it.each([
    ['protein', 'bg-protein'],
    ['carbs', 'bg-carbs'],
    ['fat', 'bg-fat'],
  ] as const)('MacroBar %s: Punkt und Füllung in %s, in keiner anderen Makrofarbe', (macro, color) => {
    const { container } = render(<MacroBar label="Makro" macro={macro} value={1} goal={2} />)
    const dot = container.querySelector('p > span[aria-hidden]')!
    const fill = screen.getByRole('progressbar').firstElementChild!
    for (const el of [dot, fill]) {
      expect([...el.classList].filter((c) => /^bg-(protein|carbs|fat)$/.test(c))).toEqual([color])
    }
  })

  const pressed = () => screen.getAllByRole('button').map((b) => b.getAttribute('aria-pressed') === 'true')
  const current = () => screen.getAllByRole('button').map((b) => b.getAttribute('aria-current') === 'date')
  const only = (i: number) => Array.from({ length: 7 }, (_, k) => k === i)

  it('WeekStrip: heute (gefüllt) und gewählt (Rahmen) sitzen je am richtigen Tag, und nur dort', () => {
    render(<WeekStrip selected="2026-11-27" today="2026-11-24" onSelect={() => {}} />)
    expect(pressed()).toEqual(only(4))
    expect(current()).toEqual(only(1))
    const circles = screen.getAllByRole('button').map((b) => b.querySelectorAll('span')[1]!)
    expect(circles.map((c) => c.classList.contains('bg-accent-fill'))).toEqual(only(1))
    expect(circles.map((c) => c.classList.contains('ring-accent'))).toEqual(only(4))
    expect(circles.map((c) => c.textContent)).toEqual(['23', '24', '25', '26', '27', '28', '29'])
  })

  it('WeekStrip: Auswahl in einer anderen Woche zeigt diese Woche; heute ist dort nicht markiert', () => {
    const view = render(<WeekStrip selected="2026-11-24" today="2026-11-24" onSelect={() => {}} />)
    view.rerender(<WeekStrip selected="2026-12-09" today="2026-11-24" onSelect={() => {}} />)
    expect(pressed()).toEqual(only(2))
    expect(current()).toEqual(Array(7).fill(false))
    expect(screen.getByRole('button', { name: 'Mittwoch, 9. Dezember' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('SectionHeader fluchtet mit ListGroup und Notice (mx-4)', () => {
    const { container } = render(<SectionHeader>Einträge</SectionHeader>)
    expect(container.firstElementChild).toHaveClass('mx-4')
    expect(container.firstElementChild).not.toHaveClass('mx-5')
  })
})

describe('Kontrast und installierte App', () => {
  it('docs/design/kontrast.mjs läuft ohne Fehler: alle Paare erfüllen WCAG AA', () => {
    const out = execFileSync(process.execPath, [resolve(root, 'docs/design/kontrast.mjs')], { encoding: 'utf8' })
    expect(out).toContain('Alle Paare erfüllen WCAG AA.')
  })

  it('Statusleiste der installierten iOS-App steht auf „default“ (nicht weiße Schrift auf hellem Grund)', () => {
    const doc = new DOMParser().parseFromString(read('index.html'), 'text/html')
    const metas = doc.querySelectorAll('meta[name="apple-mobile-web-app-status-bar-style"]')
    expect(metas).toHaveLength(1)
    expect(metas[0]!.getAttribute('content')).toBe('default')
  })
})
