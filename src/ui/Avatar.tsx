import type { ReactNode } from 'react'

/**
 * 40-px-Kreis mit Initiale oder Icon (Spec §6.4), dekorativ.
 * Nutzung: <ListRow leading={<Avatar name="Haferflocken" />} … />  oder  <Avatar><DumbbellIcon /></Avatar>
 */
export function Avatar({ name, children }: { name?: string; children?: ReactNode }) {
  const initial = Array.from(name?.trim() ?? '')[0]?.toLocaleUpperCase('de-DE')
  return (
    <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-card-2 text-callout font-bold text-label-2">
      {children ?? initial ?? '?'}
    </span>
  )
}
