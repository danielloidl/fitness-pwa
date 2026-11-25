import type { ReactNode } from 'react'

/**
 * Kleine Abschnittsüberschrift über einer ListGroup (iOS „Section Header“), optional mit Aktion rechts.
 * Nutzung: <SectionHeader>Heute</SectionHeader>
 */
export function SectionHeader({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mx-4 mb-1.5 mt-6 flex min-h-6 items-end justify-between">
      <h2 className="text-footnote uppercase tracking-wide text-label-2">{children}</h2>
      {action}
    </div>
  )
}
