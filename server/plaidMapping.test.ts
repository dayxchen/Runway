import { describe, expect, it } from 'vitest'
import { DEFAULT_CATEGORIES } from '../src/lib/categories.js'
import { dollarsToCents, mapPlaidTransaction, type PlaidTransactionLike } from './plaidMapping.js'

const ALL = new Set(DEFAULT_CATEGORIES.map((c) => c.id))

const tx = (over: Partial<PlaidTransactionLike>): PlaidTransactionLike => ({
  transaction_id: 'p1',
  amount: 6.5,
  iso_currency_code: 'USD',
  date: '2026-12-04',
  authorized_date: null,
  pending: false,
  merchant_name: 'Starbucks',
  website: 'starbucks.com',
  personal_finance_category: { primary: 'FOOD_AND_DRINK', detailed: 'FOOD_AND_DRINK_COFFEE' },
  ...over,
})

describe('dollarsToCents', () => {
  it('converts exactly, without float drift', () => {
    expect(dollarsToCents(6.5)).toBe(650)
    expect(dollarsToCents(0.1 + 0.2)).toBe(30) // 0.30000000000000004
    expect(dollarsToCents(1.15)).toBe(115) // 1.15 * 100 = 114.99999999999999
    expect(dollarsToCents(-500)).toBe(50000)
    expect(dollarsToCents(4.335)).toBe(434) // half up at the third decimal
  })
})

describe('mapPlaidTransaction', () => {
  it('reads positive amounts as spending, with the merchant website for logos', () => {
    expect(mapPlaidTransaction(tx({}), ALL)).toEqual({
      type: 'expense',
      amount_cents: 650,
      category_id: 'food',
      date: '2026-12-04',
      merchant: 'Starbucks',
      merchant_domain: 'starbucks.com',
      source: 'plaid',
      plaid_transaction_id: 'p1',
    })
  })

  it('reads negative amounts as income, salary as a paycheck', () => {
    const pay = mapPlaidTransaction(tx({ amount: -2500.0, merchant_name: 'Gusto', website: null, personal_finance_category: { primary: 'INCOME', detailed: 'INCOME_SALARY' } }), ALL)
    expect(pay).toMatchObject({ type: 'income', amount_cents: 250000, category_id: 'paycheck' })
  })

  it('files a refund as other income, not as food', () => {
    expect(mapPlaidTransaction(tx({ amount: -6.5 }), ALL)).toMatchObject({ type: 'income', category_id: 'other-income' })
  })

  it('uses groceries, the date it happened, and the old name field as a fallback', () => {
    const t = tx({ merchant_name: null, name: "TRADER JOE'S #123", authorized_date: '2026-12-02', personal_finance_category: { primary: 'FOOD_AND_DRINK', detailed: 'FOOD_AND_DRINK_GROCERIES' } })
    expect(mapPlaidTransaction(t, ALL)).toMatchObject({ category_id: 'groceries', date: '2026-12-02', merchant: "TRADER JOE'S #123" })
  })

  it('falls back to Other when a category was deleted or is unknown', () => {
    const noFood = new Set([...ALL].filter((id) => id !== 'food'))
    expect(mapPlaidTransaction(tx({}), noFood)).toMatchObject({ category_id: 'other' })
    expect(mapPlaidTransaction(tx({ personal_finance_category: { primary: 'MEDICAL', detailed: 'MEDICAL_DENTAL_CARE' } }), ALL)).toMatchObject({ category_id: 'other' })
    expect(mapPlaidTransaction(tx({ personal_finance_category: null }), ALL)).toMatchObject({ category_id: 'other' })
  })

  it('skips transfers between your own accounts, card payments, other currencies and $0', () => {
    expect(mapPlaidTransaction(tx({ personal_finance_category: { primary: 'TRANSFER_OUT', detailed: 'TRANSFER_OUT_SAVINGS' } }), ALL)).toEqual({ skip: 'transfer' })
    expect(mapPlaidTransaction(tx({ amount: -100, personal_finance_category: { primary: 'LOAN_PAYMENTS', detailed: 'LOAN_PAYMENTS_CREDIT_CARD_PAYMENT' } }), ALL)).toEqual({ skip: 'transfer' })
    expect(mapPlaidTransaction(tx({ iso_currency_code: 'CAD' }), ALL)).toEqual({ skip: 'currency' })
    expect(mapPlaidTransaction(tx({ amount: 0.001 }), ALL)).toEqual({ skip: 'zero' })
  })

  it('maps rent and loan payments to Bills', () => {
    expect(mapPlaidTransaction(tx({ amount: 1200, personal_finance_category: { primary: 'RENT_AND_UTILITIES', detailed: 'RENT_AND_UTILITIES_RENT' } }), ALL)).toMatchObject({ category_id: 'bills' })
  })
})
