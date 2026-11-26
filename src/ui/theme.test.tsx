import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SegmentedControl } from './Select'
import { applyTheme, readTheme, THEME_OPTIONS, useTheme } from './theme'

const HTML = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8')
const INIT = readFileSync(resolve(process.cwd(), 'public/theme-init.js'), 'utf8')

/** Speicher und matchMedia als kontrollierbare Nachbildungen. */
let store: Map<string, string>
let dark = false
let listeners: Set<() => void>

function fakeStorage(broken = false) {
  const fail = () => {
    throw new Error('Speicher gesperrt')
  }
  return {
    getItem: broken ? fail : (k: string) => store.get(k) ?? null,
    setItem: broken ? fail : (k: string, v: string) => void store.set(k, v),
  }
}

function setSystemDark(value: boolean) {
  dark = value
  listeners.forEach((fn) => fn())
}

const themeColor = () => document.querySelector('meta[name="theme-color"]')!.getAttribute('content')
const colorScheme = () => document.querySelector('meta[name="color-scheme"]')!.getAttribute('content')

/** Die echten Meta-Tags aus index.html, damit Farben und Startwerte nicht im Test nachgebaut werden. */
function resetDocument() {
  const doc = new DOMParser().parseFromString(HTML, 'text/html')
  document.head.innerHTML = [...doc.head.querySelectorAll('meta[name="theme-color"], meta[name="color-scheme"]')].map((m) => m.outerHTML).join('')
  delete document.documentElement.dataset.theme
}

const runInit = () => new Function(INIT)()

beforeEach(() => {
  store = new Map()
  dark = false
  listeners = new Set()
  vi.stubGlobal('localStorage', fakeStorage())
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return dark
    },
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  }))
  resetDocument()
})
afterEach(() => {
  vi.unstubAllGlobals()
  document.head.innerHTML = ''
  delete document.documentElement.dataset.theme
})

function Umschalter() {
  const { theme, setTheme } = useTheme()
  return (
    <>
      <output>{theme}</output>
      <SegmentedControl label="Darstellung" value={theme} onChange={setTheme} options={THEME_OPTIONS} />
    </>
  )
}
const current = () => screen.getByRole('status').textContent

