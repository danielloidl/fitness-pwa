import { describe, expect, it } from 'vitest'
import type { FoodEntry } from '../../types'
import { validatePortions } from './forms'
import { PORTION_TERMS, pluralLabel } from './portions'
import { PLURALS } from './portions/plural'
import { amountAfterSwitch, countText, defaultAmount, entryAmountText, portionSummary, preselectedUnit, quantityFor, unitsFor } from './units'

const NBSP = String.fromCharCode(0xa0)
const plain = (s: string | undefined) => s?.replaceAll(NBSP, ' ')

const EI = { name: 'Ei', kcal: 155, protein: 13, carbs: 1.1, fat: 11 }
const entry = (data: Partial<FoodEntry>): FoodEntry => ({ id: 1, date: '2026-11-12', foodId: 7, amountG: 100, createdAt: 1, ...data })
const keys = (list: { key: string }[]) => list.map((u) => u.key)

describe('K27 Einheiten eines Lebensmittels', () => {
  it('Tabelle plus g; g steht immer da, auch ohne Portion', () => {
    expect(keys(unitsFor(EI))).toEqual(['stück', 'stück (s)', 'stück (l)', 'g'])
    expect(keys(unitsFor({ name: 'Ganz unbekannt' }))).toEqual(['g'])
  })

  it('eigene Portionen zuerst; gleicher Name (Groß/klein egal) nur einmal mit dem eigenen Gewicht; „g“ nie doppelt', () => {
    const units = unitsFor({ name: 'Ei', portions: [{ label: 'Becher', grams: 90 }, { label: 'STÜCK', grams: 70 }, { label: 'G', grams: 5 }] })
    expect(units.map((u) => [u.label, u.grams, u.approx])).toEqual([
      ['Becher', 90, false],
      ['STÜCK', 70, false],
      ['Stück (S)', 44, true],
      ['Stück (L)', 60, true],
      ['g', 1, false],
    ])
  })

  it('Portion eines bestehenden Eintrags behält ihr damaliges Gewicht, auch wenn sie inzwischen fehlt', () => {
    const units = unitsFor(EI, { label: 'Stück', grams: 70, count: 1 })
    expect(units[0]).toMatchObject({ key: 'stück', grams: 70, approx: false })
    expect(keys(units)).toHaveLength(4)
    expect(unitsFor({ name: 'Ganz unbekannt' }, { label: 'Keks', grams: 12, count: 2 })[0]).toMatchObject({ label: 'Keks', grams: 12 })
  })

  it('Vorauswahl: Einheit des letzten Eintrags, sonst erste Portion, sonst g', () => {
    const units = unitsFor(EI)
    const older = entry({ id: 1, createdAt: 1, amountG: 120, portion: { label: 'Stück (L)', grams: 60, count: 2 } })
    const newer = entry({ id: 2, createdAt: 2, amountG: 44, portion: { label: 'Stück (S)', grams: 44, count: 1 } })
    expect(preselectedUnit(units, 7, [newer, older]).key).toBe('stück (s)')
    // zuletzt in g → g
    expect(preselectedUnit(units, 7, [newer, entry({ id: 3, createdAt: 3 })]).key).toBe('g')
    // kein Eintrag zu diesem Lebensmittel → erste Portion
    expect(preselectedUnit(units, 8, [newer]).key).toBe('stück')
    expect(preselectedUnit(units, undefined, [newer]).key).toBe('stück')
    // ohne Portion → g
    expect(preselectedUnit(unitsFor({ name: 'Ganz unbekannt' }), 8, []).key).toBe('g')
    // Portion gibt es nicht mehr → erste Portion
    expect(preselectedUnit(units, 7, [entry({ amountG: 12, portion: { label: 'Keks', grams: 12, count: 1 } })]).key).toBe('stück')
    // Portion passt nicht zur Menge → zählt als g
    expect(preselectedUnit(units, 7, [entry({ amountG: 500, portion: { label: 'Stück', grams: 52, count: 1 } })]).key).toBe('g')
  })

  it('vorbelegte Menge: 1 bei Portion, bei g die letzte Grammzahl, sonst leer', () => {
    const [stueck, , , g] = unitsFor(EI)
    const list = [entry({ amountG: 45.5 })]
    expect(defaultAmount(stueck!, 7, list)).toBe('1')
    expect(defaultAmount(g!, 7, list)).toBe('45,5')
    expect(defaultAmount(g!, 8, list)).toBe('')
  })

  it('Anzahl → g: gerundet auf 0,1 g mit Kopie der Portion; bei g ohne portion', () => {
    const el = unitsFor({ name: 'Olivenöl' })[0]!
    expect(el).toMatchObject({ label: 'EL', grams: 13.5 })
    expect(quantityFor(el, '3')).toEqual({ value: { amountG: 40.5, portion: { label: 'EL', grams: 13.5, count: 3 } } })
    expect(quantityFor({ key: 'x', label: 'x', grams: 8.2, approx: false }, '3')).toMatchObject({ value: { amountG: 24.6 } })
    expect(quantityFor(unitsFor({ name: 'x' })[0]!, '12,5')).toEqual({ value: { amountG: 12.5 } })
  })

  it('Anzahl 0, Text, zu große und verschwindend kleine Mengen werden abgelehnt', () => {
    const stueck = unitsFor(EI)[0]!
    for (const text of ['0', '', 'abc', '-1', '0,0001']) expect(quantityFor(stueck, text), text).toHaveProperty('error')
    expect(quantityFor(stueck, '1924')).toEqual({ error: 'Die Menge darf höchstens 100.000 g betragen.' }) // 100.048 g
    expect(quantityFor(stueck, '1923')).toHaveProperty('value')
  })
})

