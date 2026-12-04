import { describe, expect, it } from 'vitest'
import { budgetStatus } from './budgets'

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
