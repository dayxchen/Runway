import { describe, expect, it } from 'vitest'
import { budgetStatus, budgetSummary, effectiveBudgets, monthBudgets, monthIncome, percentOfIncome } from './budgets'

describe('budgetStatus', () => {
  it('is ok under 80%', () => {
    expect(budgetStatus(18200, 25000)).toEqual({ percent: 72, level: 'ok', remainingCents: 6800 })
  })
  it('is near from 80% up to the limit', () => {
    expect(budgetStatus(6400, 8000).level).toBe('near')
    expect(budgetStatus(8000, 8000)).toEqual({ percent: 100, level: 'near', remainingCents: 0 })
  })
  it('is over past the limit, with the bar capped at 100%', () => {
    expect(budgetStatus(9600, 8000)).toEqual({ percent: 100, level: 'over', remainingCents: -1600 })
  })
  it('handles a zero limit', () => {
    expect(budgetStatus(0, 0).level).toBe('ok')
    expect(budgetStatus(100, 0).level).toBe('over')
  })
})

describe('effectiveBudgets', () => {
  const b = (categoryId: string, month: string, limitCents: number) => ({ id: `${categoryId}-${month}`, categoryId, month, limitCents })

  it('repeats a budget into later months until changed', () => {
    const budgets = [b('food', '2026-10', 25000), b('food', '2026-12', 30000)]
    const amount = (cents: number) => ({ kind: 'amount', cents })
    expect(effectiveBudgets(budgets, '2026-09').get('food')).toBeUndefined()
    expect(effectiveBudgets(budgets, '2026-10').get('food')).toEqual(amount(25000))
    expect(effectiveBudgets(budgets, '2026-11').get('food')).toEqual(amount(25000))
    expect(effectiveBudgets(budgets, '2026-12').get('food')).toEqual(amount(30000))
    expect(effectiveBudgets(budgets, '2027-03').get('food')).toEqual(amount(30000))
  })

  it('treats 0 as removed from that month on', () => {
    const budgets = [b('fun', '2026-10', 8000), b('fun', '2026-12', 0)]
    expect(effectiveBudgets(budgets, '2026-11').get('fun')).toEqual({ kind: 'amount', cents: 8000 })
    expect(effectiveBudgets(budgets, '2026-12').has('fun')).toBe(false)
  })
})

describe('monthBudgets', () => {
  const cat = (id: string, type: 'expense' | 'income' = 'expense') => ({ id, name: id, color: 'neutral' as const, icon: 'ellipsis' as const, type })
  const tx = (categoryId: string, date: string, amountCents: number, type: 'expense' | 'income' = 'expense') => ({
    id: `${categoryId}${date}${amountCents}`, type, amountCents, categoryId, date, source: 'manual' as const,
  })

  it('adds up spending per budgeted category for the month (Figma: $516 of $900)', () => {
    const categories = [cat('food'), cat('groceries'), cat('transport'), cat('shopping'), cat('fun'), cat('bills'), cat('paycheck', 'income')]
    const budgets = [
      { id: '1', categoryId: 'food', month: '2026-12', limitCents: 25000 },
      { id: '2', categoryId: 'transport', month: '2026-12', limitCents: 8000 },
      { id: '3', categoryId: 'fun', month: '2026-12', limitCents: 8000 },
      { id: '4', categoryId: 'shopping', month: '2026-12', limitCents: 12000 },
      { id: '5', categoryId: 'groceries', month: '2026-12', limitCents: 37000 },
    ]
    const transactions = [
      tx('food', '2026-12-01', 18200),
      tx('transport', '2026-12-02', 6400),
      tx('fun', '2026-12-03', 9600),
      tx('shopping', '2026-12-03', 4000),
      tx('groceries', '2026-12-04', 13400),
      tx('food', '2026-11-30', 99900), // last month: ignored
      tx('bills', '2026-12-01', 30000), // no budget
      tx('paycheck', '2026-12-01', 56000, 'income'), // income: ignored
    ]
    const result = monthBudgets(budgets, categories, transactions, '2026-12', 0)
    expect(result.totalSpentCents).toBe(51600)
    expect(result.totalLimitCents).toBe(90000)
    expect(result.lines.map((l) => l.category.id)).toEqual(['food', 'groceries', 'transport', 'shopping', 'fun'])
    expect(result.unbudgeted).toEqual([{ category: categories[5], spentCents: 30000 }])
  })
})

