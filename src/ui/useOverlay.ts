import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'

/**
 * Gemeinsame Logik für Sheet und ConfirmDialog (modale Overlays):
 * - Escape-Stapel: Escape schließt nur das oberste Overlay.
 * - Fokus: beim Öffnen ins Overlay (oder auf `initialFocus`), Tab/Shift+Tab bleiben im obersten Overlay,
 *   beim Schließen zurück auf das auslösende Element.
 * - Inert: #root und alle darunterliegenden Overlays sind `inert`, solange ein Overlay oben liegt.
 * - Scroll-Sperre (iOS-tauglich): body `position: fixed` mit gemerkter Scrollposition + html `overflow: hidden`;
 *   mit Zähler für verschachtelte Overlays, beim letzten Schließen exakt zurückgesetzt.
 */
interface Entry {
  container: HTMLElement
  onEscape: () => void
}

const stack: Entry[] = []
let lock: { scrollY: number; body: Partial<CSSStyleDeclaration>; htmlOverflow: string } | null = null

const BODY_KEYS = ['position', 'top', 'left', 'right', 'width', 'overflow'] as const

function lockScroll() {
  if (stack.length !== 1) return
  const body = document.body
  const prev: Partial<CSSStyleDeclaration> = {}
  for (const k of BODY_KEYS) prev[k] = body.style[k]
  lock = { scrollY: window.scrollY, body: prev, htmlOverflow: document.documentElement.style.overflow }
  Object.assign(body.style, { position: 'fixed', top: `${-lock.scrollY}px`, left: '0', right: '0', width: '100%', overflow: 'hidden' })
  document.documentElement.style.overflow = 'hidden'
}

function unlockScroll() {
  if (stack.length !== 0 || !lock) return
  const { scrollY, body, htmlOverflow } = lock
  for (const k of BODY_KEYS) document.body.style[k] = body[k] ?? ''
  document.documentElement.style.overflow = htmlOverflow
  lock = null
  window.scrollTo(0, scrollY)
}

function setInert(el: Element | null, on: boolean) {
  if (!el) return
  if (on) el.setAttribute('inert', '')
  else el.removeAttribute('inert')
}

function updateInert() {
  setInert(document.getElementById('root'), stack.length > 0)
  stack.forEach((e, i) => setInert(e.container, i < stack.length - 1))
}

const CANDIDATES = 'a[href], button, input, select, textarea, summary, [tabindex]'

/** Nur Elemente, die tatsächlich per Tab erreichbar sind (tabindex ≥ 0, nicht disabled/hidden/inert/unsichtbar). */
function tabbables(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(CANDIDATES)].filter((el) => {
    if (el.tabIndex < 0) return false
    if ((el as HTMLButtonElement).disabled) return false
    if (el instanceof HTMLInputElement && el.type === 'hidden') return false
    if (el.closest('[hidden], [inert]')) return false
    const style = getComputedStyle(el)
    return style.display !== 'none' && style.visibility !== 'hidden'
  })
}

export function useOverlay({
  open,
  containerRef,
  initialFocusRef,
  onEscape,
}: {
  open: boolean
  containerRef: RefObject<HTMLElement | null>
  initialFocusRef?: RefObject<HTMLElement | null>
  onEscape: () => void
}) {
  const escapeRef = useRef(onEscape)
  useEffect(() => {
    escapeRef.current = onEscape
  })

  useEffect(() => {
    const container = containerRef.current
    if (!open || !container) return
    const previous = document.activeElement as HTMLElement | null
    const entry: Entry = { container, onEscape: () => escapeRef.current() }
    stack.push(entry)
    lockScroll()
    updateInert()
    ;(initialFocusRef?.current ?? container).focus()

    const onKey = (e: KeyboardEvent) => {
      if (stack[stack.length - 1] !== entry) return
      if (e.key === 'Escape') {
        e.preventDefault()
        entry.onEscape()
      } else if (e.key === 'Tab') {
        const items = tabbables(container)
        if (items.length === 0) {
          e.preventDefault()
          container.focus()
          return
        }
        const first = items[0]!
        const last = items[items.length - 1]!
        const active = document.activeElement as HTMLElement | null
        const index = active ? items.indexOf(active) : -1
        let target: HTMLElement | null = null
        if (index >= 0) {
          // auf einem Tab-Stopp: nur an den Rändern umlenken
          if (e.shiftKey && index === 0) target = last
          else if (!e.shiftKey && index === items.length - 1) target = first
        } else if (!active || !container.contains(active)) {
          // Fokus außerhalb → zurück ins Overlay
          target = e.shiftKey ? last : first
        } else {
          // Fokus im Overlay, aber auf keinem Tab-Stopp (Panel selbst, Radio mit tabindex -1 …):
          // nächsten/vorigen Tab-Stopp in Dokumentreihenfolge suchen, sonst umlaufen
          const FOLLOWING = Node.DOCUMENT_POSITION_FOLLOWING
          const PRECEDING = Node.DOCUMENT_POSITION_PRECEDING
          target = e.shiftKey
            ? ([...items].reverse().find((i) => active.compareDocumentPosition(i) & PRECEDING) ?? last)
            : (items.find((i) => active.compareDocumentPosition(i) & FOLLOWING) ?? first)
        }
        if (target) {
          e.preventDefault()
          target.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)

    return () => {
      document.removeEventListener('keydown', onKey)
      stack.splice(stack.indexOf(entry), 1)
      updateInert()
      unlockScroll()
      previous?.focus?.()
    }
  }, [open, containerRef, initialFocusRef])
}
