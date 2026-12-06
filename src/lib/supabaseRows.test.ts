import { describe, expect, it } from 'vitest'
import { budgetFromRow, budgetToRow, friendlyDbError, recurringFromRow, recurringToRow, transactionFromRow, transactionToRow } from './supabaseRows'
import type { Recurring, Transaction } from './types'

describe('row mapping', () => {
  it('round-trips a converted transaction', () => {
    const tx: Transaction = {
      id: 't1',
      type: 'expense',
      amountCents: 1523,
      originalAmountCents: 1400,
      originalCurrency: 'EUR',
      exchangeRate: 1.0875,
      categoryId: 'food',
      date: '2026-12-04',
      merchant: 'Café de Flore',
      merchantDomain: 'cafedeflore.fr',
      source: 'manual',
    }
    const row = transactionToRow(tx)
    expect(row).toMatchObject({ amount_cents: 1523, original_currency: 'EUR', note: null, recurring_id: null })
    expect(transactionFromRow(row)).toEqual(tx)
  })

  it('clears removed fields with null so an update erases them', () => {
    const row = transactionToRow({ id: 't', type: 'income', amountCents: 100, categoryId: 'paycheck', date: '2026-12-01', source: 'manual' })
    expect(row.original_amount_cents).toBeNull()
    expect(row.exchange_rate).toBeNull()
    expect(row.merchant_domain).toBeNull()
  })

  it('reads numbers that arrive as strings', () => {
    const tx = transactionFromRow({ ...transactionToRow({ id: 't', type: 'expense', amountCents: 1, categoryId: 'x', date: '2026-01-01', source: 'manual' }), amount_cents: '250' as unknown as number, exchange_rate: null })
    expect(tx.amountCents).toBe(250)
  })

  it('maps budgets and recurring items', () => {
    expect(budgetFromRow({ category_id: 'food', month: '2026-12', limit_cents: 0, percent_of_income: 25 })).toEqual({
      id: 'food:2026-12',
      categoryId: 'food',
      month: '2026-12',
      limitCents: 0,
      percentOfIncome: 25,
    })
    expect(budgetToRow({ categoryId: 'food', month: '2026-12', limitCents: 30000 }).percent_of_income).toBeNull()
    const item: Recurring = { id: 'r', type: 'expense', amountCents: 4500, categoryId: 'bills', frequency: 'monthly', nextDate: '2026-12-09' }
    expect(recurringFromRow(recurringToRow(item))).toEqual(item)
  })
})

describe('friendlyDbError', () => {
  it('explains common problems in plain words', () => {
    expect(friendlyDbError({ code: '', message: 'TypeError: Failed to fetch' }, 'load').message).toMatch(/Couldn't reach your account/)
    expect(friendlyDbError({ code: 'PGRST205', message: 'Could not find the table' }, 'load').message).toMatch(/schema\.sql/)
    expect(friendlyDbError({ code: 'PGRST303', message: 'JWT expired' }, 'save').message).toMatch(/Sign in again/)
    expect(friendlyDbError({ code: '23503', message: 'violates foreign key' }, 'save').message).toMatch(/category no longer exists/)
    expect(friendlyDbError({ code: 'P0001', message: "This category can't be deleted." }, 'save').message).toBe("This category can't be deleted.")
    expect(friendlyDbError({ code: 'XX000', message: 'boom' }, 'save').message).toBe("Couldn't save to your account. Please try again.")
  })
})
