import { describe, expect, it } from 'vitest'
import { transactionsToCsv } from './csv'
import type { Category, Transaction } from './types'

const categories: Category[] = [
  { id: 'food', name: 'Food', color: 'marigold', icon: 'utensils', type: 'expense' },
  { id: 'paycheck', name: 'Paycheck', color: 'green', icon: 'banknote', type: 'income' },
]
const tx = (over: Partial<Transaction>): Transaction => ({
  id: 'x', type: 'expense', amountCents: 650, categoryId: 'food', date: '2026-12-04', source: 'manual', ...over,
})

describe('transactionsToCsv', () => {
  const lines = (csv: string) => csv.trimEnd().split('\r\n')

  it('writes a header and one row per transaction, oldest first', () => {
    const csv = transactionsToCsv(
      [tx({ merchant: 'Blue Bottle Coffee' }), tx({ type: 'income', amountCents: 56000, categoryId: 'paycheck', date: '2026-12-01' })],
      categories,
    )
    expect(lines(csv)).toEqual([
      'Date,Type,Amount (USD),Category,Merchant,Note,Original amount,Original currency,Exchange rate,Website,Source',
      '2026-12-01,Income,560.00,Paycheck,,,,,,,Manual',
      '2026-12-04,Expense,-6.50,Food,Blue Bottle Coffee,,,,,bluebottlecoffee.com,Manual',
    ])
  })

  it('quotes commas, quotes and line breaks', () => {
    const csv = transactionsToCsv([tx({ merchant: 'Joe\'s "Famous", Pizza', note: 'line1\nline2' })], categories)
    expect(csv).toContain('"Joe\'s ""Famous"", Pizza"')
    expect(csv).toContain('"line1\nline2"')
  })

  it('stops text from running as a spreadsheet formula', () => {
    const [, row] = lines(transactionsToCsv([tx({ merchant: '=HYPERLINK("http://x")', note: '+1 call' })], categories))
    expect(row).toContain(`"'=HYPERLINK(""http://x"")"`)
    expect(row).toContain("'+1 call")
    expect(row).toContain(',-6.50,') // numbers are left alone
  })

  it('includes the original currency for converted amounts', () => {
    const [, row] = lines(
      transactionsToCsv([tx({ amountCents: 1318, originalAmountCents: 1200, originalCurrency: 'EUR', exchangeRate: 1.0987 })], categories),
    )
    expect(row).toBe('2026-12-04,Expense,-13.18,Food,,,12.00,EUR,1.0987,,Manual')
  })
})
