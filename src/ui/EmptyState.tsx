import type { ReactNode } from 'react'
import { Button } from './Button'
import { cx } from './cx'

/**
 * Leerzustand / Fehlerzustand: Icon im Kreis, Titel, erklärender Text, optionaler Button.
 * Texte auf Deutsch, sagen was fehlt UND was man tun kann.
 * Nutzung: <EmptyState icon={<DumbbellIcon />} title="Noch keine Übungen"
 *            text="Lege deine erste Übung an." actionLabel="Übung anlegen" onAction={…} />
 */
export interface EmptyStateProps {
  icon?: ReactNode
  title: string
  text?: string
  actionLabel?: string
  onAction?: () => void
  /** „error“ färbt das Icon rot und meldet den Text als Hinweis (role=alert). */
  tone?: 'neutral' | 'error'
}

export function EmptyState({ icon, title, text, actionLabel, onAction, tone = 'neutral' }: EmptyStateProps) {
  return (
    <div
      role={tone === 'error' ? 'alert' : undefined}
      className="mx-auto flex max-w-sm flex-col items-center px-8 py-12 text-center"
    >
      {icon ? (
        <div
          className={cx('mb-4 flex h-24 w-24 items-center justify-center rounded-pill bg-card-2', tone === 'error' ? 'text-danger' : 'text-label-2')}
          aria-hidden="true"
        >
          {icon}
        </div>
      ) : null}
      <h2 className="text-title-2">{title}</h2>
      {text ? <p className="mt-1 text-callout text-label-2">{text}</p> : null}
      {actionLabel && onAction ? (
        <Button className="mt-5" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  )
}