describe('K28 Texte', () => {
  it('Mehrzahl: genau 1 Einzahl, sonst Mehrzahl, auch bei Dezimalmengen', () => {
    expect(countText(1, 'Scheibe')).toBe('1 Scheibe')
    expect(countText(2, 'Scheibe')).toBe('2 Scheiben')
    expect(countText(1.5, 'Scheibe')).toBe('1,5 Scheiben')
    expect(countText(0.5, 'dünne Scheibe')).toBe('0,5 dünne Scheiben')
    expect(countText(2, 'Stück')).toBe('2 Stück')
    expect(countText(2, 'Becher')).toBe('2 Becher')
    expect(countText(3, 'Portion gekocht')).toBe('3 Portionen gekocht')
    // Groß/klein egal
    expect(countText(2, 'scheibe')).toBe('2 Scheiben')
    expect(countText(1, 'scheibe')).toBe('1 scheibe')
    // eigene Namen: „×“ statt falscher Mehrzahl, auch bei Namen, die wie Objekt-Eigenschaften heißen
    expect(countText(3, 'Keks')).toBe('3 × Keks')
    expect(countText(1, 'Keks')).toBe('1 × Keks')
    expect(pluralLabel('constructor', 2)).toBeUndefined()
    // keine Klammern im Namen, sonst stünden zwei hintereinander
    expect(countText(2, 'Stück (S)')).toBe('2 Stück S')
  })

  it('jeder Portionsname der Tabelle hat einen Mehrzahl-Eintrag, und es gibt keinen überzähligen', () => {
    const labels = new Set(PORTION_TERMS.flatMap((t) => [...t.portions, ...(t.cooked ?? []), ...(t.paniert ?? [])].map((p) => p.label)))
    expect(Object.keys(PLURALS).sort()).toEqual([...labels].sort())
  })

  it('Einheitenwechsel: Portion → Portion behält die Anzahl, g → Portion 1, auf g die gleichwertige Menge, bei ungültiger Eingabe der Ersatzwert', () => {
    const [stueck, klein, , g] = unitsFor(EI)
    expect(amountAfterSwitch(stueck!, '3', klein!, 'x')).toBe('3')
    expect(amountAfterSwitch(g!, '200', stueck!, 'x')).toBe('1')
    expect(amountAfterSwitch(stueck!, '1,5', g!, 'x')).toBe('78')
    expect(amountAfterSwitch(stueck!, '', g!, '45,5')).toBe('45,5')
  })

  it('Suchzeile zeigt die zuletzt benutzte Portion, nach g-Eintrag oder ohne Verlauf die erste', () => {
    const last = entry({ amountG: 60, portion: { label: 'Stück (L)', grams: 60, count: 1 } })
    expect(plain(portionSummary(EI, 7, [last]))).toBe('1 Stück L (ca. 60 g) · 93 kcal')
    expect(plain(portionSummary(EI, 7, [entry({ amountG: 60 })]))).toBe('1 Stück (ca. 52 g) · 81 kcal')
    expect(plain(portionSummary(EI, 8, [last]))).toBe('1 Stück (ca. 52 g) · 81 kcal')
  })

  it('Tagesliste: „2 Stück (104 g)“ mit passender Portion, sonst nur g', () => {
    expect(plain(entryAmountText({ amountG: 104, portion: { label: 'Stück', grams: 52, count: 2 } }))).toBe('2 Stück (104 g)')
    expect(plain(entryAmountText({ amountG: 150 }))).toBe('150 g')
    // fremd geänderte Menge: die Portion wird nicht mehr behauptet
    expect(plain(entryAmountText({ amountG: 150, portion: { label: 'Stück', grams: 52, count: 2 } }))).toBe('150 g')
  })

  it('Suchzeile: Tabellenwert mit „ca.“, eigene Portion ohne; ohne Portion nichts', () => {
    expect(plain(portionSummary(EI))).toBe('1 Stück (ca. 52 g) · 81 kcal')
    expect(plain(portionSummary({ ...EI, name: 'Ganz unbekannt', portions: [{ label: 'Keks', grams: 30 }] }))).toBe('1 × Keks (30 g) · 47 kcal')
    expect(plain(portionSummary({ ...EI, name: 'Ganz unbekannt', portions: [{ label: 'Scheibe', grams: 30 }] }))).toBe('1 Scheibe (30 g) · 47 kcal')
    expect(portionSummary({ ...EI, name: 'Ganz unbekannt' })).toBeUndefined()
  })
})

