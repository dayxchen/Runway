import { describe, expect, it } from 'vitest'
import { dueOccurrences } from './recurring'
import { upcomingBills } from './safeToSpend'
import type { Recurring } from './types'

const item = (over: Partial<Recurring>): Recurring => ({
  id: 'r',
  type: 'expense',
  amountCents: 4500,
  categoryId: 'bills',
  merchant: 'Phone bill',
  frequency: 'monthly',
  nextDate: '2026-12-04',
  ...over,
})

describe('dueOccurrences', () => {
  it('adds today when due today and moves to the next date', () => {
    expect(dueOccurrences(item({}), '2026-12-04')).toEqual({ dates: ['2026-12-04'], nextDate: '2027-01-04' })
  })

  it('catches up on every date missed while the app was closed', () => {
    const weekly = item({ frequency: 'weekly', nextDate: '2026-11-13' })
    expect(dueOccurrences(weekly, '2026-12-04')).toEqual({
      dates: ['2026-11-13', '2026-11-20', '2026-11-27', '2026-12-04'],
      nextDate: '2026-12-11',
    })
  })

  it('does nothing before the due date', () => {
    expect(dueOccurrences(item({ nextDate: '2026-12-12' }), '2026-12-04')).toEqual({ dates: [], nextDate: '2026-12-12' })
  })

  it("keeps month-end bills on the month's end (no drift)", () => {
    const rent = item({ startDate: '2026-01-31', nextDate: '2026-02-28' })
    expect(dueOccurrences(rent, '2026-02-28').nextDate).toBe('2026-03-31')
  })
})

describe('upcomingBills with a schedule anchor', () => {
  it('counts from nextDate, so bills already added today are not counted twice', () => {
    // Added today (Dec 4) by the sync, which moved nextDate on to Jan 4.
    const synced = item({ startDate: '2026-11-04', nextDate: '2027-01-04' })
    expect(upcomingBills([synced], '2026-12-04', '2026-12-31')).toEqual([])
  })

  it('uses the anchor for later dates', () => {
    const rent = item({ startDate: '2026-01-31', nextDate: '2026-02-28', amountCents: 150000 })
    expect(upcomingBills([rent], '2026-02-01', '2026-04-01').map((b) => b.date)).toEqual(['2026-02-28', '2026-03-31'])
  })
})
