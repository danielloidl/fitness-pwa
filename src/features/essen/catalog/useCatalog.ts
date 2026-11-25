import { useCallback, useEffect, useState } from 'react'
import { loadCatalog } from './instance'
import type { CatalogItem } from './search'

export interface CatalogState {
  status: 'loading' | 'ready' | 'error'
  items: CatalogItem[]
}

const NONE: CatalogItem[] = []

/**
 * Lädt die eingebaute Liste beim Einhängen der Komponente (z. B. beim Öffnen des Sheets), nie beim App-Start.
 * `reload()` startet nach einem Fehler einen neuen Versuch.
 */
export function useCatalog(): CatalogState & { reload: () => void } {
  const [tick, setTick] = useState(0)
  const [state, setState] = useState<CatalogState>({ status: 'loading', items: NONE })

  useEffect(() => {
    let cancelled = false
    loadCatalog().then(
      (items) => {
        if (!cancelled) setState({ status: 'ready', items })
      },
      () => {
        if (!cancelled) setState({ status: 'error', items: NONE })
      },
    )
    return () => {
      cancelled = true
    }
  }, [tick])

  const reload = useCallback(() => {
    setState({ status: 'loading', items: NONE })
    setTick((t) => t + 1)
  }, [])
  return { ...state, reload }
}
