/** Deutsches Zahlenformat: 1840 → „1.840“, 81.5 → „81,5“ (höchstens 1 Nachkommastelle). */
export function formatValue(n: number): string {
  return n.toLocaleString('de-DE', { maximumFractionDigits: 1 })
}

/** Zahl + Einheit mit geschütztem Leerzeichen (kein Umbruch zwischen Wert und Einheit): „82,5 kg“. */
const NBSP = String.fromCharCode(0xa0) // geschütztes Leerzeichen

export function formatUnit(n: number, unit: string): string {
  return `${formatValue(n)}${NBSP}${unit}`
}
