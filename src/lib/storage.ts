/*
 * The only place the app reads or writes data.
 *
 * Every function is async even though localStorage is synchronous, so that
 * swapping this file for Supabase in Phase 7 doesn't change any component.
 * Components import these functions; they never touch localStorage directly.
 */
import { DEFAULT_CATEGORIES } from './categories'
import { isISODate } from './dates'
import { newId } from './id'
import type { Category, Recurring, Settings, Transaction } from './types'

const KEYS = {
  categories: 'sts:categories:v1',
  transactions: 'sts:transactions:v1',
  recurring: 'sts:recurring:v1',
  settings: 'sts:settings:v1',
} as const

export class StorageError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'StorageError'
  }
}

function read<T>(key: string): T | null {
  let raw: string | null
  try {
    raw = localStorage.getItem(key)
  } catch (cause) {
    // Thrown when storage is blocked, e.g. some private browsing modes.
    throw new StorageError("This browser isn't letting the app save data.", { cause })
  }
  if (raw === null) return null
  try {
    return JSON.parse(raw) as T
  } catch (cause) {
    throw new StorageError('Saved data looks damaged and could not be read.', { cause })
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (cause) {
    throw new StorageError("Couldn't save. Your device may be out of space.", { cause })
  }
}

// --- Categories ---

/** Returns the user's categories, seeding the defaults on first use. */
export async function listCategories(): Promise<Category[]> {
  const stored = read<Category[]>(KEYS.categories)
  if (stored) return stored
  write(KEYS.categories, DEFAULT_CATEGORIES)
  return DEFAULT_CATEGORIES
}

// --- Transactions ---

export type TransactionInput = Omit<Transaction, 'id'>

/** Guards the data rules no matter which screen saves. */
function assertValidTransaction(tx: TransactionInput): void {
  if (!Number.isInteger(tx.amountCents) || tx.amountCents <= 0) {
    throw new StorageError('The amount must be more than $0.')
  }
  if (!isISODate(tx.date)) throw new StorageError("That date doesn't look right.")
  if (!tx.categoryId) throw new StorageError('Pick a category.')
  // A foreign amount must come with everything needed to explain it.
  if (tx.originalCurrency !== undefined || tx.originalAmountCents !== undefined || tx.exchangeRate !== undefined) {
    const complete =
      /^[A-Z]{3}$/.test(tx.originalCurrency ?? '') &&
      Number.isInteger(tx.originalAmountCents) &&
      (tx.originalAmountCents ?? 0) > 0 &&
      Number.isFinite(tx.exchangeRate) &&
      (tx.exchangeRate ?? 0) > 0
    if (!complete) throw new StorageError("The currency conversion is incomplete. Check the amount and rate.")
  }
}

function readTransactions(): Transaction[] {
  return read<Transaction[]>(KEYS.transactions) ?? []
}

/** Newest first. Same-day entries keep the order they were added (latest on top). */
export async function listTransactions(): Promise<Transaction[]> {
  return readTransactions()
    .map((tx, index) => ({ tx, index }))
    .sort((a, b) => b.tx.date.localeCompare(a.tx.date) || b.index - a.index)
    .map(({ tx }) => tx)
}

export async function getTransaction(id: string): Promise<Transaction | null> {
  return readTransactions().find((tx) => tx.id === id) ?? null
}

export async function createTransaction(input: TransactionInput): Promise<Transaction> {
  assertValidTransaction(input)
  const tx: Transaction = { ...input, id: newId() }
  write(KEYS.transactions, [...readTransactions(), tx])
  return tx
}

export async function updateTransaction(tx: Transaction): Promise<Transaction> {
  assertValidTransaction(tx)
  const all = readTransactions()
  if (!all.some((t) => t.id === tx.id)) throw new StorageError('This transaction no longer exists.')
  write(
    KEYS.transactions,
    all.map((t) => (t.id === tx.id ? tx : t)),
  )
  return tx
}

export async function deleteTransaction(id: string): Promise<void> {
  write(
    KEYS.transactions,
    readTransactions().filter((t) => t.id !== id),
  )
}

// --- Recurring items (managed from Settings in Phase 6) ---

export async function listRecurring(): Promise<Recurring[]> {
  return read<Recurring[]>(KEYS.recurring) ?? []
}

// --- Settings ---

/** Null until the person sets their payday. */
export async function getSettings(): Promise<Settings | null> {
  return read<Settings>(KEYS.settings)
}

export async function saveSettings(settings: Settings): Promise<Settings> {
  if (!isISODate(settings.nextPayday)) throw new StorageError("That payday date doesn't look right.")
  write(KEYS.settings, settings)
  return settings
}
