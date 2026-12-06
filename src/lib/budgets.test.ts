import { describe, expect, it } from 'vitest'
import { budgetStatus, budgetSummary, effectiveBudgets, monthBudgets } from './budgets'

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
    expect(effectiveBudgets(budgets, '2026-09').get('food')).toBeUndefined()
    expect(effectiveBudgets(budgets, '2026-10').get('food')).toBe(25000)
    expect(effectiveBudgets(budgets, '2026-11').get('food')).toBe(25000)
    expect(effectiveBudgets(budgets, '2026-12').get('food')).toBe(30000)
    expect(effectiveBudgets(budgets, '2027-03').get('food')).toBe(30000)
  })

  it('treats 0 as removed from that month on', () => {
    const budgets = [b('fun', '2026-10', 8000), b('fun', '2026-12', 0)]
    expect(effectiveBudgets(budgets, '2026-11').get('fun')).toBe(8000)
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
    const result = monthBudgets(budgets, categories, transactions, '2026-12')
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
