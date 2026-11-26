import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ConfirmDialog } from './ConfirmDialog'

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ConfirmDialog', () => {
  it('zeigt Titel und Text, ruft onConfirm bzw. onCancel auf – Bestätigen löst kein onCancel aus', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    render(
      <ConfirmDialog open title="Übung löschen?" message="Nicht rückgängig." confirmLabel="Löschen" destructive onConfirm={onConfirm} onCancel={onCancel} />,
    )
    expect(screen.getByRole('alertdialog', { name: 'Übung löschen?' })).toHaveAccessibleDescription('Nicht rückgängig.')
    await user.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onConfirm).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Löschen' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('fokussiert beim Öffnen „Abbrechen“ (sichere Aktion bei destruktiven Dialogen)', () => {
    render(<ConfirmDialog open title="T" destructive confirmLabel="Löschen" onConfirm={() => {}} onCancel={() => {}} />)
    expect(screen.getByRole('button', { name: 'Abbrechen' })).toHaveFocus()
  })

  it('nutzt die Standard-Beschriftungen „OK“ und „Abbrechen“', () => {
    render(<ConfirmDialog open title="T" onConfirm={() => {}} onCancel={() => {}} />)
    expect(screen.getByRole('button', { name: 'OK' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Abbrechen' })).toBeInTheDocument()
  })

  it('färbt die Bestätigung nur bei destructive rot', () => {
    const { rerender } = render(<ConfirmDialog open title="T" confirmLabel="Weiter" onConfirm={() => {}} onCancel={() => {}} />)
    expect(screen.getByRole('button', { name: 'Weiter' })).toHaveClass('bg-accent-fill', 'text-on-accent')
    expect(screen.getByRole('button', { name: 'Weiter' })).not.toHaveClass('bg-danger')
    rerender(<ConfirmDialog open title="T" confirmLabel="Weiter" destructive onConfirm={() => {}} onCancel={() => {}} />)
    expect(screen.getByRole('button', { name: 'Weiter' })).toHaveClass('bg-danger', 'text-on-danger')
    expect(screen.getByRole('button', { name: 'Weiter' })).not.toHaveClass('bg-accent-fill')
  })

  it('bricht per Escape und per Tippen auf den Hintergrund ab; geschlossen wird nichts gerendert', async () => {
    const user = userEvent.setup()
    const onCancel = vi.fn()
    const { rerender } = render(<ConfirmDialog open title="T" onConfirm={() => {}} onCancel={onCancel} />)
    await user.keyboard('{Escape}')
    expect(onCancel).toHaveBeenCalledTimes(1)
    await user.click(screen.getByTestId('dialog-backdrop'))
    expect(onCancel).toHaveBeenCalledTimes(2)
    rerender(<ConfirmDialog open={false} title="T" onConfirm={() => {}} onCancel={onCancel} />)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })
})
