/**
 * Mehrzahl der Portionsnamen aus der Tabelle (data.ts). Jeder Name der Tabelle steht hier, auch wenn er gleich bleibt
 * (ein Test hält das fest). Eigene Namen stehen nicht darin.
 */
export const PLURALS: Readonly<Record<string, string>> = {
  Stück: 'Stück',
  'Stück (S)': 'Stück (S)',
  'Stück (L)': 'Stück (L)',
  Scheibe: 'Scheiben',
  'dünne Scheibe': 'dünne Scheiben',
  EL: 'EL',
  TL: 'TL',
  Becher: 'Becher',
  Glas: 'Gläser',
  Dose: 'Dosen',
  Flasche: 'Flaschen',
  Portion: 'Portionen',
  'Portion roh': 'Portionen roh',
  'Portion gekocht': 'Portionen gekocht',
  'Portion gegart': 'Portionen gegart',
  'Portion paniert': 'Portionen paniert',
  Packung: 'Packungen',
  Kugel: 'Kugeln',
  Zehe: 'Zehen',
  Spalte: 'Spalten',
  Hälfte: 'Hälften',
  Rippe: 'Rippen',
  Tafel: 'Tafeln',
  Riegel: 'Riegel',
  Tasse: 'Tassen',
  Krügerl: 'Krügerl',
  Seidel: 'Seidel',
  Achterl: 'Achterl',
  Stamperl: 'Stamperl',
  Messlöffel: 'Messlöffel',
  Handvoll: 'Handvoll',
  Stange: 'Stangen',
  Ecke: 'Ecken',
  Paar: 'Paar',
  Cocktailtomate: 'Cocktailtomaten',
}

const BY_KEY = new Map(Object.entries(PLURALS).map(([one, many]) => [one.toLowerCase(), many]))

/**
 * Name zur Anzahl: genau 1 → Einzahl, sonst Mehrzahl („1,5 Scheiben“), Groß/klein egal. `undefined`, wenn der Name
 * nicht in der Tabelle steht (eigene Portion): Dann lässt sich keine Mehrzahl bilden.
 */
export function pluralLabel(label: string, count: number): string | undefined {
  const many = BY_KEY.get(label.toLowerCase())
  if (many === undefined) return undefined
  return count === 1 ? label : many
}
