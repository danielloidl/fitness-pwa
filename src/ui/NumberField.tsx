import { TextField } from './TextField'
import type { TextFieldProps } from './TextField'

/**
 * Zahlenfeld mit Dezimaltastatur (inputmode="decimal"). Wert bleibt ein String;
 * mit parseDecimal() in eine Zahl umwandeln (akzeptiert Komma und Punkt).
 * Nutzung: <NumberField label="Gewicht" unit="kg" value={s} onChange={setS} />
 *          const kg = parseDecimal(s)   // 82.5 oder null
 */
export function NumberField(props: Omit<TextFieldProps, 'type' | 'inputMode'>) {
  return <TextField {...props} type="text" inputMode="decimal" autoComplete="off" />
}

/** „82,5“ / „82.5“ → 82.5; leer oder ungültig → null. */
export function parseDecimal(input: string): number | null {
  const s = input.trim().replace(',', '.')
  if (s === '' || !/^-?\d*\.?\d+$|^-?\d+\.$/.test(s)) return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}
