import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react'
import { cx } from './cx'

/**
 * Gruppierte Liste (inset grouped): abgerundete Gruppe auf grauem Grund,
 * Trennlinien mit Einzug, Zeilen mindestens 44 pt hoch.
 *
 * Nutzung:
 *   <ListGroup footer="Tippen zum Bearbeiten">
 *     <ListRow title="Bankdrücken" subtitle="Brust" onClick={…} />              // mit Chevron
 *     <ListRow title="Gewicht" value="82,5 kg" />                                // nur Anzeige
 *     <ListRow title="Löschen" destructive onClick={…} />                        // Aktion
 *   </ListGroup>
 */
export function ListGroup({
  children,
  footer,
  className,
  ...rest
}: { children: ReactNode; footer?: ReactNode } & HTMLAttributes<HTMLUListElement>) {
  return (
    <div className={cx('mx-4', className)}>
      <ul className="list-none overflow-hidden rounded-card bg-card p-0 shadow-card" {...rest}>
        {children}
      </ul>
      {footer ? <p className="mx-4 mt-1.5 text-footnote text-label-2">{footer}</p> : null}
    </div>
  )
}

export interface ListRowProps {
  title: ReactNode
  subtitle?: ReactNode
  /** Wert rechts (z. B. „82,5 kg“). */
  value?: ReactNode
  /** Icon/Element links. */
  leading?: ReactNode
  /** Rote Aktion (z. B. Löschen). */
  destructive?: boolean
  /** Chevron anzeigen; Standard: an, sobald onClick gesetzt ist. */
  chevron?: boolean
  onClick?: ButtonHTMLAttributes<HTMLButtonElement>['onClick']
  /** Optionale Zusatzaktion rechts außerhalb der Tippfläche (z. B. Löschen-Button). */
  trailing?: ReactNode
}

export function ListRow({ title, subtitle, value, leading, destructive, chevron, onClick, trailing }: ListRowProps) {
  const showChevron = chevron ?? Boolean(onClick && !destructive)
  const content = (
    <>
      {leading ? <span className="mr-3 flex shrink-0 items-center text-accent">{leading}</span> : null}
      <span className="min-w-0 flex-1 text-left">
        <span className={cx('block truncate text-body', destructive ? 'text-danger' : 'text-label')}>{title}</span>
        {subtitle ? <span className="block truncate text-footnote text-label-2">{subtitle}</span> : null}
      </span>
      {value ? <span className="ml-3 shrink-0 text-body text-label-2">{value}</span> : null}
      {showChevron ? <Chevron /> : null}
    </>
  )
  const rowClass = 'flex min-h-11 w-full items-center px-4 py-2'
  // Trennlinie mit Einzug am <li> (läuft bis zum Zeilenende, auch unter einem trailing-Element); nicht bei der letzten Zeile.
  return (
    <li className="relative flex items-stretch after:pointer-events-none after:absolute after:bottom-0 after:left-4 after:right-0 after:border-b after:border-sep after:content-[''] last:after:hidden">
      {onClick ? (
        <button type="button" onClick={onClick} className={cx(rowClass, 'pressable')}>
          {content}
        </button>
      ) : (
        <div className={rowClass}>{content}</div>
      )}
      {trailing ? <div className="flex items-center pr-2">{trailing}</div> : null}
    </li>
  )
}

function Chevron() {
  return (
    <svg className="ml-2 shrink-0 text-label-3" width="8" height="14" viewBox="0 0 8 14" fill="none" aria-hidden="true">
      <path d="M1 1l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
