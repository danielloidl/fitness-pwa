import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8')
const css = read('src/index.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\r/g, '')

/** Die Palette aus dem Kontrast-Skript der Spezifikation (dort wird WCAG geprüft). */
function palette(mode: 'hell' | 'dunkel'): [string, string][] {
  const block = new RegExp(`${mode}: \\{([^}]*)\\}`).exec(read('docs/design/kontrast.mjs'))![1]!
  return [...block.matchAll(/(\w+): '(#[0-9A-Fa-f]{6})'/g)].map((m) => [m[1]!, m[2]!])
}
const token = (key: string) => key.replace(/([a-z])([A-Z0-9])/g, '$1-$2').toLowerCase()
const value = (name: string) => new RegExp(`\\n\\s*${name}:\\s*([^;]+);`).exec(css)?.[1]

const darkBlocks = () => [...css.matchAll(/:root\[data-theme="(dunkel|system)"\]\s*\{([^}]*)\}/g)]
const lines = (body: string) => body.split(';').map((l) => l.trim()).filter(Boolean)

describe('Design-Tokens (index.css) gegen die Spezifikation', () => {
  it.each([
    ['hell', '--c-'],
    ['dunkel', '--d-'],
  ] as const)('%s: jede Farbe der Kontrast-Palette steht mit exakt diesem Wert in index.css', (mode, prefix) => {
    const entries = palette(mode)
    expect(entries).toHaveLength(23)
    for (const [key, hex] of entries) {
      expect(value(prefix + token(key))?.toUpperCase(), `${mode} ${key}`).toBe(hex.toUpperCase())
    }
  })

  it('Dunkel: beide Blöcke (Attribut und System-Media-Query) sind identisch und verweisen auf jeden --d-Wert', () => {
    const blocks = darkBlocks()
    expect(blocks.map((b) => b[1])).toEqual(['dunkel', 'system'])
    expect(lines(blocks[0]![2]!)).toEqual(lines(blocks[1]![2]!))
    expect(lines(blocks[0]![2]!)).toContain('color-scheme: dark')
    const referenced = lines(blocks[0]![2]!).flatMap((l) => /var\((--d-[\w-]+)\)/.exec(l)?.[1] ?? [])
    const defined = [...css.matchAll(/\n\s*(--d-[\w-]+):/g)].map((m) => m[1]!)
    expect(referenced.sort()).toEqual(defined.sort())
    // keine Farbwerte doppelt gepflegt
    expect(blocks[0]![2]).not.toMatch(/#[0-9a-fA-F]{3,8}|rgb\(/)
  })

  it('System-Dunkel greift nur innerhalb der Media-Query; die alte automatische Dunkel-Regel ist weg', () => {
    expect(css).toMatch(/@media \(prefers-color-scheme: dark\) \{\s*:root\[data-theme="system"\]/)
    expect(css.match(/prefers-color-scheme/g)).toHaveLength(1)
    expect(css).toMatch(/\n:root \{\s*color-scheme: light;/)
  })

  it('success und on-success zeigen auf accent-fill und on-accent', () => {
    expect(value('--c-success')).toBe('var(--c-accent-fill)')
    expect(value('--c-on-success')).toBe('var(--c-on-accent)')
  })

  it('theme-color in index.html entspricht dem Seitenhintergrund beider Themes', () => {
    const doc = new DOMParser().parseFromString(read('index.html'), 'text/html')
    const meta = doc.querySelector('meta[name="theme-color"]')!
    expect(meta.getAttribute('content')).toBe(value('--c-bg'))
    expect(meta.getAttribute('data-hell')).toBe(value('--c-bg'))
    expect(meta.getAttribute('data-dunkel')).toBe(value('--d-bg'))
  })
})
