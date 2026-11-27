/**
 * Name → Portionen. Positivliste statt Wortteil-Suche: Der erste Namensteil (bis zum Komma) muss genau mit einem
 * bekannten Begriff beginnen, und dahinter dürfen nur Zustands-, Sorten- und Fettangaben stehen. Deshalb bekommen
 * „Eierlikör“ (als Ei), „Apfelstrudel“ oder „Bananenchips“ nie die Portion des Grundprodukts. Regeln: docs/portionen.md.
 */
import { dishMarkers } from '../catalog/gerichte'
import { normalize } from '../catalog/normalize'
import { SYNONYME } from '../catalog/synonyme'
import { PORTION_TERMS } from './data'
import type { Portion, PortionSource, PortionTerm } from './data'

const words = (text: string) => normalize(text).split(' ').filter((w) => w !== '')

/** Wörter, die hinter dem Begriff stehen dürfen (Zustand, Zubereitung ohne Zutaten, Fettgehalt, Sorte). */
const QUALIFIERS = new Set(
  words(
    'roh geschält ungeschält gekocht gedünstet gedämpft druckgedämpft gebraten gebacken gegrillt geschmort pochiert ' +
      'mariniert tiefgefroren abgetropft frisch ohne Fett Haut Schale Pfanne Ofen natur mild fein grob einfach mind max ' +
      'bis i Tr fettarm fettreduziert entrahmt höchstens pasteurisiert ultrahocherhitzt homogenisiert laktosefrei ' +
      'koffeinfrei koffeinhaltig alkoholfrei ungesüßt gesüßt ungesalzen gesalzen weiß braun gelb rot grün ' +
      'poliert unpoliert parboiled eifrei glutenfrei vegan bio Klasse Größe S M L XL Stück Magerstufe Halbfettstufe ' +
      'Fettstufe Viertelfettstufe Rahmstufe Basismischung pflanzlich klassisch',
  ),
)
/** Wörter, die vor dem Begriff stehen dürfen („Bio Eier“). */
const LEADING = new Set(words('bio frisch frische frischer frisches kleine kleiner kleines große großer großes'))
/** Verarbeitungsformen, bei denen das Gewicht des Grundprodukts nicht mehr stimmt. */
const PROCESSED = words('getrocknet getrocknete Pulver Instantpulver Trockenprodukt Konzentrat')
const CANNED = normalize('Konserve')
/** Diese Wörter leiten eine Zutat ein: aus dem Grundprodukt wird ein Gericht. */
const WITH = words('mit aus in im von')
const COOKED = words('gekocht gedämpft gedünstet gebraten gebacken')
const RAW = normalize('roh')
const FROZEN = normalize('tiefgefroren')
const HEATED = words('gegrillt geschmort pochiert')
const BREADED = normalize('paniert')
/** „Kichererbse reif“ ist ohne „Konserve“ die trockene Hülsenfrucht; deren Gewicht passt nicht zur Dose oder Beilage. */
const RIPE = normalize('reif')
/** Gepökelter Aufschnitt („Putenbrust, Kochpökelware“) ist kein Stück Fleisch. */
const CURED = normalize('Kochpökelware')

const isDone = (w: string) => COOKED.includes(w) || HEATED.includes(w)
/** Der Name nennt einen Zustand und meint keine Konserve. */
const stateWithoutCan = (all: string[]) => !all.includes(CANNED) && all.some((w) => w === RAW || w === FROZEN || isDone(w))

interface Form {
  words: string[]
  term: PortionTerm
}

/** Begriffe samt österreichischer bzw. deutscher Entsprechungen aus der Suche; längste Form zuerst. */
function buildForms(): Form[] {
  const byForm = new Map<string, PortionTerm>()
  for (const term of PORTION_TERMS) for (const f of term.forms) byForm.set(normalize(f), term)
  for (const { at, de } of SYNONYME) {
    // „Hendl“ meint auch das ganze Grillhendl; dafür ist die Filetportion falsch
    if (at.includes('Hendl')) continue
    const group = [...at, ...de].map(normalize)
    const term = group.map((g) => byForm.get(g)).find((x) => x !== undefined)
    if (term) for (const g of group) if (!byForm.has(g)) byForm.set(g, term)
  }
  return [...byForm]
    .map(([form, term]) => ({ words: form.split(' '), term }))
    .sort((a, b) => b.words.length - a.words.length)
}

