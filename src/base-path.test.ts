import { describe, expect, it } from 'vitest'
import { normalizeBasePath } from './base-path'

describe('normalizeBasePath', () => {
  it.each([
    [undefined, '/'],
    ['', '/'],
    ['   ', '/'],
    ['/', '/'],
    ['repo', '/repo/'],
    ['/repo', '/repo/'],
    ['repo/', '/repo/'],
    ['/repo/', '/repo/'],
    ['//repo//', '/repo/'],
    ['a/b', '/a/b/'],
  ])('%j → %s', (eingabe, erwartet) => {
    expect(normalizeBasePath(eingabe)).toBe(erwartet)
  })
})