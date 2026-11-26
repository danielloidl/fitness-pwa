import { normalize } from './normalize'

/**
 * Österreichische Begriffe → deutsche Bezeichnungen der BLS-Liste. Wirkt NUR auf die Suchwörter, nie auf Namen oder
 * Werte (siehe docs/datenquelle-bls.md, Abschnitt „Suchsynonyme“). Jedes Ziel ist gegen die echte Liste geprüft
 * (synonyme.test.ts).
 */
export interface Synonym {
  /** Österreichische Formen (auch mehrere Wörter), Schreibweise egal: es zählt `normalize()`. */
  at: readonly string[]
  /** Deutsche Suchbegriffe für das ganze Wort (auch mehrere Wörter = zusammenhängende Wortfolge im Namen). */
  de: readonly string[]
  /** Ebenfalls gemeint, aber nach den Treffern von `de` (z. B. „Rahm“: zuerst Sauerrahm, dann Schlagsahne). */
  danach?: readonly string[]
  /** Weitere, allgemeinere Begriffe: sie zählen, stehen aber hinter den Treffern von `de` (Grundprodukt oben). */
  auch?: readonly string[]
  /** Deutsche Wortstämme für Zusammensetzungen („Topfen|strudel“ → „Quark|strudel“), der wichtigste zuerst; ohne Angabe wie `de` ohne Leerzeichen. */
  stems?: readonly string[]
  /**
   * Nur genau dieses Wort (keine Endungen, keine Zusammensetzungen), und es zählt auch selbst ohne Strafe: für Wörter,
   * die auch im Deutschen etwas bedeuten („Kohl“; „Kohlrabi“ bleibt Kohlrabi).
   */
  nurGanzesWort?: boolean
}

export const SYNONYME: readonly Synonym[] = [
  { at: ['Topfen', 'Speisetopfen'], de: ['Speisequark'], auch: ['Quark'], stems: ['Speisequark', 'Quark'] },
  { at: ['Magertopfen'], de: ['Magerquark', 'Speisequark Magerstufe'], stems: ['Magerquark'] },
  { at: ['Paradeiser', 'Paradeis'], de: ['Tomate', 'Tomaten'], stems: ['Tomaten', 'Tomate'] },
  { at: ['Erdäpfel', 'Erdapfel'], de: ['Kartoffel', 'Kartoffeln'], stems: ['Kartoffel'] },
  { at: ['Schlagobers'], de: ['Schlagsahne'] },
  { at: ['Kaffeeobers'], de: ['Kaffeesahne'] },
  { at: ['Obers'], de: ['Schlagsahne'], auch: ['Sahne'], stems: ['Sahne'] },
  { at: ['Sauerrahm'], de: ['saure Sahne'], stems: ['SaureSahne'] },
  { at: ['Faschiert', 'Faschierte', 'Faschiertes'], de: ['Hackfleisch'] },
  { at: ['Semmel'], de: ['Brötchen', 'Weizenbrötchen'], stems: ['Brötchen'] },
  { at: ['Marille'], de: ['Aprikose', 'Aprikosen'], stems: ['Aprikosen', 'Aprikose'] },
  { at: ['Karfiol'], de: ['Blumenkohl'] },
  { at: ['Kren'], de: ['Meerrettich'] },
  { at: ['Fisole', 'Fisolen'], de: ['grüne Bohnen'], stems: ['GrüneBohnen'] },
  { at: ['Eierschwammerl'], de: ['Pfifferling', 'Pfifferlinge'], stems: ['Pfifferling'] },
  { at: ['Schwammerl'], de: ['Pilze', 'Pilz', 'Mischpilze'], stems: ['Pilz'] },
  { at: ['Zwetschke'], de: ['Zwetschge', 'Pflaume'], stems: ['Zwetschge', 'Pflaume'] },
  { at: ['Ribisel'], de: ['Johannisbeere', 'Johannisbeeren'], stems: ['Johannisbeer', 'Johannisbeeren'] },
  { at: ['Melanzani'], de: ['Aubergine', 'Auberginen'], stems: ['Auberginen', 'Aubergine'] },
  { at: ['Vogerlsalat'], de: ['Feldsalat'] },
  { at: ['Häuptelsalat'], de: ['Kopfsalat'] },
  { at: ['Kukuruz'], de: ['Mais', 'Zuckermais'], stems: ['Mais'] },
  { at: ['Germ'], de: ['Backhefe'], auch: ['Hefe'], stems: ['Hefe'] },
  { at: ['Kohlsprosse', 'Kohlsprossen'], de: ['Rosenkohl'] },
  { at: ['Kletze', 'Kletzen'], de: ['Birne getrocknet'] },
  { at: ['Powidl'], de: ['Pflaumenmus'] },
  { at: ['Rote Rübe', 'Rote Rüben', 'Roten Rüben'], de: ['Rote Bete', 'Rote Rübe'], stems: ['RoteBete'] },
  { at: ['Stelze'], de: ['Schweinshaxe', 'Eisbein'], stems: ['Schweinshaxe', 'Eisbein'] },
  { at: ['Beiried'], de: ['Rind Roastbeef', 'Roastbeef'], stems: ['Roastbeef'] },
  { at: ['Lungenbraten'], de: ['Rind Filet', 'Rind Filetsteak', 'Rinderfilet'], stems: ['Rinderfilet', 'Rind Filet'] },
  { at: ['Rahm'], de: ['Sauerrahm'], danach: ['Schlagsahne'], auch: ['Sahne'], stems: ['Sahne'] },
  { at: ['Hendl'], de: ['Hähnchen Brust', 'Hähnchen ganz', 'Brathähnchen', 'Grillhähnchen'], auch: ['Hähnchen'], stems: ['Hähnchen'] },
  { at: ['Palatschinke', 'Palatschinken'], de: ['Pfannkuchen Eierkuchen'], auch: ['Pfannkuchen', 'Eierkuchen'], stems: ['Pfannkuchen'] },
  { at: ['Schwarzbeere'], de: ['Heidelbeere', 'Heidelbeeren'], stems: ['Heidelbeer', 'Heidelbeeren'] },
  { at: ['Kipferl'], de: ['Hörnchen'], auch: ['Croissant'], stems: ['Hörnchen'] },
  { at: ['Weckerl'], de: ['Brötchen', 'Weizenbrötchen'], stems: ['Brötchen'] },
  { at: ['Brösel'], de: ['Paniermehl', 'Semmelbrösel'], stems: ['Paniermehl'] },
  { at: ['Ringlotte'], de: ['Reineclaude'] },
  { at: ['Kohl'], de: ['Wirsing'], nurGanzesWort: true },
]

