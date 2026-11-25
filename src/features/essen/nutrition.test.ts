import { describe, expect, it } from 'vitest'
import type { Food, FoodEntryWithFood } from '../../types'
import {
  dayLabel,
  daySummary,
  entryNutrition,
  filterFoods,
  formatDateDe,
  lastAmountFor,
  orderFoodsByRecency,
  progressPercent,
  rawNutrition,
  remaining,
  roundMacro,
  shiftDate,
} from './nutrition'

const food = (id: number, name: string, kcal = 100, protein = 10, carbs = 20, fat = 5): Food => ({ id, name, kcal, protein, carbs, fat })
const entry = (id: number, foodId: number, amountG: number, createdAt = id) => ({ id, date: '2026-11-12', foodId, amountG, createdAt })

describe('Nährwerte eines Eintrags (pro 100 g × Menge / 100)', () => {
  it('rechnet auf die Menge um', () => {
    const n = rawNutrition(food(1, 'Hafer', 372, 13.5, 58.7, 7), 150)
    expect(n.kcal).toBeCloseTo(558, 9)
    expect(n.protein).toBeCloseTo(20.25, 9)
    expect(n.carbs).toBeCloseTo(88.05, 9)
    expect(n.fat).toBeCloseTo(10.5, 9)
  })

  it('100 g entspricht den Werten pro 100 g, 0 g ergibt 0', () => {
    const f = food(1, 'X', 250, 12, 30, 8)
    expect(entryNutrition(f, 100)).toEqual({ kcal: 250, protein: 12, carbs: 30, fat: 8 })
    expect(entryNutrition(f, 0)).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 })
  })

  it('rundet kcal ganzzahlig und Makros auf eine Nachkommastelle', () => {
    // 52 kcal/100 g × 33 g = 17,16 kcal → 17; Eiweiß 0,3 × 33 / 100 = 0,099 → 0,1; Kohlenhydrate 14 × 33 / 100 = 4,62 → 4,6
    expect(entryNutrition(food(1, 'Apfel', 52, 0.3, 14, 0.2), 33)).toEqual({ kcal: 17, protein: 0.1, carbs: 4.6, fat: 0.1 })
    expect(roundMacro(0.05)).toBe(0.1)
    expect(roundMacro(2.25)).toBe(2.3)
  })
})

describe('Tagessumme', () => {
  it('Abweichung wächst mit der Zahl der Einträge: 10 × 2,4 kcal → Zeilen je 2, Summe 24 (bekanntes, gewolltes Verhalten)', () => {
    const snack = food(1, 'Snack', 2.4, 0, 0, 0)
    const items: FoodEntryWithFood[] = Array.from({ length: 10 }, (_, i) => ({ entry: entry(i + 1, 1, 100), food: snack }))
    expect(items.map((i) => entryNutrition(i.food!, i.entry.amountG).kcal)).toEqual(Array(10).fill(2))
    expect(daySummary(items).total.kcal).toBe(24)
  })

  it('summiert ungerundet und rundet erst das Ergebnis', () => {
    // 3 × 33 g Apfel: Einzelwerte je 17,16 kcal → 17 (3 × 17 = 51), Summe 51,48 → 51; bei 4 Einträgen: 68,64 → 69 statt 4 × 17 = 68
    const apfel = food(1, 'Apfel', 52, 0.3, 14, 0.2)
    const items = (n: number): FoodEntryWithFood[] =>
      Array.from({ length: n }, (_, i) => ({ entry: entry(i + 1, 1, 33), food: apfel }))
    expect(daySummary(items(4)).total.kcal).toBe(69)
    expect(daySummary(items(3)).total).toEqual({ kcal: 51, protein: 0.3, carbs: 13.9, fat: 0.2 })
  })

  it('leerer Tag ergibt 0', () => {
    expect(daySummary([])).toEqual({ total: { kcal: 0, protein: 0, carbs: 0, fat: 0 }, unknownCount: 0 })
  })

  it('zählt Einträge ohne Lebensmittel nicht mit, meldet sie aber', () => {
    const f = food(1, 'Reis', 130, 2.7, 28, 0.3)
    const r = daySummary([
      { entry: entry(1, 1, 200), food: f },
      { entry: entry(2, 99, 500), food: undefined },
    ])
    expect(r.unknownCount).toBe(1)
    expect(r.total).toEqual({ kcal: 260, protein: 5.4, carbs: 56, fat: 0.6 })
  })
})

describe('Ziel: Anteil und Rest', () => {
  it('Prozent ist auf 0…100 begrenzt', () => {
    expect(progressPercent(500, 2000)).toBe(25)
    expect(progressPercent(3000, 2000)).toBe(100)
    expect(progressPercent(0, 2000)).toBe(0)
  })

  it('Ziel 0: leer bei 0, voll sobald etwas verbraucht wurde', () => {
    expect(progressPercent(0, 0)).toBe(0)
    expect(progressPercent(10, 0)).toBe(100)
  })

  it('verbleibend und überschritten', () => {
    expect(remaining(1240, 2500)).toEqual({ left: 1260, over: 0 })
    expect(remaining(2620, 2500)).toEqual({ left: 0, over: 120 })
    expect(remaining(2500, 2500)).toEqual({ left: 0, over: 0 })
  })
})

