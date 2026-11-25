/** Obergrenzen der Plausibilitätsprüfung für einen Satz. */
export const MAX_SET_WEIGHT_KG = 1000
export const MAX_SET_REPS = 1000

export interface SetInputResult {
  weightError?: string
  repsError?: string
  value?: { weightKg: number; reps: number }
}

/**
 * Prüft die Eingaben eines Satzes (rein, ohne React/DB).
 * Gewicht: Zahl von 0 bis 1000 kg (0 = Körpergewicht/ohne Zusatzgewicht). Wiederholungen: ganze Zahl von 1 bis 1000.
 * Bei jedem Fehler fehlt `value` (es wird nichts gespeichert).
 */
export function validateSetInput(weightText: string, repsText: string, parse: (s: string) => number | null): SetInputResult {
  const w = parse(weightText)
  const repsTrim = repsText.trim()
  const r = /^\d+$/.test(repsTrim) ? Number(repsTrim) : null

  let weightError: string | undefined
  if (w === null || w < 0) weightError = 'Bitte ein Gewicht in kg eingeben (z. B. 62,5).'
  else if (w > MAX_SET_WEIGHT_KG) weightError = `Das Gewicht darf höchstens ${MAX_SET_WEIGHT_KG} kg betragen.`

  let repsError: string | undefined
  if (r === null || r < 1) repsError = 'Bitte die Wiederholungen als ganze Zahl eingeben (mindestens 1).'
  else if (r > MAX_SET_REPS) repsError = `Es sind höchstens ${MAX_SET_REPS} Wiederholungen möglich.`

  if (weightError || repsError || w === null || r === null) {
    return { ...(weightError ? { weightError } : {}), ...(repsError ? { repsError } : {}) }
  }
  return { value: { weightKg: w, reps: r } }
}
