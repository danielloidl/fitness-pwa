import { useRef, useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ConfirmDialog } from './ConfirmDialog'
import { SegmentedControl } from './Select'
import { Sheet } from './Sheet'
import { TextField } from './TextField'
import { useOverlay } from './useOverlay'

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
})
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.removeAttribute('style')
  document.documentElement.removeAttribute('style')
})

const optionen = [
  { value: 'g', label: 'g' },
  { value: 'kg', label: 'kg' },
  { value: 'kcal', label: 'kcal' },
]

/** Sheet: erst ein Textfeld, danach ein SegmentedControl als letztes Element (Roving-Tabindex). */
function FormSheet({ start = 'kg' }: { start?: string }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [einheit, setEinheit] = useState(start)
  return (
    <>
      <button onClick={() => setOpen(true)}>Öffnen</button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Eintrag">
        <TextField label="Name" value={name} onChange={setName} />
        <SegmentedControl label="Einheit" value={einheit} onChange={setEinheit} options={optionen} />
      </Sheet>
      <button>Außerhalb danach</button>
    </>
  )
}

async function openSheet(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Öffnen' }))
  return screen.getByRole('dialog')
}

describe('Fokusfalle mit SegmentedControl als letztem Element', () => {
  it('Tab vom aktiven Radio führt zurück zum ersten Element, Shift+Tab vom ersten zum aktiven Radio', async () => {
    const user = userEvent.setup()
    render(<><button>Außerhalb davor</button><FormSheet start="kg" /></>)
    const dialog = await openSheet(user)
    const schliessen = screen.getByRole('button', { name: 'Schließen' })
    const aktiv = screen.getByRole('radio', { name: 'kg' })

    await user.tab() // Schließen
    expect(schliessen).toHaveFocus()
    await user.tab() // Name
    await user.tab() // aktives Radio (einziger Tab-Stopp des Segmented Controls)
    expect(aktiv).toHaveFocus()

    await user.tab() // letzter Tab-Stopp → zurück zum ersten Element
    expect(schliessen).toHaveFocus()
    expect(dialog).toContainElement(document.activeElement as HTMLElement)

    await user.tab({ shift: true }) // erstes Element → letzter Tab-Stopp
    expect(aktiv).toHaveFocus()
  })

  it('funktioniert auch, wenn die erste Option aktiv ist', async () => {
    const user = userEvent.setup()
    render(<FormSheet start="g" />)
    await openSheet(user)
    await user.tab()
    await user.tab()
    await user.tab()
    expect(screen.getByRole('radio', { name: 'g' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Schließen' })).toHaveFocus()
  })
})

describe('Fokus beim Öffnen und bei Fokus außerhalb', () => {
  it('Shift+Tab direkt nach dem Öffnen bleibt im Overlay (landet auf dem letzten Element)', async () => {
    const user = userEvent.setup()
    render(<><button>Außerhalb davor</button><FormSheet start="kg" /></>)
    const dialog = await openSheet(user)
    expect(dialog).toHaveFocus()
    await user.tab({ shift: true })
    expect(screen.getByRole('radio', { name: 'kg' })).toHaveFocus()
  })

  it('Tab/Shift+Tab bei Fokus außerhalb des Overlays führen zurück hinein', async () => {
    const user = userEvent.setup()
    render(<FormSheet start="kg" />)
    await openSheet(user)
    const aussen = screen.getByRole('button', { name: 'Außerhalb danach' })
    aussen.focus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Schließen' })).toHaveFocus()
    aussen.focus()
    await user.tab({ shift: true })
    expect(screen.getByRole('radio', { name: 'kg' })).toHaveFocus()
  })
})

describe('Overlay ohne fokussierbare Elemente', () => {
  function Leer() {
    const ref = useRef<HTMLDivElement>(null)
    useOverlay({ open: true, containerRef: ref, onEscape: () => {} })
    return (
      <div ref={ref} tabIndex={-1} data-testid="leer">
        Nur Text
      </div>
    )
  }

  it('Fokus bleibt im Panel bei Tab und Shift+Tab', async () => {
    const user = userEvent.setup()
    render(<><button>Außerhalb</button><Leer /></>)
    const leer = screen.getByTestId('leer')
    expect(leer).toHaveFocus()
    await user.tab()
    expect(leer).toHaveFocus()
    await user.tab({ shift: true })
    expect(leer).toHaveFocus()
  })
})

describe('verschachtelte Overlays', () => {
  function Nested() {
    const [sheet, setSheet] = useState(true)
    const [confirm, setConfirm] = useState(false)
    return (
      <Sheet open={sheet} onClose={() => setSheet(false)} title="Übung">
        <button onClick={() => setConfirm(true)}>Löschen</button>
        <ConfirmDialog open={confirm} title="Wirklich?" onConfirm={() => setConfirm(false)} onCancel={() => setConfirm(false)} />
      </Sheet>
    )
  }

  function renderInRoot() {
    const root = document.createElement('div')
    root.id = 'root'
    document.body.appendChild(root)
    render(<Nested />, { container: root })
    return root
  }

  it('#root bleibt inert, wenn nur das obere Overlay schließt; erst nach dem letzten wird es frei', async () => {
    const user = userEvent.setup()
    const root = renderInRoot()
    await user.click(screen.getByRole('button', { name: 'Löschen' }))
    expect(root).toHaveAttribute('inert')
    await user.keyboard('{Escape}') // schließt nur den Dialog
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(root).toHaveAttribute('inert')
    await user.keyboard('{Escape}') // schließt das Sheet
    expect(root).not.toHaveAttribute('inert')
    root.remove()
  })

  it('Fokus kehrt nach dem Schließen des Dialogs zum „Löschen“-Button im Sheet zurück', async () => {
    const user = userEvent.setup()
    const root = renderInRoot()
    const loeschen = screen.getByRole('button', { name: 'Löschen' })
    await user.click(loeschen)
    expect(screen.getByRole('button', { name: 'Abbrechen' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(loeschen).toHaveFocus()
    root.remove()
  })
})
