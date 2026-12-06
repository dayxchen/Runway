/*
 * Turns a Plaid transaction into one of ours. Pure, so it's unit tested.
 *
 * Plaid's sign convention: a positive amount is money leaving the account
 * (spending), a negative amount is money coming in (income, refunds).
 */
import { FALLBACK_CATEGORY } from '../src/lib/categories.js'
import { normalizeDomain } from '../src/lib/merchants.js'
import type { TransactionType } from '../src/lib/types.js'

/** The fields we use from Plaid's Transaction object. */
export interface PlaidTransactionLike {
  transaction_id: string
  amount: number
  iso_currency_code: string | null
  date: string
  authorized_date?: string | null
  pending: boolean
  pending_transaction_id?: string | null
  merchant_name?: string | null
  name?: string | null
  website?: string | null
  personal_finance_category?: { primary: string; detailed: string } | null
}

/** A row for the transactions table (without user_id / id). */
export interface MappedTransaction {
  type: TransactionType
  amount_cents: number
  category_id: string
  date: string
  merchant: string | null
  merchant_domain: string | null
  source: 'plaid'
  plaid_transaction_id: string
}

export type SkipReason = 'transfer' | 'zero' | 'currency'

/**
 * Exact dollars to cents without floating-point math on money: Plaid sends
 * amounts like 12.34; read them as text and round half up at the third decimal.
 */
export function dollarsToCents(amount: number): number {
  const [whole, fraction] = Math.abs(amount).toFixed(3).split('.')
  const cents = Number(whole) * 100 + Number(fraction.slice(0, 2))
  return fraction[2] >= '5' ? cents + 1 : cents
}

/** Moving money between your own accounts isn't spending or income. */
const SKIPPED_PRIMARY = new Set(['TRANSFER_IN', 'TRANSFER_OUT'])
const SKIPPED_DETAILED = new Set(['LOAN_PAYMENTS_CREDIT_CARD_PAYMENT'])

const BY_DETAILED: Record<string, string> = {
  FOOD_AND_DRINK_GROCERIES: 'groceries',
  INCOME_SALARY: 'paycheck', // categories v2
  INCOME_WAGES: 'paycheck', // categories v1
}

const BY_PRIMARY: Record<string, string> = {
  FOOD_AND_DRINK: 'food',
  GENERAL_MERCHANDISE: 'shopping',
  TRANSPORTATION: 'transport',
  TRAVEL: 'transport',
  ENTERTAINMENT: 'fun',
  RENT_AND_UTILITIES: 'bills',
  LOAN_PAYMENTS: 'bills',
  BANK_FEES: 'bills',
  GENERAL_SERVICES: 'bills',
  INCOME: 'other-income',
}

/** Our category for a Plaid category, if the person still has it; otherwise Other / Other income. */
export function categoryFor(tx: PlaidTransactionLike, type: TransactionType, existing: ReadonlySet<string>): string {
  const pfc = tx.personal_finance_category
  const id = pfc ? (BY_DETAILED[pfc.detailed] ?? BY_PRIMARY[pfc.primary]) : undefined
  const fallback = FALLBACK_CATEGORY[type]
  if (!id || !existing.has(id)) return fallback
  // A refund in a spending category is still money coming in.
  const isIncomeCategory = id === 'paycheck' || id === 'other-income'
  return isIncomeCategory === (type === 'income') ? id : fallback
}

export function mapPlaidTransaction(
  tx: PlaidTransactionLike,
  categories: ReadonlySet<string>,
): MappedTransaction | { skip: SkipReason } {
  const pfc = tx.personal_finance_category
  if (pfc && (SKIPPED_PRIMARY.has(pfc.primary) || SKIPPED_DETAILED.has(pfc.detailed))) return { skip: 'transfer' }
  // Sandbox banks are in US dollars. Other currencies would need a rate, so leave them out.
  if (tx.iso_currency_code && tx.iso_currency_code !== 'USD') return { skip: 'currency' }
  const cents = dollarsToCents(tx.amount)
  if (cents === 0) return { skip: 'zero' }

  const type: TransactionType = tx.amount > 0 ? 'expense' : 'income'
  const merchant = (tx.merchant_name ?? tx.name ?? '').trim().slice(0, 200) || null
  return {
    type,
    amount_cents: cents,
    category_id: categoryFor(tx, type, categories),
    // When it happened (authorized), not when the bank got round to posting it.
    date: tx.authorized_date ?? tx.date,
    merchant,
    merchant_domain: tx.website ? normalizeDomain(tx.website) : null,
    source: 'plaid',
    plaid_transaction_id: tx.transaction_id,
  }
}
