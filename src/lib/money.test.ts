import { describe, expect, it } from 'vitest'
import { floorToDollar, formatMoney, parseMoney, sanitizeAmountInput, toAmountInput } from './money'

describe('formatMoney', () => {
  it.each([
    [-650, {}, '−$6.50'],
    [56000, { plus: true }, '+$560.00'],
    [28400, { whole: true }, '$284'],
    [18150, { whole: true }, '$182'],
    [123456789, {}, '$1,234,567.89'],
    [1200, { currency: 'EUR' }, '€12.00'],
    [1500, { currency: 'JPY' }, '¥1,500'],
    [5, {}, '$0.05'],
    [0, { plus: true }, '$0.00'],
    [-40, { whole: true }, '$0'], // never "−$0"
  ])('formatMoney(%i, %o) → %s', (cents, options, expected) => {
    expect(formatMoney(cents, options)).toBe(expected)
  })
})

describe('parseMoney', () => {
  it.each([
    ['12.5', 1250],
    ['$1,234.56', 123456],
    ['0.07', 7],
    ['.5', 50],
    ['12.', 1200],
    ['19.99', 1999], // the classic float trap: 19.99 * 100 = 1998.9999…
    ['12.345', null],
    ['abc', null],
    ['', null],
    ['-3', null],
  ])('parseMoney(%s) → %s', (input, expected) => {
    expect(parseMoney(input)).toBe(expected)
  })
})

describe('amount input helpers', () => {
  it('cleans typed input', () => {
    expect(sanitizeAmountInput('0012,345abc')).toBe('12.34')
    expect(sanitizeAmountInput('.')).toBe('0.')
    expect(sanitizeAmountInput('123456789')).toBe('1234567')
  })

  it('turns cents back into editable text', () => {
    expect(toAmountInput(650)).toBe('6.50')
    expect(toAmountInput(600)).toBe('6')
    expect(toAmountInput(0)).toBe('')
  })

  it('floors to whole dollars, towards the careful side', () => {
    expect(floorToDollar(28470)).toBe(28400)
    expect(floorToDollar(-4030)).toBe(-4100)
  })
})
