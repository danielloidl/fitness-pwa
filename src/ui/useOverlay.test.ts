import { createElement } from 'react'
import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Sheet } from './Sheet'

/**
 * K26: Das Sheet folgt bei offener Tastatur dem sichtbaren Bereich. jsdom hat kein Layout und keinen visualViewport;
 * geprüft wird, welche Maße gesetzt werden. Echte Geometrie: Headless-Messung in belege-p1/.
 */
class FakeViewport extends EventTarget {
  height = 800
  offsetTop = 0
  scale = 1
  change(values: { height?: number; offsetTop?: number; scale?: number }, type: 'resize' | 'scroll' = 'resize') {
    Object.assign(this, values)
    act(() => {
      this.dispatchEvent(new Event(type))
    })
  }
}

let viewport: FakeViewport
const originalViewport = Object.getOwnPropertyDescriptor(window, 'visualViewport')
const originalHeight = window.innerHeight
const setViewport = (value: unknown) => Object.defineProperty(window, 'visualViewport', { configurable: true, value })
const setInnerHeight = (value: number) => Object.defineProperty(window, 'innerHeight', { configurable: true, value })
const wait = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms)
  })

beforeEach(() => {
  vi.useFakeTimers()
  viewport = new FakeViewport()
  setViewport(viewport)
  setInnerHeight(800)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  if (originalViewport) Object.defineProperty(window, 'visualViewport', originalViewport)
  else Reflect.deleteProperty(window, 'visualViewport')
  setInnerHeight(originalHeight)
})

const sheet = (open: boolean) => createElement(Sheet, { open, onClose: () => {}, title: 'Essen hinzufügen', children: 'Inhalt' })

function geometry() {
  const panel = screen.getByRole('dialog')
  const container = panel.parentElement!
  return {
    top: container.style.top,
    bottom: container.style.bottom,
    height: container.style.height,
    maxHeight: panel.style.maxHeight,
    keyboard: container.hasAttribute('data-keyboard'),
  }
}
const CSS_ONLY = { top: '', bottom: '', height: '', maxHeight: '', keyboard: false }
const keyboardAt = (top: number, height: number) => ({
  top: `${top}px`,
  bottom: 'auto',
  height: `${height}px`,
  maxHeight: `${height - 8}px`,
  keyboard: true,
})

