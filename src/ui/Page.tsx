import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { cx } from './cx'

/**
 * Seitenrahmen: Large Title mit Aktionen in EINER Zeile (Spec §7). Beim Scrollen erscheint darüber eine Leiste
 * mit kompaktem Titel; die Aktionen bleiben an derselben Stelle stehen.
 * Jede Tab-Seite beginnt damit:
 *   <Page title="Training" trailing={<IconButton label="Hinzufügen">…</IconButton>}> … </Page>
 */
export function Page({ title, trailing, children }: { title: string; trailing?: ReactNode; children: ReactNode }) {
  const sentinelRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)
  const [compact, setCompact] = useState(false)
  // Breite der Aktionen: so viel Platz hält der Titel rechts frei
  const [actionsWidth, setActionsWidth] = useState(0)

  useLayoutEffect(() => {
    setActionsWidth(actionsRef.current?.offsetWidth ?? 0)
  }, [trailing])

  useEffect(() => {
    const el = sentinelRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    // Leiste = Safe-Area oben + 44 px. Kompakt, sobald der Messstreifen (siehe unten) hinter der Safe-Area verschwunden ist.
    const safeTop = Math.max((barRef.current?.offsetHeight ?? 44) - 44, 0)
    const io = new IntersectionObserver(([entry]) => setCompact(!entry!.isIntersecting), {
      rootMargin: `-${safeTop}px 0px 0px 0px`,
    })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const reserved = actionsWidth > 0 ? actionsWidth + 8 : 0

  return (
    <div className="flex flex-col">
      {/* Die Safe-Area oben steht nur hier im Fluss; Leiste und Streifen darunter sind Überlagerungen ohne Höhe. */}
      <div className="relative px-4 pb-3 pt-[var(--sat)]">
        {/* Messstreifen: so weit darf gescrollt werden, bevor die Leiste kommt. Mit Aktionen 12 px (= Abstand zum Inhalt,
            sonst liefe der Inhalt unter die freistehenden Buttons), ohne Aktionen bis der Titel weg ist. */}
        <div ref={sentinelRef} aria-hidden="true" data-compact-sentinel="" className={cx('pointer-events-none absolute inset-x-0 top-[var(--sat)]', trailing ? 'h-3' : 'h-11')} />
        <div className="flex min-h-11 items-center" style={{ paddingRight: reserved }}>
          <h1 className="min-w-0 break-words text-large-title tracking-tight">
            {title}
          </h1>
        </div>
      </div>
      {/* order-first: sichtbar ganz oben, im DOM (Lese- und Fokusreihenfolge) aber nach dem Titel */}
      <div className="pointer-events-none sticky top-0 z-30 order-first h-0">
        {/* deckt Inhalt ab, der unter die Statusleiste scrollt */}
        <div className="absolute inset-x-0 top-0 h-[var(--sat)] bg-bg" aria-hidden="true" />
        <header
          ref={barRef}
          className={cx(
            'absolute inset-x-0 top-0 h-[calc(var(--sat)+2.75rem)]',
            compact && 'pointer-events-auto border-b border-sep backdrop-blur-xl backdrop-saturate-150',
          )}
          style={{ backgroundColor: compact ? 'var(--c-bar)' : 'transparent', transition: 'background-color 200ms' }}
        >
          <div className="absolute inset-x-0 bottom-0 flex h-11 items-center justify-center" style={{ paddingInline: reserved + 16 }}>
            <span
              aria-hidden="true"
              className="truncate text-headline transition-opacity duration-200"
              style={{ opacity: compact ? 1 : 0 }}
            >
              {title}
            </span>
          </div>
        </header>
        {trailing ? (
          <div ref={actionsRef} className="pointer-events-auto absolute right-4 top-[var(--sat)] flex h-11 items-center">
            {trailing}
          </div>
        ) : null}
      </div>
      <div className="pb-6">{children}</div>
    </div>
  )
}
