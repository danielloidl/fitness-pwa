import { describe, expect, it } from 'vitest'

/**
 * Statische Prüfungen über die Quelltexte (ohne Tests):
 *  - K4 (offline): kein Netzwerkzugriff in src/features/essen/** und src/data/**
 *  - K20 (Größe): die BLS-JSON wird nur in catalog/source.ts per dynamischem import() erreicht, sonst nirgends (kein Haupt-Chunk-Zuwachs)
 */
const all = import.meta.glob(['/src/**/*.{ts,tsx,js,jsx,mjs,css,html}', '!/src/**/*.test.*'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>

const stripComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

describe('K4: kein Netzwerkzugriff', () => {
  const scoped = Object.entries(all).filter(([file]) => file.startsWith('/src/features/essen/') || file.startsWith('/src/data/'))

  it('der Scan sieht die erwarteten Dateien (kein leerer Glob)', () => {
    const names = scoped.map(([f]) => f)
    expect(names).toContain('/src/features/essen/catalog/loader.ts')
    expect(names).toContain('/src/features/essen/EntrySheets.tsx')
    expect(scoped.length).toBeGreaterThanOrEqual(15)
  })

  it('kein fetch/XMLHttpRequest/WebSocket/EventSource/sendBeacon/importScripts in essen/** und data/**', () => {
    for (const [file, text] of scoped) {
      expect(stripComments(text), file).not.toMatch(/\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts/)
    }
  })

  it('der Scan würde anschlagen (Gegenprobe)', () => {
    expect(stripComments('await fetch("/x")')).toMatch(/\bfetch\s*\(/)
  })
})

describe('K20: BLS-JSON nur über catalog/source.ts', () => {
  const REF = /bls-lebensmittel/

  it('außer source.ts verweist kein Quelltext auf die JSON (weder import, export … from, require noch URL; auch mehrzeilig)', () => {
    const offenders = Object.entries(all)
      .filter(([file]) => file !== '/src/features/essen/catalog/source.ts')
      .filter(([, text]) => REF.test(text))
      .map(([file]) => file)
    expect(offenders).toEqual([])
  })

  it('source.ts importiert sie dynamisch (eigener Chunk) und nicht statisch', () => {
    const source = all['/src/features/essen/catalog/source.ts']
    expect(source).toBeDefined()
    const code = stripComments(source!)
    expect(code).toMatch(/import\(\s*'\.\.\/\.\.\/\.\.\/data\/bls\/bls-lebensmittel\.json'\s*\)/)
    expect(code).not.toMatch(/^\s*(import|export)\b[^(]*from\s*['"][^'"]*bls-lebensmittel/m)
  })

  it('der Scan würde anschlagen (Gegenprobe: mehrzeiliger statischer Import / export … from)', () => {
    expect(REF.test("import data from\n  '../data/bls/bls-lebensmittel.json'")).toBe(true)
    expect(REF.test("export {\n default } from '../../data/bls/bls-lebensmittel.json'")).toBe(true)
  })
})
