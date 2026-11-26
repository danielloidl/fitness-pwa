import type { ReactNode } from 'react'
import { cx } from './cx'
import { TrophyIcon } from './icons'

/**
 * Pill-Etikett (Spec §6.8). „record“ zeigt zusätzlich einen Pokal, „run“ ist leise getönt (läuft).
 * Nutzung: <Badge tone="record">Rekord</Badge>  ·  <Badge tone="run">Läuft</Badge>
 */
export type BadgeTone = 'accent' | 'success' | 'warning' | 'danger' | 'run' | 'record'

const tones: Record<BadgeTone, string> = {
  accent: 'bg-accent-fill text-on-accent',
  success: 'bg-success text-on-success',
  warning: 'bg-warning text-on-warning',
  danger: 'bg-danger text-on-danger',
  run: 'bg-accent-soft text-on-accent-soft',
  record: 'bg-warning text-on-warning',
}

export function Badge({ tone = 'accent', children }: { tone?: BadgeTone; children: ReactNode }) {
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-pill px-2.5 py-0.5 text-caption', tones[tone])}>
      {tone === 'record' ? <TrophyIcon width={12} height={12} strokeWidth={2.4} /> : null}
      {children}
    </span>
  )
}
