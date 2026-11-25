import type { ReactNode } from 'react'
import { cx } from './cx'

/**
 * Kleines Etikett, z. B. „Rekord“. Farbe über Zustand, Kontrast über Token.
 * Nutzung: <Badge tone="warning">Neuer Rekord</Badge>
 */
export function Badge({ tone = 'accent', children }: { tone?: 'accent' | 'success' | 'warning' | 'danger'; children: ReactNode }) {
  const tones = {
    accent: 'bg-accent-fill text-on-accent',
    success: 'bg-success text-on-success',
    warning: 'bg-warning text-on-warning',
    danger: 'bg-danger text-on-danger',
  }
  return (
    <span className={cx('inline-flex items-center rounded-full px-2.5 py-0.5 text-caption font-semibold', tones[tone])}>
      {children}
    </span>
  )
}
