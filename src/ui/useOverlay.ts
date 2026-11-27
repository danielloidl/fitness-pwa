import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'

/**
 * Gemeinsame Logik für Sheet und ConfirmDialog (modale Overlays):
 * - Escape-Stapel: Escape schließt nur das oberste Overlay.
 * - Fokus: beim Öffnen ins Overlay (oder auf `initialFocus`), Tab/Shift+Tab bleiben im obersten Overlay,
 *   beim Schließen zurück auf das auslösende Element.
 * - Inert: #root und alle darunterliegenden Overlays sind `inert`, solange ein Overlay oben liegt.
 * - Scroll-Sperre: der Scroll-Container der App (`[data-scroll-container]`) bekommt `overflow: hidden`,
 *   die Scrollposition wird gemerkt; erst beim letzten Schließen (verschachtelte Overlays) exakt zurückgesetzt.
 *   Das Fenster selbst scrollt nie (index.css), darum braucht es keinen body-Trick.
 */
interface Entry {
  container: HTMLElement
  onEscape: () => void
}

const stack: Entry[] = []
let lock: { el: HTMLElement; scrollTop: number; overflow: string } | null = null

function lockScroll() {
  if (stack.length !== 1) return
  const el = document.querySelector<HTMLElement>('[data-scroll-container]')
  if (!el) return
  lock = { el, scrollTop: el.scrollTop, overflow: el.style.overflow }
  el.style.overflow = 'hidden'
}

function unlockScroll() {
  if (stack.length !== 0 || !lock) return
  const { el, scrollTop, overflow } = lock
  el.style.overflow = overflow
  el.scrollTop = scrollTop
  lock = null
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

/** Ab so viel verdecktem Platz (px) gilt die Bildschirmtastatur als offen; kleinere Abweichungen bleiben unbeachtet. */
const KEYBOARD_MIN = 150

/**
 * Richtet ein unten angedocktes Overlay am sichtbaren Bereich aus, solange die Bildschirmtastatur offen ist (K26).
 * iOS verkleinert dabei nur den Visual Viewport; `fixed inset-0` bleibt so hoch wie vorher und kann nach oben
 * aus dem Bild geschoben sein (Quellen: belege-p1/k26-ursache.md). Dann folgt der Container `offsetTop`/`height`
 * und das Panel wird höchstens so hoch wie der sichtbare Bereich. Ohne Tastatur oder ohne `visualViewport` gilt
 * wieder allein das CSS. Gesetzt wird per CSSOM (`el.style`), das erlaubt die CSP (`style-src 'self'`).
 */
export function useVisibleViewport({
  open,
  containerRef,
  panelRef,
}: {
  open: boolean
  containerRef: RefObject<HTMLElement | null>
  panelRef: RefObject<HTMLElement | null>
}) {
  useEffect(() => {
    const container = containerRef.current
    const panel = panelRef.current
    const viewport = window.visualViewport
    if (!open || !viewport || !container || !panel) return
    let frame = 0
    let timer = 0

    const apply = () => {
      // Bezug ist der Layout-Viewport; falls ein Browser innerHeight mit der Tastatur verkleinert, zählt das Maximum
      const full = Math.max(document.documentElement.clientHeight, window.innerHeight)
      // Beim Zoomen mit zwei Fingern ist der sichtbare Bereich auch kleiner: dann nichts verschieben
      const keyboard = !(viewport.scale > 1.01) && full - viewport.height >= KEYBOARD_MIN
      container.style.top = keyboard ? `${viewport.offsetTop}px` : ''
      container.style.bottom = keyboard ? 'auto' : ''
      container.style.height = keyboard ? `${viewport.height}px` : ''
      panel.style.maxHeight = keyboard ? `${viewport.height - 8}px` : ''
      container.toggleAttribute('data-keyboard', keyboard)
    }
    const cancel = () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(timer)
    }
    // offsetTop kann beim Ereignis noch alt sein (WebKit-Bug 237851): zwei Frames später und kurz danach nachlesen.
    // Das Setzen der Maße ändert den Visual Viewport nicht, löst also keine neuen Ereignisse aus.
    const update = () => {
      cancel()
      apply()
      frame = window.requestAnimationFrame(() => {
        frame = window.requestAnimationFrame(apply)
      })
      timer = window.setTimeout(apply, 300)
    }

    update()
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    return () => {
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
      cancel()
    }
  }, [open, containerRef, panelRef])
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
      // preventScroll: der Fokus-Rücksprung darf die wiederhergestellte Position nicht verschieben
      previous?.focus?.({ preventScroll: true })
    }
  }, [open, containerRef, initialFocusRef])
}
