import { describe, expect, it } from 'vitest'
import { calculateSafeToSpend, nextPayday, spendingByCategory } from './safeToSpend'
import type { Recurring, Transaction } from './types'

const tx = (over: Partial<Transaction>): Transaction => ({
  id: Math.random().toString(36),
  type: 'expense',
  amountCents: 0,
  categoryId: 'food',
  date: '2026-12-01',
  source: 'manual',
  ...over,
})

const bill = (over: Partial<Recurring>): Recurring => ({
  id: Math.random().toString(36),
  type: 'expense',
  amountCents: 0,
  categoryId: 'bills',
  frequency: 'monthly',
  nextDate: '2026-12-09',
  ...over,
})

const today = '2026-12-04'
const biweekly = { paydayFrequency: 'biweekly' as const, nextPayday: '2026-12-12' }

describe('calculateSafeToSpend', () => {
  it('matches the Figma example: $1,120 in, $516 spent, $320 in bills → $284, about $35 a day', () => {
    const result = calculateSafeToSpend({
      today,
      settings: biweekly,
      transactions: [tx({ type: 'income', amountCents: 112000, date: '2026-12-01' }), tx({ amountCents: 51600, date: '2026-12-03' })],
      recurring: [bill({ amountCents: 4500, nextDate: '2026-12-09' }), bill({ amountCents: 1200, nextDate: '2026-12-10' }), bill({ amountCents: 26300, nextDate: '2026-12-11' })],
    })
    expect(result.safeCents).toBe(28400)
    expect(result.billsCents).toBe(32000)
    expect(result.daysLeft).toBe(8)
    expect(result.perDayCents).toBe(3550)
    expect(result.bills.map((b) => b.date)).toEqual(['2026-12-09', '2026-12-10', '2026-12-11'])
  })

  it('ignores other months, and income dated after today', () => {
    const result = calculateSafeToSpend({
      today,
      settings: biweekly,
      recurring: [],
      transactions: [
        tx({ type: 'income', amountCents: 50000, date: '2026-11-28' }), // last month
        tx({ amountCents: 9900, date: '2026-11-30' }), // last month
        tx({ type: 'income', amountCents: 100000, date: '2026-12-02' }),
        tx({ type: 'income', amountCents: 70000, date: '2026-12-20' }), // not received yet
        tx({ amountCents: 2000, date: '2026-12-28' }), // planned expense: counted
      ],
    })
    expect(result.incomeCents).toBe(100000)
    expect(result.spentCents).toBe(2000)
    expect(result.safeCents).toBe(98000)
  })

  it('only counts bills from today until (not including) payday, every time they repeat', () => {
    const result = calculateSafeToSpend({
      today,
      settings: biweekly,
      transactions: [],
      recurring: [
        bill({ amountCents: 1000, frequency: 'weekly', nextDate: '2026-12-01' }), // Dec 8 only (Dec 1 is past, Dec 15 after payday)
        bill({ amountCents: 5000, nextDate: '2026-12-12' }), // due on payday: not counted
        bill({ amountCents: 7000, nextDate: '2026-12-04' }), // due today: counted
        bill({ type: 'income', amountCents: 9999, nextDate: '2026-12-05' }), // income isn't a bill
      ],
    })
    expect(result.billsCents).toBe(8000)
    expect(result.bills).toHaveLength(2)
  })

  it('goes negative when bills and spending are more than income, with nothing per day', () => {
    const result = calculateSafeToSpend({
      today,
      settings: biweekly,
      transactions: [tx({ type: 'income', amountCents: 10000 }), tx({ amountCents: 12000 })],
      recurring: [],
    })
    expect(result.safeCents).toBe(-2000)
    expect(result.perDayCents).toBe(0)
  })

  it('falls back to the end of the month when payday is not set', () => {
    const result = calculateSafeToSpend({ today, settings: null, transactions: [], recurring: [] })
    expect(result.paydaySet).toBe(false)
    expect(result.payday).toBe('2027-01-01')
    expect(result.daysLeft).toBe(28) // Dec 4–31
  })
})

describe('nextPayday', () => {
  it('rolls a past payday forward by its frequency', () => {
    expect(nextPayday({ paydayFrequency: 'biweekly', nextPayday: '2026-11-13' }, today).date).toBe('2026-12-11')
    expect(nextPayday({ paydayFrequency: 'monthly', nextPayday: '2026-08-31' }, today).date).toBe('2026-12-31')
  })

  it('treats a payday of today as already paid, and moves to the next one', () => {
    expect(nextPayday({ paydayFrequency: 'weekly', nextPayday: today }, today).date).toBe('2026-12-11')
  })
})

describe('spendingByCategory', () => {
  it('totals expenses per category for the month, largest first', () => {
    const result = spendingByCategory(
      [
        tx({ categoryId: 'food', amountCents: 650 }),
        tx({ categoryId: 'groceries', amountCents: 4218 }),
        tx({ categoryId: 'food', amountCents: 1305 }),
        tx({ categoryId: 'fun', amountCents: 999, date: '2026-11-30' }),
        tx({ type: 'income', categoryId: 'paycheck', amountCents: 56000 }),
      ],
      '2026-12',
    )
    expect(result).toEqual([
      { categoryId: 'groceries', cents: 4218 },
      { categoryId: 'food', cents: 1955 },
    ])
  })
})
