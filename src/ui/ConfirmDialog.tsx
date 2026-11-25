import { useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useOverlay } from './useOverlay'

/**
 * Bestätigungsdialog im iOS-Alert-Stil (zentriert, zwei Aktionen).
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
    <div ref={containerRef} className="fixed inset-0 z-[60] flex items-center justify-center px-10">
      <div className="absolute inset-0 animate-fade-in bg-scrim" data-testid="dialog-backdrop" onClick={onCancel} />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={message ? msgId : undefined}
        className="relative w-full max-w-[280px] animate-pop-in overflow-hidden rounded-[14px] bg-bar text-center backdrop-blur-xl backdrop-saturate-150"
      >
        <div className="px-4 pb-4 pt-5">
          <h2 id={titleId} className="text-body font-semibold">
            {title}
          </h2>
          {message ? (
            <p id={msgId} className="mt-1 text-footnote text-label">
              {message}
            </p>
          ) : null}
        </div>
        <div className="flex border-t border-sep">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="pressable min-h-11 flex-1 border-r border-sep text-body text-accent"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`pressable min-h-11 flex-1 text-body font-semibold ${destructive ? 'text-danger' : 'text-accent'}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