describe('Auswahl: zuletzt benutzte zuerst', () => {
  const foods = [food(1, 'Banane'), food(2, 'Apfel'), food(3, 'Zucker'), food(4, 'Quark')]

  it('benutzte nach letzter Benutzung (neueste zuerst), danach unbenutzte alphabetisch', () => {
    const entries = [entry(10, 3, 10, 100), entry(11, 1, 10, 300), entry(12, 3, 10, 200)]
    // Zucker zuletzt bei 200, Banane bei 300 → Banane, Zucker; unbenutzt: Apfel, Quark
    expect(orderFoodsByRecency(foods, entries).map((f) => f.name)).toEqual(['Banane', 'Zucker', 'Apfel', 'Quark'])
  })

  it('ohne Einträge rein alphabetisch', () => {
    expect(orderFoodsByRecency(foods, []).map((f) => f.name)).toEqual(['Apfel', 'Banane', 'Quark', 'Zucker'])
  })

  it('gleiche Zeit: höhere Eintrags-id gilt als neuer', () => {
    const entries = [entry(1, 1, 10, 500), entry(2, 2, 10, 500)]
    expect(orderFoodsByRecency(foods, entries).map((f) => f.name).slice(0, 2)).toEqual(['Apfel', 'Banane'])
  })

  it('Menge vom letzten Mal', () => {
    const entries = [entry(1, 1, 80, 100), entry(2, 1, 120, 300), entry(3, 1, 60, 200), entry(4, 2, 5, 400)]
    expect(lastAmountFor(1, entries)).toBe(120)
    expect(lastAmountFor(3, entries)).toBeUndefined()
  })

  it('Suche ignoriert Groß-/Kleinschreibung und Leerzeichen am Rand', () => {
    expect(filterFoods(foods, '  aPf ').map((f) => f.name)).toEqual(['Apfel'])
    expect(filterFoods(foods, '')).toHaveLength(4)
    expect(filterFoods(foods, 'xyz')).toEqual([])
  })
})

describe('Datum', () => {
  it('verschiebt über Monats- und Jahreswechsel', () => {
    expect(shiftDate('2026-03-01', -1)).toBe('2026-02-28')
    expect(shiftDate('2024-03-01', -1)).toBe('2024-02-29')
    expect(shiftDate('2026-12-31', 1)).toBe('2027-01-01')
    expect(shiftDate('2026-01-01', -1)).toBe('2025-12-31')
    expect(shiftDate('2026-11-12', 0)).toBe('2026-11-12')
  })

  it('deutsches Format mit Wochentag', () => {
    expect(formatDateDe('2026-11-12')).toBe('Donnerstag, 12. November 2026')
    expect(formatDateDe('2026-01-01')).toBe('Donnerstag, 1. Januar 2026')
  })

  it('Tageslabel: Heute, Gestern, Morgen, sonst Wochentag', () => {
    expect(dayLabel('2026-11-12', '2026-11-12')).toBe('Heute')
    expect(dayLabel('2026-11-11', '2026-11-12')).toBe('Gestern')
    expect(dayLabel('2026-11-13', '2026-11-12')).toBe('Morgen')
    expect(dayLabel('2026-11-09', '2026-11-12')).toBe('Montag')
  })
})

describe('Gleichstand und Sortierung (Randfälle)', () => {
  it('lastAmountFor: bei gleichem Zeitstempel gewinnt die höhere id (unabhängig von der Reihenfolge)', () => {
    const a = entry(5, 1, 50, 1000)
    const b = entry(9, 1, 80, 1000)
    expect(lastAmountFor(1, [a, b])).toBe(80)
    expect(lastAmountFor(1, [b, a])).toBe(80)
  })

  it('lastAmountFor: neuerer Zeitstempel schlägt höhere id', () => {
    expect(lastAmountFor(1, [entry(9, 1, 80, 1000), entry(2, 1, 30, 2000)])).toBe(30)
  })

  it('orderFoodsByRecency: nie benutzte Lebensmittel mit Umlauten stehen nach deutscher Sortierung (Ö bei O, nicht am Ende)', () => {
    const foods = [food(1, 'Zucker'), food(2, 'Öl'), food(3, 'Banane'), food(4, 'Nuss'), food(5, 'Äpfel')]
    expect(orderFoodsByRecency(foods, []).map((f) => f.name)).toEqual(['Äpfel', 'Banane', 'Nuss', 'Öl', 'Zucker'])
  })

  it('filterFoods: Umlaute und Großschreibung (Ä findet ä)', () => {
    const foods = [food(1, 'Äpfel'), food(2, 'Banane')]
    expect(filterFoods(foods, 'äPF').map((f) => f.name)).toEqual(['Äpfel'])
  })
})
