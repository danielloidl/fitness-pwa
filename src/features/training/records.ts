import type { SetWithDate } from '../../types'

/**
 * Rekord-Logik (rein, ohne React/DB).
 * Pro Einheit (Training) kann nur der SCHWERSTE Satz ein Rekord sein (bei gleichem Gewicht der erste davon), und nur,
 * wenn sein Gewicht STRENG höher ist als das Maximum ALLER früheren Einheiten derselben Übung. Die erste Einheit einer
 * Übung hat keinen Rekord (z. B. Pyramide 40/60/80). Wiederholungsrekorde zählen bewusst nicht.
 * „Früher“ heißt: früher datiert (Reihenfolge von getSetsForExercise), nicht früher eingetragen.
 */
export function detectRecord(previousWeightsKg: number[], weightKg: number): boolean {
  if (previousWeightsKg.length === 0) return false
  return weightKg > Math.max(...previousWeightsKg)
}

/**
 * Ermittelt, welche Sätze (ids) Rekord sind. `history` muss chronologisch aufsteigend sein (Reihenfolge von
 * getSetsForExercise, Sätze einer Einheit stehen zusammen). Wird ein Rekordsatz gelöscht oder ein älteres Training
 * nachgetragen, ergibt sich das Ergebnis beim nächsten Aufruf automatisch neu.
 */
export function recordSetIds(history: SetWithDate[]): Set<number> {
  const sessions: SetWithDate[][] = []
  for (const h of history) {
    const last = sessions[sessions.length - 1]
    if (last && last[0]!.workoutId === h.workoutId) last.push(h)
    else sessions.push([h])
  }
  const ids = new Set<number>()
  const previous: number[] = []
  for (const session of sessions) {
    let heaviest = session[0]!
    for (const h of session) if (h.set.weightKg > heaviest.set.weightKg) heaviest = h
    if (detectRecord(previous, heaviest.set.weightKg)) ids.add(heaviest.set.id)
    previous.push(heaviest.set.weightKg)
  }
  return ids
}

/**
 * Bestleistung (höchstes Gewicht) mit Datum. Bei Gleichstand im Gewicht gewinnt der Satz mit mehr Wiederholungen,
 * bei vollem Gleichstand der früheste Tag. `undefined` ohne Sätze.
 */
export function bestSet(history: SetWithDate[]): { weightKg: number; reps: number; date: string } | undefined {
  let best: SetWithDate | undefined
  for (const h of history) {
    if (!best || h.set.weightKg > best.set.weightKg || (h.set.weightKg === best.set.weightKg && h.set.reps > best.set.reps)) best = h
  }
  return best ? { weightKg: best.set.weightKg, reps: best.set.reps, date: best.date } : undefined
}
