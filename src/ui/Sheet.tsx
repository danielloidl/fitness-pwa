import { useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useOverlay, useVisibleViewport } from './useOverlay'

/**
 * Bottom Sheet (Modal) mit Griff, Backdrop, Slide-Up-Animation.
 * Schließt per Tippen außerhalb, Escape oder „Schließen“-Button.
 * Bei offener Bildschirmtastatur sitzt das Sheet im sichtbaren Bereich darüber (useVisibleViewport).
 * Nutzung:
 *   <Sheet open={offen} onClose={() => setOffen(false)} title="Neue Übung">
 *     <TextField label="Name" … />
 *     <Button fullWidth size="large">Speichern</Button>
 *   </Sheet>
 */
export interface SheetProps {
  open: boolean
  onClose: () => void
  title: string
  closeLabel?: string
  children: ReactNode
}

export function Sheet({ open, onClose, title, closeLabel = 'Schließen', children }: SheetProps) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  useOverlay({ open, containerRef, initialFocusRef: panelRef, onEscape: onClose })
  useVisibleViewport({ open, containerRef, panelRef })

  if (!open) return null

  return createPortal(
    <div ref={containerRef} className="fixed inset-0 z-50 flex items-end justify-center">
      {/* fixed: bleibt vollflächig, auch wenn der Container bei offener Tastatur kleiner wird */}
      <div className="fixed inset-0 animate-fade-in bg-scrim" data-testid="sheet-backdrop" onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative flex max-h-[92dvh] w-full max-w-xl animate-sheet-up flex-col overscroll-contain rounded-t-sheet bg-card shadow-sheet outline-none"
      >
        <div className="mx-auto mt-2 h-[5px] w-9 shrink-0 rounded-pill bg-label-3" aria-hidden="true" />
        <div className="flex min-h-11 shrink-0 items-center justify-between gap-3 px-5 pt-1">
          <h2 id={titleId} className="min-w-0 truncate text-title-2">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="pressable -mr-2 min-h-11 min-w-11 shrink-0 px-2 text-headline text-accent"
          >
            {closeLabel}
          </button>
        </div>
        <div className="overflow-y-auto overscroll-contain px-5 pb-[calc(1rem+var(--sab))] pt-2 in-data-keyboard:pb-4">{children}</div>
      </div>
    </div>,
    document.body,
  )
}