describe('eigene Portionen prüfen', () => {
  const row = (label: string, grams: string) => ({ label, grams })

  it('gültige Zeilen werden getrimmt übernommen, ganz leere übersprungen', () => {
    expect(validatePortions([row(' Keks ', '12,5'), row('', '  '), row('Riegel', '40')])).toEqual({
      value: [{ label: 'Keks', grams: 12.5 }, { label: 'Riegel', grams: 40 }],
    })
  })

  it('Grenzen wie in der Datenschicht, „g“ gesperrt, Namen eindeutig; Fehler stehen an der richtigen Zeile', () => {
    const checked = validatePortions([
      row('', '5'),
      row('x'.repeat(41), '5'),
      row('G', '5'),
      row('Gramm', '5'),
      row('Keks', '0'),
      row('keks', '10001'),
      row('Ok', '10000'),
      row('y'.repeat(40), ''),
    ])
    if (!('errors' in checked)) throw new Error('erwartet Fehler')
    expect(checked.errors.map((e) => [e.label, e.grams])).toEqual([
      ['Bitte einen Namen eingeben.', undefined],
      ['Der Name darf höchstens 40 Zeichen haben.', undefined],
      ['Gramm ist immer wählbar. Bitte einen anderen Namen eingeben.', undefined],
      ['Gramm ist immer wählbar. Bitte einen anderen Namen eingeben.', undefined],
      [undefined, 'Bitte eine Zahl größer 0 eingeben.'],
      ['Diese Portion gibt es schon.', 'Eine Portion darf höchstens 10.000 g wiegen.'],
      [undefined, undefined],
      [undefined, 'Bitte eine Zahl größer 0 eingeben.'],
    ])
  })

  it('höchstens 20 Portionen', () => {
    const rows = Array.from({ length: 21 }, (_, i) => row(`P${i}`, '1'))
    expect(validatePortions(rows)).toMatchObject({ message: 'Höchstens 20 Portionen.' })
    expect(validatePortions(rows.slice(1))).toHaveProperty('value')
  })
})
