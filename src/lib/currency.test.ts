import { describe, expect, it } from 'vitest'
import { convertToUsdCents, currencyPluralName, currencySymbol, formatRate, parseRate, sanitizeRateInput } from './currency'

describe('convertToUsdCents', () => {
  it('converts euros to dollars and rounds to the cent', () => {
    // €12.00 × 1.0987 = $13.1844
    expect(convertToUsdCents(1200, 'EUR', 1.0987)).toBe(1318)
  })

  it('rounds half up exactly, where float math would not', () => {
    // 10 × 1.15 is 11.499999999999998 in floats; the real answer is 11.5 → 12.
    expect(convertToUsdCents(10, 'EUR', 1.15)).toBe(12)
    expect(convertToUsdCents(50, 'EUR', 1.01)).toBe(51) // 50.5 → 51
  })

  it('handles currencies with no or three minor digits', () => {
    // ¥1,500 × 0.0062747 = $9.41205
    expect(convertToUsdCents(1500, 'JPY', 0.0062747)).toBe(941)
    // 1.000 KWD (1000 fils) × 3.25 = $3.25
    expect(convertToUsdCents(1000, 'KWD', 3.25)).toBe(325)
  })

  it('handles tiny rates written in e-notation', () => {
    // 1,000,000,000 VND × 0.0000006 = $600
    expect(String(6e-7)).toBe('6e-7')
    expect(convertToUsdCents(1_000_000_000, 'VND', 6e-7)).toBe(60000)
  })

  it('rejects bad rates and amounts', () => {
    expect(convertToUsdCents(1200, 'EUR', 0)).toBeNull()
    expect(convertToUsdCents(1200, 'EUR', Number.NaN)).toBeNull()
    expect(convertToUsdCents(-5, 'EUR', 1.1)).toBeNull()
    expect(convertToUsdCents(1.5, 'EUR', 1.1)).toBeNull()
  })
})

describe('rate input', () => {
  it('cleans what is typed', () => {
    expect(sanitizeRateInput('1,0987')).toBe('1.0987')
    expect(sanitizeRateInput('00.5')).toBe('0.5')
    expect(sanitizeRateInput('.5')).toBe('0.5')
    expect(sanitizeRateInput('0.123456789')).toBe('0.12345678')
    expect(sanitizeRateInput('abc1.2.3')).toBe('1.23')
  })

  it('parses only rates above zero', () => {
    expect(parseRate('1.0987')).toBe(1.0987)
    expect(parseRate('0')).toBeNull()
    expect(parseRate('')).toBeNull()
    expect(parseRate('1.')).toBeNull()
    expect(parseRate('abc')).toBeNull()
  })

  it('formats rates without e-notation', () => {
    expect(formatRate(1.0987)).toBe('1.0987')
    expect(formatRate(0.0062747)).toBe('0.0062747')
    expect(formatRate(6e-7)).toBe('0.0000006')
  })
})

describe('currencySymbol', () => {
  it('uses symbols that do not clash with the dollar', () => {
    expect(currencySymbol('USD')).toBe('$')
    expect(currencySymbol('EUR')).toBe('€')
    expect(currencySymbol('CAD')).toBe('CA$')
  })
})

describe('currencyPluralName', () => {
  it('reads naturally in a sentence', () => {
    expect(currencyPluralName('USD')).toBe('US dollars')
    expect(currencyPluralName('EUR')).toBe('euros')
  })
})
