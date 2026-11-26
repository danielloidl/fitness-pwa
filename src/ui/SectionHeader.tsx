import type { ReactNode } from 'react'
import { cx } from './cx'

/**
 * Abschnittsüberschrift über einer ListGroup (Sentence case, nicht in Versalien), optional mit Aktion rechts.
 * Die Aktion steht mittig zur Titelzeile; ihre Tippfläche (44 px) ragt oben und unten über, ohne die Zeile zu vergrößern.
 * Nutzung: <SectionHeader>Heute gegessen</SectionHeader>
 *          <SectionHeader action={<Button variant="text" className="-mr-3 px-3">Ändern</Button>}>Heute</SectionHeader>
 */
export function SectionHeader({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    // mit Aktion 10 px Abstand nach unten: so weit ragt die Tippfläche aus der 24 px hohen Zeile
    <div className={cx('mx-4 mt-6 flex min-h-6 justify-between gap-3', action ? 'mb-2.5 items-center' : 'mb-2 items-end')}>
      <h2 className="text-footnote text-label-2">{children}</h2>
      {action ? <div className="flex h-6 shrink-0 items-center">{action}</div> : null}
    </div>
  )
}
