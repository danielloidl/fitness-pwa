import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// Prüft die eingecheckte, mit scripts/build-bls.mjs erzeugte Datei. Die Original-XLSX wird nicht gebraucht.
const dir = dirname(fileURLToPath(import.meta.url))
const read = <T>(file: string) => JSON.parse(readFileSync(join(dir, file), 'utf8')) as T

interface Item {
  i: string
  n: string
  k: number
  p: number
  c: number
  f: number
}
const items = read<Item[]>('bls-lebensmittel.json')

describe('BLS-Lebensmittelliste (eingecheckte JSON)', () => {
  it('enthält mehr als 7000 Einträge', () => {
    expect(items.length).toBeGreaterThan(7000)
  })

  it('hat nur die Felder i, n, k, p, c, f mit passenden Typen', () => {
    for (const e of items) {
      expect(Object.keys(e).sort(), e.i).toEqual(['c', 'f', 'i', 'k', 'n', 'p'])
      expect(typeof e.i).toBe('string')
      expect(typeof e.n).toBe('string')
    }
  })

  it('hat nicht leere Codes und Namen', () => {
    expect(items.filter((e) => e.i.trim() === '' || e.n.trim() === '')).toEqual([])
  })

  it('hat endliche Zahlen >= 0 für Energie und alle Makros', () => {
    const bad = items.filter((e) => [e.k, e.p, e.c, e.f].some((v) => typeof v !== 'number' || !Number.isFinite(v) || v < 0))
    expect(bad).toEqual([])
  })

  it('hat plausible Werte je 100 g: kcal <= 1000, Makros <= 100 g', () => {
    const bad = items.filter((e) => e.k > 1000 || e.p > 100 || e.c > 100 || e.f > 100)
    expect(bad).toEqual([])
  })

  it('hat keinen BLS-Code doppelt', () => {
    expect(new Set(items.map((e) => e.i)).size).toBe(items.length)
  })

  it('ist vollständig: Einträge + Auslassungen = 7140 Quellzeilen, keine Auslassung steht in der Liste', () => {
    const skipped = read<{ row: number; i: string | null; grund: string }[]>('bls-ausgelassen.json')
    expect(items.length + skipped.length).toBe(7140)
    const codes = new Set(items.map((e) => e.i))
    expect(skipped.filter((s) => s.i !== null && codes.has(s.i))).toEqual([])
  })

  it('stimmt in der Stichprobe mit den von Hand aus der Quelle gelesenen Werten überein', () => {
    const sample = read<{ entries: [number, string, string, number, number, number, number][] }>('stichprobe.json')
    expect(sample.entries.length).toBeGreaterThanOrEqual(20)
    for (const [row, code, n, k, p, c, f] of sample.entries) {
      expect(items.find((e) => e.i === code), `${code} (Zeile ${row})`).toEqual({ i: code, n, k, p, c, f })
    }
  })

  it('übernimmt echte Nullwerte der Quelle (Trinkwasser 0 kcal) und lässt fehlende Werte nicht als 0 durch', () => {
    expect(items.find((e) => e.i === 'N110000')).toMatchObject({ n: 'Trinkwasser', k: 0, p: 0, c: 0, f: 0 })
    expect(items.find((e) => e.i === 'F110400')).toBeUndefined() // Apfel getrocknet: Fett "<LOD" in der Quelle
  })
})