describe('Sheet bei offener Tastatur (visualViewport)', () => {
  it('ohne Tastatur setzt es keine eigenen Maße', () => {
    render(sheet(true))
    wait(400)
    expect(geometry()).toEqual(CSS_ONLY)
  })

  it('Tastatur auf: Container liegt im sichtbaren Bereich, Panel höchstens so hoch; zu: wieder nur CSS; erneut: wieder angepasst', () => {
    render(sheet(true))
    viewport.change({ height: 460 })
    expect(geometry()).toEqual(keyboardAt(0, 460))
    viewport.change({ height: 800 })
    expect(geometry()).toEqual(CSS_ONLY)
    viewport.change({ height: 460 })
    expect(geometry()).toEqual(keyboardAt(0, 460))
  })

  it('folgt offsetTop, wenn der sichtbare Bereich verschoben wird (scroll-Ereignis)', () => {
    render(sheet(true))
    viewport.change({ height: 460 })
    viewport.change({ offsetTop: 280 }, 'scroll')
    expect(geometry()).toEqual(keyboardAt(280, 460))
  })

  it('liest offsetTop nach, wenn er erst nach dem Ereignis stimmt: nach zwei Frames und nach 300 ms', () => {
    render(sheet(true))
    viewport.change({ height: 460 })
    viewport.offsetTop = 200
    wait(50)
    expect(geometry()).toEqual(keyboardAt(200, 460))
    viewport.offsetTop = 220
    wait(300)
    expect(geometry()).toEqual(keyboardAt(220, 460))
  })

  it('ist die Tastatur beim Öffnen des Sheets schon da, passt es sofort', () => {
    viewport.height = 460
    render(sheet(true))
    expect(geometry()).toEqual(keyboardAt(0, 460))
  })

  it('kleine Restabweichung (unter 150 px) und Zoomen verschieben nichts', () => {
    render(sheet(true))
    viewport.change({ height: 740, offsetTop: 24 })
    expect(geometry()).toEqual(CSS_ONLY)
    viewport.change({ height: 400, offsetTop: 100, scale: 2 })
    expect(geometry()).toEqual(CSS_ONLY)
  })

  it('auch wenn der Browser innerHeight mit verkleinert, zählt der Layout-Viewport', () => {
    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(800)
    render(sheet(true))
    setInnerHeight(460)
    viewport.change({ height: 460 })
    expect(geometry()).toEqual(keyboardAt(0, 460))
  })

  it('entfernt beim Schließen beide Listener und alle Nachläufer', () => {
    const add = vi.spyOn(viewport, 'addEventListener')
    const remove = vi.spyOn(viewport, 'removeEventListener')
    const view = render(sheet(true))
    expect(add.mock.calls.map(([type]) => type).sort()).toEqual(['resize', 'scroll'])
    viewport.change({ height: 460 })
    view.rerender(sheet(false))
    expect(remove.mock.calls).toEqual(add.mock.calls)
    // ein noch laufender Nachläufer würde die Höhe erneut lesen
    const read = vi.fn(() => 460)
    Object.defineProperty(viewport, 'height', { get: read })
    wait(1000)
    expect(read).not.toHaveBeenCalled()
  })

  it('ein geschlossenes Sheet hört nicht zu', () => {
    const add = vi.spyOn(viewport, 'addEventListener')
    render(sheet(false))
    expect(add).not.toHaveBeenCalled()
  })

  it('ohne visualViewport: öffnet fehlerfrei mit reinem CSS', () => {
    setViewport(undefined)
    render(sheet(true))
    expect(geometry()).toEqual(CSS_ONLY)
  })

  it('Grenzwert: 149 px verdeckt zählt nicht als Tastatur, 150 px schon', () => {
    render(sheet(true))
    viewport.change({ height: 800 - 149 })
    expect(geometry()).toEqual(CSS_ONLY)
    viewport.change({ height: 800 - 150 })
    expect(geometry()).toEqual(keyboardAt(0, 650))
  })

  it('geschlossen gerendert und erst danach geöffnet (rerender): passt sich an und hört zu', () => {
    const view = render(sheet(false))
    view.rerender(sheet(true))
    expect(geometry()).toEqual(CSS_ONLY)
    viewport.change({ height: 460 })
    expect(geometry()).toEqual(keyboardAt(0, 460))
  })

  it('bei offener Tastatur geschlossen und ohne Tastatur erneut geöffnet: keine alten Maße', () => {
    const view = render(sheet(true))
    viewport.change({ height: 460, offsetTop: 280 })
    view.rerender(sheet(false))
    viewport.change({ height: 800, offsetTop: 0 })
    view.rerender(sheet(true))
    expect(geometry()).toEqual(CSS_ONLY)
  })

  it('scrollt der sichtbare Bereich zurück auf offsetTop 0, liegt der Container wieder oben', () => {
    render(sheet(true))
    viewport.change({ height: 460, offsetTop: 280 })
    expect(geometry()).toEqual(keyboardAt(280, 460))
    viewport.change({ offsetTop: 0 }, 'scroll')
    expect(geometry()).toEqual(keyboardAt(0, 460))
  })

  it('der Hintergrund ist `fixed` und bleibt damit vollflächig, wenn der Container kleiner wird', () => {
    render(sheet(true))
    viewport.change({ height: 460 })
    const backdrop = screen.getByTestId('sheet-backdrop')
    expect(backdrop).toHaveClass('fixed', 'inset-0')
    expect(backdrop).not.toHaveClass('absolute')
  })
})
