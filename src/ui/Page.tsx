import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

/**
 * Seitenrahmen mit Navigationsleiste (Blur, sticky) und Large Title.
 * Beim Scrollen blendet die Leiste den kompakten Titel ein (wie iOS).
 * Jede Tab-Seite beginnt damit:
 *   <Page title="Training" trailing={<IconButton label="Hinzufügen">…</IconButton>}> … </Page>
 */
export function Page({ title, trailing, children }: { title: string; trailing?: ReactNode; children: ReactNode }) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const headerRef = useRef<HTMLElement>(null)
  const [compact, setCompact] = useState(false)

  useEffect(() => {
    const el = titleRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    // Höhe der Leiste (inkl. Safe-Area oben) = Schwelle, ab der der kompakte Titel erscheint
    const headerHeight = headerRef.current?.offsetHeight ?? 44
    // Large Title scrollt unter die Navigationsleiste → kompakten Titel zeigen
    const io = new IntersectionObserver(([entry]) => setCompact(!entry!.isIntersecting), {
      rootMargin: `-${headerHeight}px 0px 0px 0px`,
    })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <div>
      <header
        ref={headerRef}
        className="sticky top-0 z-30 flex items-center justify-between px-4 pt-[var(--sat)] backdrop-blur-xl backdrop-saturate-150"
        style={{ background: compact ? 'var(--c-bar)' : 'transparent', transition: 'background-color 200ms' }}
      >
        <div className="relative flex h-11 w-full items-center justify-center">
          <span
            aria-hidden="true"
            className="truncate text-body font-semibold transition-opacity duration-200"
            style={{ opacity: compact ? 1 : 0 }}
          >
            {title}
          </span>
          <div className="absolute inset-y-0 right-[-8px] flex items-center">{trailing}</div>
        </div>
        {compact ? (
          <span className="pointer-events-none absolute inset-x-0 bottom-0 border-b border-sep" aria-hidden="true" />
        ) : null}
      </header>
      <h1 ref={titleRef} className="px-4 pb-2 pt-1 text-large-title font-bold">
        {title}
      </h1>
      <div className="pb-6">{children}</div>
    </div>
  )
}
