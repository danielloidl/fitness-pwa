import { useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { cx } from './cx'
import { useOverlay } from './useOverlay'

/**
 * Bestätigungsdialog (zentriert, zwei Pill-Aktionen).
 * Nutzung: <ConfirmDialog open={x} title="Übung löschen?" message="Das kann nicht rückgängig gemacht werden."
 *            confirmLabel="Löschen" destructive onConfirm={…} onCancel={…} />
 */
export interface ConfirmDialogProps {
  open: boolean
  title: string
  message?: string
  confirmLabel?: string
  cancelLabel?: string
  destructive?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'OK',
  cancelLabel = 'Abbrechen',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId()
  const msgId = useId()
  const cancelRef = useRef<HTMLButtonElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  useOverlay({ open, containerRef, initialFocusRef: cancelRef, onEscape: onCancel })

  if (!open) return null

  return createPortal(
    <div ref={containerRef} className="fixed inset-0 z-[60] flex items-center justify-center px-8">
      <div className="absolute inset-0 animate-fade-in bg-scrim" data-testid="dialog-backdrop" onClick={onCancel} />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={message ? msgId : undefined}
        className="relative w-full max-w-[320px] animate-pop-in rounded-sheet bg-card p-5 text-center shadow-sheet"
      >
        <h2 id={titleId} className="text-headline">
          {title}
        </h2>
        {message ? (
          <p id={msgId} className="mt-1 text-callout text-label-2">
            {message}
          </p>
        ) : null}
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="pressable min-h-11 flex-1 rounded-pill bg-card-2 px-4 py-[11px] text-headline text-label"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={cx(
              'pressable min-h-11 flex-1 rounded-pill px-4 py-[11px] text-headline',
              destructive ? 'bg-danger text-on-danger' : 'bg-accent-fill text-on-accent',
            )}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
