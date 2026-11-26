export interface FormatOptions {
  /** Höchstzahl Nachkommastellen (Standard 1); überflüssige Nullen entfallen immer. */
  maxDecimals?: number
}

/** Deutsches Zahlenformat: 1840 → „1.840“, 81.5 → „81,5“ (Standard: höchstens 1 Nachkommastelle). */
export function formatValue(n: number, options?: FormatOptions): string {
  return n.toLocaleString('de-DE', { maximumFractionDigits: options?.maxDecimals ?? 1 })
}

/** Zahl + Einheit mit geschütztem Leerzeichen (kein Umbruch zwischen Wert und Einheit): „82,5 kg“. */
const NBSP = String.fromCharCode(0xa0) // geschütztes Leerzeichen

export function formatUnit(n: number, unit: string, options?: FormatOptions): string {
  return `${formatValue(n, options)}${NBSP}${unit}`
}