describe('useTheme (K23)', () => {
  it('Standard ist Hell, wenn nichts gespeichert ist', () => {
    render(<Umschalter />)
    expect(current()).toBe('hell')
    expect(document.documentElement.dataset.theme).toBe('hell')
    expect(themeColor()).toBe('#F4F5F7')
    expect(colorScheme()).toBe('light')
  })

  it.each(['', 'blau', 'DUNKEL', 'dark'])('ungültiger Speicherwert %j gilt als Hell', (wert) => {
    store.set('fta-theme', wert)
    render(<Umschalter />)
    expect(current()).toBe('hell')
    expect(document.documentElement.dataset.theme).toBe('hell')
  })

  it('Umschalten auf Dunkel setzt Attribut, Speicher und theme-color sofort; Zurück auf Hell ebenso', async () => {
    const user = userEvent.setup()
    render(<Umschalter />)
    await user.click(screen.getByRole('radio', { name: 'Dunkel' }))
    expect(current()).toBe('dunkel')
    expect(screen.getByRole('radio', { name: 'Dunkel' })).toBeChecked()
    expect(document.documentElement.dataset.theme).toBe('dunkel')
    expect(store.get('fta-theme')).toBe('dunkel')
    expect(themeColor()).toBe('#0F1114')
    expect(colorScheme()).toBe('dark')
    await user.click(screen.getByRole('radio', { name: 'Hell' }))
    expect(store.get('fta-theme')).toBe('hell')
    expect(themeColor()).toBe('#F4F5F7')
  })

  it('Persistenz: nach einem Neuaufbau (ohne Attribut) wird der gespeicherte Wert gelesen', async () => {
    const user = userEvent.setup()
    const first = render(<Umschalter />)
    await user.click(screen.getByRole('radio', { name: 'Dunkel' }))
    first.unmount()
    resetDocument() // wie ein Neustart: neues Dokument, nur der Speicher bleibt
    render(<Umschalter />)
    expect(current()).toBe('dunkel')
    expect(document.documentElement.dataset.theme).toBe('dunkel')
    expect(themeColor()).toBe('#0F1114')
  })

  it('zwei Aufrufer bleiben gleich', async () => {
    const user = userEvent.setup()
    render(<><Umschalter /><Umschalter /></>)
    await user.click(screen.getAllByRole('radio', { name: 'Dunkel' })[0]!)
    expect(screen.getAllByRole('status').map((s) => s.textContent)).toEqual(['dunkel', 'dunkel'])
  })

  it('„System“ folgt dem Gerätemodus (theme-color) und räumt den Listener wieder auf', async () => {
    const user = userEvent.setup()
    const view = render(<Umschalter />)
    expect(listeners.size).toBe(0)
    await user.click(screen.getByRole('radio', { name: 'System' }))
    expect(colorScheme()).toBe('light dark')
    expect(themeColor()).toBe('#F4F5F7')
    expect(listeners.size).toBe(1)
    act(() => setSystemDark(true))
    expect(themeColor()).toBe('#0F1114')
    expect(document.documentElement.dataset.theme).toBe('system')
    act(() => setSystemDark(false))
    expect(themeColor()).toBe('#F4F5F7')
    await user.click(screen.getByRole('radio', { name: 'Dunkel' }))
    expect(listeners.size).toBe(0)
    await user.click(screen.getByRole('radio', { name: 'System' }))
    view.unmount()
    expect(listeners.size).toBe(0)
  })

  it('gesperrter Speicher: Hell als Start, Umschalten wirkt trotzdem (nur bis zum Neustart)', async () => {
    vi.stubGlobal('localStorage', fakeStorage(true))
    const user = userEvent.setup()
    render(<Umschalter />)
    expect(current()).toBe('hell')
    await user.click(screen.getByRole('radio', { name: 'Dunkel' }))
    expect(current()).toBe('dunkel')
    expect(document.documentElement.dataset.theme).toBe('dunkel')
  })
})

describe('public/theme-init.js', () => {
  const snapshot = () => ({ attr: document.documentElement.dataset.theme, color: themeColor(), scheme: colorScheme() })

  const faelle: [string, string | null, boolean, boolean, string][] = [
    ['nichts gespeichert', null, false, false, 'hell'],
    ['hell', 'hell', true, false, 'hell'],
    ['dunkel', 'dunkel', false, false, 'dunkel'],
    ['system, Gerät hell', 'system', false, false, 'system'],
    ['system, Gerät dunkel', 'system', true, false, 'system'],
    ['ungültiger Wert', 'pink', true, false, 'hell'],
    ['kaputter localStorage', 'dunkel', false, true, 'hell'],
  ]

  it.each(faelle)('%s: gleiches Ergebnis wie useTheme', (_name, wert, geraetDunkel, kaputt, erwartet) => {
    if (wert !== null) store.set('fta-theme', wert)
    dark = geraetDunkel
    vi.stubGlobal('localStorage', fakeStorage(kaputt))

    runInit()
    const ausSkript = snapshot()
    resetDocument()
    applyTheme(readTheme())

    expect(ausSkript).toEqual(snapshot())
    expect(ausSkript.attr).toBe(erwartet)
    const dunkel = erwartet === 'dunkel' || (erwartet === 'system' && geraetDunkel)
    expect(ausSkript.color).toBe(dunkel ? '#0F1114' : '#F4F5F7')
  })

  it('ohne Meta-Tags und ohne matchMedia kein Fehler', () => {
    document.head.innerHTML = ''
    vi.stubGlobal('matchMedia', undefined)
    store.set('fta-theme', 'system')
    expect(runInit).not.toThrow()
    expect(document.documentElement.dataset.theme).toBe('system')
  })
})
