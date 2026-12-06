import { addDays, format, parseISO } from 'date-fns'
import { describe, expect, it } from 'vitest'
import { effectiveBudgets } from './budgets'
import { buildDemoData } from './demo'
import { calculateSafeToSpend } from './safeToSpend'

/** Every day from `from` for `count` days. */
function days(from: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => format(addDays(parseISO(from), i), 'yyyy-MM-dd'))
}

describe('buildDemoData', () => {
  it('is the same for the same day', () => {
    const strip = (data: ReturnType<typeof buildDemoData>) =>
      data.transactions.map(({ id: _id, recurringId: _r, ...rest }) => rest)
    expect(strip(buildDemoData('2026-12-05'))).toEqual(strip(buildDemoData('2026-12-05')))
  })

  it('starts two months back and ends today', () => {
    const data = buildDemoData('2026-12-05')
    const dates = data.transactions.map((t) => t.date).sort()
    expect(dates[0]).toBe('2026-10-01')
    expect(dates.at(-1)! <= '2026-12-05').toBe(true)
    expect(data.transactions.length).toBeGreaterThan(80)
  })

  // Two whole years, so every month length, leap day and weekday is covered.
  it.each(days('2026-01-01', 730))('makes valid, believable data on %s', (today) => {
    const data = buildDemoData(today)
    const categoryIds = new Set(data.categories!.map((c) => c.id))

    for (const tx of data.transactions) {
      expect(Number.isInteger(tx.amountCents) && tx.amountCents > 0).toBe(true)
      expect(tx.date <= today).toBe(true)
      expect(categoryIds.has(tx.categoryId)).toBe(true)
      // A converted amount always comes with all three parts.
      expect(tx.originalCurrency === undefined).toBe(tx.exchangeRate === undefined)
      expect(tx.originalCurrency === undefined).toBe(tx.originalAmountCents === undefined)
    }

    // Already-added recurring items are never added again.
    const keys = data.transactions.filter((t) => t.recurringId).map((t) => `${t.recurringId}:${t.date}`)
    expect(new Set(keys).size).toBe(keys.length)
    for (const item of data.recurring) expect(item.nextDate > today).toBe(true)
    expect(data.settings!.nextPayday > today).toBe(true)

    // The main number always has income behind it and stays positive.
    const summary = calculateSafeToSpend({ transactions: data.transactions, recurring: data.recurring, settings: data.settings, today })
    expect(summary.incomeCents).toBeGreaterThan(0)
    expect(summary.safeCents).toBeGreaterThan(0)
    expect(summary.paydaySet).toBe(true)

    // Budgets apply this month.
    expect(effectiveBudgets(data.budgets, today.slice(0, 7)).size).toBe(5)
  })
})
