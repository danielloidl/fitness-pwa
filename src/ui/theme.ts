import { useEffect, useSyncExternalStore } from 'react'

/**
 * Theme-Umschalter (K23): „hell“ (Standard), „dunkel“, „system“.
 * Gespeichert in localStorage (nicht IndexedDB): public/theme-init.js muss den Wert synchron vor dem ersten Paint lesen.
 * Nutzung (Einstellungen):
 *   const { theme, setTheme } = useTheme()
 *   <SegmentedControl label="Darstellung" value={theme} onChange={setTheme} options={THEME_OPTIONS} />
 */
export type Theme = 'hell' | 'dunkel' | 'system'

export const THEME_STORAGE_KEY = 'fta-theme'

export const THEME_OPTIONS: { value: Theme; label: string }[] = [
  { value: 'hell', label: 'Hell' },
  { value: 'dunkel', label: 'Dunkel' },
  { value: 'system', label: 'System' },
]

const DARK_QUERY = '(prefers-color-scheme: dark)'

const isTheme = (v: unknown): v is Theme => v === 'hell' || v === 'dunkel' || v === 'system'

function stored(): Theme | null {
  try {
    const v = window.localStorage.getItem(THEME_STORAGE_KEY)
    return isTheme(v) ? v : null
  } catch {
    return null // Speicher gesperrt (Privatmodus)
  }
}

/** Das gesetzte Attribut ist die laufende Wahrheit (theme-init.js bzw. setTheme), sonst der Speicher, sonst Hell. */
export function readTheme(): Theme {
  const attr = document.documentElement.dataset.theme
  return isTheme(attr) ? attr : (stored() ?? 'hell')
}

/** Ersetzt ein Meta-Tag durch eine frische Kopie: iOS (Standalone-PWA) liest geänderte Werte sonst erst nach einem Neustart. */
function setMeta(name: string, content: string | null | undefined): void {
  if (!content) return
  const old = document.querySelector(`meta[name="${name}"]`)
  if (!old) return
  const fresh = old.cloneNode() as HTMLMetaElement
  fresh.setAttribute('content', content)
  old.replaceWith(fresh)
}

/** Setzt Attribut, color-scheme und theme-color (Farben aus den data-Attributen des Meta-Tags in index.html). */
export function applyTheme(theme: Theme): void {
  const root = document.documentElement
  root.dataset.theme = theme
  const dark =
    theme === 'dunkel' || (theme === 'system' && typeof window.matchMedia === 'function' && window.matchMedia(DARK_QUERY).matches)
  root.style.colorScheme = dark ? 'dark' : 'light'
  setMeta('color-scheme', theme === 'dunkel' ? 'dark' : theme === 'system' ? 'light dark' : 'light')
  const meta = document.querySelector('meta[name="theme-color"]')
  setMeta('theme-color', meta?.getAttribute(dark ? 'data-dunkel' : 'data-hell'))
}

const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export function setTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // gilt dann nur bis zum Neustart
  }
  applyTheme(theme)
  listeners.forEach((fn) => fn())
}

export function useTheme(): { theme: Theme; setTheme: (theme: Theme) => void } {
  const theme = useSyncExternalStore(subscribe, readTheme, () => 'hell' as const)
  useEffect(() => {
    applyTheme(theme)
    if (theme !== 'system' || typeof window.matchMedia !== 'function') return
    // CSS folgt der Media-Query allein; nur theme-color muss nachgezogen werden
    const query = window.matchMedia(DARK_QUERY)
    const onChange = () => applyTheme('system')
    if (typeof query.addEventListener === 'function') {
      query.addEventListener('change', onChange)
      return () => query.removeEventListener('change', onChange)
    }
    // ältere Safari-Versionen kennen nur addListener
    query.addListener?.(onChange)
    return () => query.removeListener?.(onChange)
  }, [theme])
  return { theme, setTheme }
}
