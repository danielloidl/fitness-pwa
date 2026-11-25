import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Lädt Daten asynchron (aus der Datenschicht) und bietet `reload()`.
 * Lädt neu, wenn sich `key` ändert (z. B. eine id) oder `reload()` aufgerufen wird.
 * `data` ist `undefined`, bis das erste Laden fertig ist. Scheitert das Laden, ist `error` true
 * (bis zum nächsten erfolgreichen Laden); die Ansichten zeigen dann `LoadError`.
 */
export function useLoad<T>(loader: () => Promise<T>, key: unknown = 0) {
  const [data, setData] = useState<T | undefined>(undefined)
  const [error, setError] = useState(false)
  const [tick, setTick] = useState(0)
  const loaderRef = useRef(loader)
  useEffect(() => {
    loaderRef.current = loader
  })

  useEffect(() => {
    let cancelled = false
    loaderRef.current().then(
      (result) => {
        if (cancelled) return
        setData(result)
        setError(false)
      },
      (e) => {
        if (cancelled) return
        console.error('Laden fehlgeschlagen:', e)
        setError(true)
      },
    )
    return () => {
      cancelled = true
    }
  }, [key, tick])

  const reload = useCallback(() => setTick((t) => t + 1), [])
  return { data, error, reload }
}
