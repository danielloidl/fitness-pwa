import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ConfirmDialog } from './ConfirmDialog'
import { Sheet } from './Sheet'

let scrollTo: ReturnType<typeof vi.fn>
const originalScrollY = Object.getOwnPropertyDescriptor(window, 'scrollY')
beforeEach(() => {
  scrollTo = vi.fn()
  vi.stubGlobal('scrollTo', scrollTo)
  Object.defineProperty(window, 'scrollY', { value: 120, configurable: true })
})
afterEach(() => {
  vi.unstubAllGlobals()
  // Überschreibungen zurücksetzen, damit nichts in andere Tests/Dateien durchsickert
  if (originalScrollY) Object.defineProperty(window, 'scrollY', originalScrollY)
  else Reflect.deleteProperty(window, 'scrollY')
  document.body.removeAttribute('style')
  document.documentElement.removeAttribute('style')
})

function Harness({ onClose }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}>Öffnen</button>
      <Sheet
        open={open}
        onClose={() => {
          onClose?.()
          setOpen(false)
        }}
        title="Neue Übung"
      >
        <input aria-label="Name" />
        <input aria-label="Gewicht" />
      </Sheet>
    </>
  )
}

/** Sheet, in dem sich per Button ein ConfirmDialog öffnen lässt (wie in der echten App). */
function Nested({ onSheetClose, onDialogCancel }: { onSheetClose: () => void; onDialogCancel: () => void }) {
  const [confirm, setConfirm] = useState(false)
  return (
    <Sheet open onClose={onSheetClose} title="Übung">
      <button onClick={() => setConfirm(true)}>Löschen</button>
      <ConfirmDialog
        open={confirm}
        title="Wirklich löschen?"
        onConfirm={() => setConfirm(false)}
        onCancel={() => {
          onDialogCancel()
          setConfirm(false)
        }}
      />
    </Sheet>
  )
}

describe('Sheet', () => {
  it('rendert nichts, solange es geschlossen ist', () => {
    render(<Sheet open={false} onClose={() => {}} title="Titel">x</Sheet>)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('öffnet als Dialog mit Titel, fokussiert das Panel und schließt per Button', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<Harness onClose={onClose} />)
    await user.click(screen.getByRole('button', { name: 'Öffnen' }))
    const dialog = screen.getByRole('dialog', { name: 'Neue Übung' })
    expect(dialog).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Schließen' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('schließt per Escape genau einmal und gibt den Fokus an den Auslöser zurück', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<Harness onClose={onClose} />)
    const trigger = screen.getByRole('button', { name: 'Öffnen' })
    await user.click(trigger)
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('schließt per Tippen auf den Backdrop, nicht per Tippen ins Sheet', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<Sheet open onClose={onClose} title="Titel"><p>Inhalt</p></Sheet>)
    await user.click(screen.getByText('Inhalt'))
    expect(onClose).not.toHaveBeenCalled()
    await user.click(screen.getByTestId('sheet-backdrop'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('hält Tab/Shift+Tab im Dialog (Fokusfalle)', async () => {
    const user = userEvent.setup()
    render(<><button>Außerhalb</button><Harness /></>)
    await user.click(screen.getByRole('button', { name: 'Öffnen' }))
    const dialog = screen.getByRole('dialog')
    const schliessen = screen.getByRole('button', { name: 'Schließen' })
    const gewicht = screen.getByLabelText('Gewicht')
    await user.tab()
    expect(schliessen).toHaveFocus()
    await user.tab()
    await user.tab()
    expect(gewicht).toHaveFocus()
    await user.tab() // vom letzten Element zurück zum ersten
    expect(schliessen).toHaveFocus()
    await user.tab({ shift: true }) // vom ersten zum letzten
    expect(gewicht).toHaveFocus()
    expect(dialog).toContainElement(document.activeElement as HTMLElement)
  })

  it('setzt #root inert, solange offen, und hebt es danach auf', async () => {
    const user = userEvent.setup()
    const root = document.createElement('div')
    root.id = 'root'
    document.body.appendChild(root)
    render(<Harness />, { container: root })
    expect(root).not.toHaveAttribute('inert')
    await user.click(screen.getByRole('button', { name: 'Öffnen' }))
    expect(root).toHaveAttribute('inert')
    await user.keyboard('{Escape}')
    expect(root).not.toHaveAttribute('inert')
    root.remove()
  })

  it('sperrt das Scrollen (body fixed, Scrollposition gemerkt) und stellt alles exakt wieder her', async () => {
    const user = userEvent.setup()
    document.body.style.overflow = 'auto'
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Öffnen' }))
    expect(document.body.style.position).toBe('fixed')
    expect(document.body.style.top).toBe('-120px')
    expect(document.documentElement.style.overflow).toBe('hidden')
    await user.keyboard('{Escape}')
    expect(document.body.style.position).toBe('')
    expect(document.body.style.top).toBe('')
    expect(document.body.style.width).toBe('')
    expect(document.body.style.overflow).toBe('auto') // ursprünglicher Wert
    expect(document.documentElement.style.overflow).toBe('')
    expect(scrollTo).toHaveBeenCalledWith(0, 120)
  })
})

describe('verschachtelte Overlays (Sheet + ConfirmDialog)', () => {
  it('Escape schließt nur das oberste Overlay, danach das nächste', async () => {
    const user = userEvent.setup()
    const onSheetClose = vi.fn()
    const onDialogCancel = vi.fn()
    render(<Nested onSheetClose={onSheetClose} onDialogCancel={onDialogCancel} />)
    await user.click(screen.getByRole('button', { name: 'Löschen' }))
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(onDialogCancel).toHaveBeenCalledTimes(1)
    expect(onSheetClose).not.toHaveBeenCalled()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(onSheetClose).toHaveBeenCalledTimes(1)
  })

  it('das untere Sheet ist inert, solange der Dialog oben liegt; Scroll-Sperre bleibt bis zuletzt', async () => {
    const user = userEvent.setup()
    render(<Nested onSheetClose={() => {}} onDialogCancel={() => {}} />)
    const sheetContainer = screen.getByRole('dialog').parentElement!
    expect(sheetContainer).not.toHaveAttribute('inert')
    await user.click(screen.getByRole('button', { name: 'Löschen' }))
    expect(sheetContainer).toHaveAttribute('inert')
    expect(screen.getByRole('button', { name: 'Abbrechen' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(sheetContainer).not.toHaveAttribute('inert')
    expect(document.body.style.position).toBe('fixed') // Sheet ist noch offen
    expect(scrollTo).not.toHaveBeenCalled()
  })
})