/** Endungen, mit denen ein Wort noch als ganzes Wort gilt (Mehrzahl/Beugung: „Marillen“, „Faschiertes“). */
const ENDINGS = new Set(['', 'n', 'en', 's', 'e', 'es', 'er'])
/** So viele Buchstaben muss der Rest eines zusammengesetzten Worts mindestens haben. */
const MIN_REST = 3

/** Aufschlag auf die Güte für Treffer eines nachgereihten Begriffs (`danach`). */
const LATER_PENALTY = 1
/** Aufschlag auf die Güte für Treffer eines allgemeineren Begriffs (`auch`). */
const BROADER_PENALTY = 2

const flat = (s: string) => normalize(s).replace(/ /g, '')

const FORMS = SYNONYME.flatMap((s) =>
  s.at.map((at) => ({
    form: normalize(at),
    terms: [
      ...s.de.map((t) => ({ term: normalize(t), penalty: 0 })),
      ...(s.danach ?? []).map((t) => ({ term: normalize(t), penalty: LATER_PENALTY })),
      ...(s.auch ?? []).map((t) => ({ term: normalize(t), penalty: BROADER_PENALTY })),
    ],
    stems: (s.stems ?? [...s.de, ...(s.danach ?? []), ...(s.auch ?? [])]).map(flat),
    exact: s.nurGanzesWort === true,
  })),
).sort((a, b) => b.form.length - a.form.length) // längste Form zuerst („magertopfen“ vor „topfen“)

export interface Expansion {
  /** `word`: das ganze Wort ist ein österreichischer Begriff (zufällige Wortteil-Treffer werden bestraft); `compound`: ohne Strafe. */
  kind: 'word' | 'compound'
  /** Zusätzliche Suchbegriffe (normalisiert) mit Aufschlag auf die Güte (0 = wie das Wort selbst). */
  terms: { term: string; penalty: number }[]
  /** Nur bei `compound`: deutsche Stämme für den Notbehelf „nur der erste Wortteil passt“. */
  stems: string[]
}

/** Deutsche Entsprechungen eines normalisierten Suchworts (oder einer Wortfolge); `null`, wenn es keines ist. */
export function expandTerm(term: string): Expansion | null {
  for (const f of FORMS) {
    if (!term.startsWith(f.form)) continue
    if (f.exact) {
      if (term !== f.form) continue
      return { kind: 'compound', terms: f.terms, stems: [] } // 'compound': keine Strafe für das Wort selbst
    }
    const rest = term.slice(f.form.length)
    if (ENDINGS.has(rest)) return { kind: 'word', terms: f.terms, stems: [] }
    if (rest.includes(' ') || rest.length < MIN_REST) continue
    // Fugenlaut der österreichischen Form kann im Deutschen fehlen („Paradeiser|sauce“, „Marillen|knödel“)
    const rests = [rest, ...['en', 'n', 's'].filter((x) => rest.startsWith(x) && rest.length - x.length >= MIN_REST).map((x) => rest.slice(x.length))]
    return { kind: 'compound', terms: [...new Set(f.stems.flatMap((stem) => rests.map((r) => stem + r)))].map((t) => ({ term: t, penalty: 0 })), stems: f.stems }
  }
  return null
}

/** Wie viele aufeinanderfolgende Wörter höchstens eine österreichische Wortfolge bilden („rote rübe“). */
export const MAX_FORM_WORDS = Math.max(...FORMS.map((f) => f.form.split(' ').length))
