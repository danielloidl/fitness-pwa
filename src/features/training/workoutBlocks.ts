import type { WorkoutSet, WorkoutTemplate } from '../../types'

export interface ExerciseBlock {
  exerciseId: number
  /** Ziel-Satzanzahl aus der Vorlage (fehlt bei frei hinzugefügten Übungen). */
  targetSets?: number
  sets: WorkoutSet[]
}

/**
 * Leitet die Übungsblöcke eines Trainings her: erst die Übungen der Vorlage (gleiche Übung mehrfach → Ziele
 * addiert), auch ohne geloggte Sätze. Übungen mit Sätzen stehen oben, die zuletzt bearbeitete zuerst; Übungen ohne
 * Sätze folgen in Vorlagenreihenfolge. `sets` ist nach `order` sortiert (getSetsByWorkout). Nichts davon wird extra gespeichert.
 */
export function deriveBlocks(sets: WorkoutSet[], template?: WorkoutTemplate): ExerciseBlock[] {
  const blocks = new Map<number, ExerciseBlock>()
  for (const item of template?.items ?? []) {
    const existing = blocks.get(item.exerciseId)
    if (existing) existing.targetSets = (existing.targetSets ?? 0) + item.sets
    else blocks.set(item.exerciseId, { exerciseId: item.exerciseId, targetSets: item.sets, sets: [] })
  }
  for (const set of sets) {
    const block = blocks.get(set.exerciseId) ?? { exerciseId: set.exerciseId, sets: [] }
    block.sets.push(set)
    blocks.set(set.exerciseId, block)
  }
  // Zuletzt bearbeitete Übung (höchster Satz) oben; Übungen ohne Sätze (nur Vorlage) folgen in Vorlagenreihenfolge
  const lastOrder = (b: ExerciseBlock) => b.sets.reduce((max, s) => Math.max(max, s.order), -1)
  const all = [...blocks.values()]
  return [...all.filter((b) => b.sets.length > 0).sort((a, b) => lastOrder(b) - lastOrder(a)), ...all.filter((b) => b.sets.length === 0)]
}

/**
 * Vorbelegung für den nächsten Satz: vorheriger Satz derselben Übung im laufenden Training,
 * sonst der erste Satz der letzten Einheit; sonst nichts.
 */
export function suggestSet(
  currentSets: WorkoutSet[],
  lastSets: WorkoutSet[],
): { weightKg: number; reps: number } | undefined {
  const source = currentSets[currentSets.length - 1] ?? lastSets[0]
  return source ? { weightKg: source.weightKg, reps: source.reps } : undefined
}

/** Reihenfolge-Wert für einen neuen Satz im Training. */
export function nextOrder(allSets: WorkoutSet[]): number {
  return allSets.reduce((max, s) => Math.max(max, s.order + 1), 0)
}
