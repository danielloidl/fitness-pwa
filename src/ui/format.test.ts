import { describe, expect, it } from 'vitest'
import { formatUnit, formatValue } from './format'

const NBSP = String.fromCharCode(0xa0)

describe('format mit maxDecimals (Trainingsgewichte)', () => {
  it('zeigt bis zu zwei Nachkommastellen ohne überflüssige Nullen', () => {
    const kg = (n: number) => formatUnit(n, 'kg', { maxDecimals: 2 })
    expect(kg(61.25)).toBe(`61,25${NBSP}kg`)
    expect(kg(62.5)).toBe(`62,5${NBSP}kg`)
    expect(kg(60)).toBe(`60${NBSP}kg`)
    expect(kg(1000)).toBe(`1.000${NBSP}kg`)
    expect(formatValue(61.125, { maxDecimals: 2 })).toBe('61,13')
  })

  it('lässt den Standard bei einer Nachkommastelle', () => {
    expect(formatValue(61.25)).toBe('61,3')
    expect(formatUnit(61.25, 'kg')).toBe(`61,3${NBSP}kg`)
  })

  it('nimmt als zweiten Wert nur Optionen an, keine Zahl (Prüfung durch typecheck)', () => {
    // @ts-expect-error eine Zahl ist keine Option
    expect(formatValue(1, 2)).toBe('1')
  })
})
