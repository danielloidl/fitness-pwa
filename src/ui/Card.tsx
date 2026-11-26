import type { HTMLAttributes, ReactNode } from 'react'
import { cx } from './cx'

/**
 * Karte (Radius 20, Schatten; dunkel 1-px-Rand), Spec §6.3.
 * Nutzung: <Card><p>Inhalt</p></Card>  ·  <Card hero heading="Heute" action={<Button variant="text">Ziel ändern</Button>}>…</Card>
 */
export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** 20 px statt 16 px Innenabstand. */
  hero?: boolean
  /** Kartentitel links (title-2). */
  heading?: ReactNode
  /** Aktion rechts neben dem Titel. */
  action?: ReactNode
}

export function Card({ className, hero = false, heading, action, children, ...rest }: CardProps) {
  return (
    <div className={cx('rounded-card bg-card shadow-card', hero ? 'p-5' : 'p-4', className)} {...rest}>
      {heading || action ? (
        <div className="mb-2 flex min-h-11 items-center justify-between gap-3">
          {heading ? <h2 className="min-w-0 truncate text-title-2">{heading}</h2> : <span />}
          {action}
        </div>
      ) : null}
      {children}
    </div>
  )
}
