import { useCallback, useRef, useState } from 'react'

/**
 * Doppeltipp-Schutz: `run(fn)` führt `fn` nur aus, wenn gerade keine andere Aktion läuft (Ref-Sperre, wirkt auch bei
 * zwei Taps im selben Tick). `busy` ist für `disabled` an Buttons gedacht.
 */
export function useBusy() {
  const lock = useRef(false)
  const [busy, setBusy] = useState(false)
  const run = useCallback(async (fn: () => Promise<void>) => {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    try {
      await fn()
    } finally {
      lock.current = false
      setBusy(false)
    }
  }, [])
  return { busy, run }
}