const FORMS = buildForms()

const isNumber = (w: string) => /^\d+$/.test(w)

/** Passt die Form an den Anfang dieses Namensteils, und folgen nur erlaubte Wörter? */
function fits(part: string[], form: Form, canned: boolean): boolean {
  let start = 0
  while (start < part.length && part[start] !== form.words[0] && LEADING.has(part[start]!)) start++
  if (!form.words.every((w, i) => part[start + i] === w)) return false
  const rest = part.slice(start + form.words.length)
  // Bei `mitErlaubt` darf nach „mit“ alles folgen
  const withAt = form.term.mitErlaubt ? rest.indexOf('mit') : -1
  const preserved = form.term.konserve === true && canned
  const allowed = (w: string) =>
    isNumber(w) || QUALIFIERS.has(w) || (preserved && (w === CANNED || w === RIPE)) || (form.term.paniert !== undefined && w === BREADED)
  return (withAt < 0 ? rest : rest.slice(0, withAt)).every(allowed)
}

/** Der Begriff, den der Name meint, oder `null`. */
function findTerm(name: string): PortionTerm | null {
  // Klammerzusätze („(Pfanne)“, „(mit Salz gekocht)“) und Anreicherung („angereichert mit Vitamin C“) ändern nichts
  const plain = name.replace(/\([^)]*\)/g, ' ').replace(/angereichert mit .*$/i, ' ')
  // „3,5 %“ ist kein Trennkomma; „aus entrahmter Milch“ beschreibt den Fettgehalt, keine Zutat
  const head = plain.split(/,(?!\d)|;/)[0]!.replace(/aus entrahmter Milch/i, ' ')
  const all = words(name)
  // „Karotte/Möhre“: jede Schreibweise zählt, die längste Form gewinnt. In „Karotten-/Möhrenpüree“ ist der erste Teil
  // nur der Anfang eines zusammengesetzten Worts und zählt nicht.
  const alternatives = head
    .split('/')
    .filter((a) => !a.trimEnd().endsWith('-'))
    .map(words)
  for (const form of FORMS) {
    if (!alternatives.some((part) => fits(part, form, all.includes(CANNED)))) continue
    const { term } = form
    const extra = all.filter((w) => !form.words.includes(w))
    if (extra.some((w) => PROCESSED.includes(w))) return null
    if (!term.konserve && extra.includes(CANNED)) return null
    if (term.cooked && extra.includes(CURED)) return null
    if (term.nurDosenware && stateWithoutCan(extra)) return null
    if (!term.mitErlaubt) {
      // „gebraten ohne Fett“ ist erlaubt; „Gurkensaft aus …“ oder „Apfel in Fruchtsaft“ nicht
      const headWords = words(head).filter((w) => !form.words.includes(w))
      // Merkmale, die im Begriff selbst stecken, zählen nicht: „mit“ nur als ganzes Wort des Begriffs
      // („Müslimischung mit …“, aber nicht das „im“ in „Himbeeren“), Wortendungen als Teil davon („Reiswaffel“)
      const own = (m: string) => (m.startsWith(' ') ? form.words.includes(m.trim()) : form.words.some((w) => w.includes(m)))
      const markers = dishMarkers(plain).filter((m) => !own(m))
      if (headWords.some((w) => WITH.includes(w)) || markers.length > 0) return null
    }
    return term
  }
  return null
}

const strip = ({ label, grams }: PortionSource): Portion => ({ label, grams })

/** Bekannte Portionen zu einem Lebensmittelnamen, die typische zuerst; `[]`, wenn keine bekannt ist. Gramm ist nie dabei. */
export function portionsFor(name: string): Portion[] {
  const term = findTerm(name)
  if (!term) return []
  const all = words(name)
  return choose(term, all)
    .filter((p) => !(p.nurAlsDose && stateWithoutCan(all)))
    .map(strip)
}

/** Paniert, gegart, roh (auch nur „tiefgefroren“) oder ohne Angabe beides. */
function choose(term: PortionTerm, all: string[]): readonly PortionSource[] {
  if (term.paniert && all.includes(BREADED)) return term.paniert
  if (!term.cooked) return term.portions
  if (all.some(isDone)) return term.cooked
  if (all.includes(RAW) || all.includes(FROZEN)) return term.portions
  return [...term.cooked, ...term.portions]
}
