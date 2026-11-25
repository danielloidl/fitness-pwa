import type { HTMLAttributes } from 'react'
import { cx } from './cx'

/**
 * Abgerundete Karte (Radius 12 px, dezenter Schatten, kein harter Rahmen).
 * Nutzung: <Card><p>Inhalt</p></Card>
 */
export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('rounded-card bg-card p-4 shadow-card', className)} {...rest} />
}
