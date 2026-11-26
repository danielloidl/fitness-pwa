import type { ReactNode } from 'react'
import { cx } from './cx'

/**
 * Inline-Hinweis (Info / Erfolg / Fehler) als Karte mit farbigem Streifen.
 * Fehler werden als role="alert" angekündigt.
 * Nutzung: <Notice tone="error">Das Gewicht muss größer als 0 sein.</Notice>
 */
export function Notice({ tone = 'info', children }: { tone?: 'info' | 'success' | 'error'; children: ReactNode }) {
  const bar = { info: 'bg-accent', success: 'bg-success', error: 'bg-danger' }[tone]
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className="relative mx-4 overflow-hidden rounded-inner bg-card py-3 pl-5 pr-4 text-callout shadow-card"
    >
      <span className={cx('absolute inset-y-0 left-0 w-1', bar)} aria-hidden="true" />
      {children}
    </div>
  )
}
