/**
 * Merkmale im Namen, die auf ein zusammengesetztes Gericht statt auf ein Grundprodukt hinweisen (nur Sortierung der
 * Katalogtreffer, K25). Geprüft werden ganze Wörter des Namens MIT Umlauten („Küchenkräuter“ ist kein „Kuchen“).
 */
import { normalize } from './normalize'

/** Nur als eigenes Wort. */
const WORT = ['mit', 'aus', 'im']

/**
 * Am Wortende, auch mit Endung n/e/en: im Deutschen nennt der letzte Wortteil die Art („Apfelkuchen“, „Tomatensauce“;
 * „Salatgurke“ ist dagegen eine Gurke). Wurst steht bewusst nicht hier: Würste sind eigene Produkte („Leberwurst“).
 */
const ENDE = [
  'auflauf',
  'kuchen',
  'torte',
  'strudel',
  'plunder',
  'waffel',
  'pudding',
  'dessert',
  'suppe',
  'eintopf',
  'salat',
  'sauce',
  'soße',
  'dressing',
  'marinade',
  'ragout',
  'gulasch',
  'gratin',
  'pastete',
  'füllung',
  'fleischteig',
  'knödel',
  'nockerl',
  'klößchen',
  'puffer',
  'kroketten',
  'praline',
  'likör',
  'bowle',
  'dip',
  'souffle',
  'soufflee',
  'plätzchen',
  'hörnchen',
  'risotto',
  'sülze',
]

/** Am Wortende, aber nur als Teil einer Zusammensetzung („Quarkcreme“; „Creme fraiche“ und „Mayonnaise“ sind Produkte). */
const ENDE_ZUSAMMENGESETZT = ['creme', 'speise', 'mayonnaise']

/** Irgendwo im Wort („Speisequarkzubereitung“, „gefüllte“). */
const IM_WORT = ['zubereit', 'gefüllt']

/** Wörter, die trotz passender Endung ein Grundprodukt sind (so in der Liste vorhanden). */
const GRUNDPRODUKTE = new Set([
  'sojasauce',
  'sojasoße',
  'feldsalat',
  'kopfsalat',
  'eisbergsalat',
  'romanasalat',
  'pflücksalat',
  'schnittsalat',
  'zuckerhutsalat',
])

const endsWith = (word: string, marker: string) => ['', 'n', 'e', 'en'].some((e) => word.endsWith(marker + e))

/**
 * Alltagswörter, bei denen die übliche Sorte gemeint ist, die in der Liste anders heißt („Ei“ → „Hühnerei roh“, sonst
 * stünden „Eierteigwaren“ oben). Nur ganze Suchwörter.
 */
export const STANDARDSORTE: Readonly<Record<string, string>> = { ei: 'huhnerei', eier: 'huhnerei' }

/** Merkmale eines Namens, geschrieben wie nach `normalize()`; „ mit “ mit Leerzeichen = ganzes Wort. */
export function dishMarkers(name: string): string[] {
  // Bindestrich-Zusammensetzungen sind ein Wort („Quark-Mokka-Creme“ ist eine Creme)
  const all = name.normalize('NFC').toLowerCase().replace(/-/g, '').split(/[^\p{L}\p{N}]+/u).filter((w) => w !== '')
  // „Römischer Salat/Romanasalat“: nennt der Name selbst einen Blattsalat, ist auch das einzelne Wort „Salat“ kein Gericht
  const blattsalat = all.some((w) => w.endsWith('salat') && GRUNDPRODUKTE.has(w))
  const words = all.filter((w) => !GRUNDPRODUKTE.has(w) && !(blattsalat && w === 'salat'))
  const found = [
    ...WORT.filter((m) => words.includes(m)).map((m) => ` ${m} `),
    ...ENDE.filter((m) => words.some((w) => endsWith(w, m))),
    ...ENDE_ZUSAMMENGESETZT.filter((m) => words.some((w) => !w.startsWith(m) && endsWith(w, m))),
    ...IM_WORT.filter((m) => words.some((w) => w.includes(m))),
  ]
  return found.map((m) => (m.startsWith(' ') ? m : normalize(m)))
}

/**
 * Wer selbst nach dem Gericht sucht („apfelstrudel“, „kartoffelsalat“), soll keinen Abzug dafür bekommen:
 * Merkmale, die in einem der Suchbegriffe vorkommen, zählen nicht.
 */
export function isDish(markers: readonly string[], queryTerms: readonly string[]): boolean {
  return markers.some((m) => !queryTerms.some((t) => ` ${t} `.includes(m)))
}