describe('budgetSummary', () => {
  it('matches the Figma sentence for the current month', () => {
    expect(budgetSummary('2026-12', '2026-12-04', 51600, 90000)).toBe("You've used $516 of your $900 budget, with 27 days to go.")
  })
  it('says when you are over, and handles the end of the month', () => {
    expect(budgetSummary('2026-12', '2026-12-30', 94000, 90000)).toBe("You're $40 over your $900 budget, with 1 day to go.")
    expect(budgetSummary('2026-12', '2026-12-31', 1000, 90000)).toBe("You've used $10 of your $900 budget, and today is the last day.")
  })
  it('uses the past tense for past months and plans for future ones', () => {
    expect(budgetSummary('2026-11', '2026-12-04', 51600, 90000)).toBe('You used $516 of your $900 budget.')
    expect(budgetSummary('2026-11', '2026-12-04', 94000, 90000)).toBe('You went $40 over your $900 budget.')
    expect(budgetSummary('2027-01', '2026-12-04', 0, 90000)).toBe('Your budget for January is $900.')
  })
})

describe('percentage budgets', () => {
  const cat = (id: string) => ({ id, name: id, color: 'neutral' as const, icon: 'ellipsis' as const, type: 'expense' as const })
  const income = (date: string, amountCents: number) => ({ id: date, type: 'income' as const, amountCents, categoryId: 'paycheck', date, source: 'manual' as const })
  const paycheck = {
    id: 'pay', type: 'income' as const, amountCents: 56000, categoryId: 'paycheck', frequency: 'biweekly' as const,
    startDate: '2026-11-27', nextDate: '2026-12-11',
  }

  it('rounds down, never promising more than the income', () => {
    expect(percentOfIncome(224000, 25)).toBe(56000)
    expect(percentOfIncome(99999, 33)).toBe(32999) // 32999.67
  })

  it('bases income on what came in plus paychecks still due this month', () => {
    // Paid Nov 27 (last month) and Dec 1 (one-off); paychecks still due Dec 11 and Dec 25.
    const transactions = [income('2026-11-27', 56000), income('2026-12-01', 56000)]
    expect(monthIncome(transactions, [paycheck], '2026-12')).toEqual({ recordedCents: 56000, expectedCents: 112000, totalCents: 168000 })
    // A future month is all expected: Jan 8 and Jan 22.
    expect(monthIncome([], [paycheck], '2027-01')).toEqual({ recordedCents: 0, expectedCents: 112000, totalCents: 112000 })
    // A past month only counts what was recorded.
    expect(monthIncome(transactions, [paycheck], '2026-11')).toEqual({ recordedCents: 56000, expectedCents: 0, totalCents: 56000 })
  })

  it('works out the limit from the month income and mixes with fixed budgets', () => {
    const budgets = [
      { id: '1', categoryId: 'food', month: '2026-12', limitCents: 0, percentOfIncome: 15 },
      { id: '2', categoryId: 'fun', month: '2026-12', limitCents: 8000 },
    ]
    const result = monthBudgets(budgets, [cat('food'), cat('fun')], [], '2026-12', 224000)
    expect(result.lines.map((l) => [l.category.id, l.limitCents])).toEqual([['food', 33600], ['fun', 8000]])
    expect(result.totalLimitCents).toBe(41600)
    expect(result.usesIncome).toBe(true)
  })

  it('leaves budgets waiting for income out of the total', () => {
    const spend = { id: 's', type: 'expense' as const, amountCents: 5000, categoryId: 'food', date: '2026-12-03', source: 'manual' as const }
    const budgets = [
      { id: '1', categoryId: 'food', month: '2026-12', limitCents: 0, percentOfIncome: 15 },
      { id: '2', categoryId: 'fun', month: '2026-12', limitCents: 8000 },
    ]
    const result = monthBudgets(budgets, [cat('food'), cat('fun')], [spend], '2026-12', 0)
    expect(result.lines.find((l) => l.category.id === 'food')).toMatchObject({ limitCents: 0, spentCents: 5000 })
    expect(result.totalLimitCents).toBe(8000)
    expect(result.totalSpentCents).toBe(0)
  })

  it('a later fixed amount replaces an earlier percentage', () => {
    const budgets = [
      { id: '1', categoryId: 'food', month: '2026-11', limitCents: 0, percentOfIncome: 15 },
      { id: '2', categoryId: 'food', month: '2027-01', limitCents: 30000 },
    ]
    expect(effectiveBudgets(budgets, '2026-12').get('food')).toEqual({ kind: 'percent', percent: 15 })
    expect(effectiveBudgets(budgets, '2027-01').get('food')).toEqual({ kind: 'amount', cents: 30000 })
  })
})
