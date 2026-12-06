/*
 * Data kept on this device in localStorage: used when nobody is signed in.
 */
import type { Backend } from './backend'
import { DEFAULT_CATEGORIES } from './categories'
import { newId } from './id'
import { StorageError } from './storageError'
import type { Budget, Category, Recurring, Settings, Transaction } from './types'

export const LOCAL_KEYS = {
  categories: 'sts:categories:v1',
  transactions: 'sts:transactions:v1',
  recurring: 'sts:recurring:v1',
  settings: 'sts:settings:v1',
  budgets: 'sts:budgets:v1',
  theme: 'sts:theme:v1',
  moveOffers: 'sts:move-offers:v1',
  /** Set while this device holds sample data (lib/demo.ts). */
  demo: 'sts:demo:v1',
} as const

export function readKey<T>(key: string): T | null {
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

export function writeKey(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (cause) {
    throw new StorageError("Couldn't save. Your device may be out of space.", { cause })
  }
}

function readCategories(): Category[] {
  const stored = readKey<Category[]>(LOCAL_KEYS.categories)
  if (stored) return stored
  writeKey(LOCAL_KEYS.categories, DEFAULT_CATEGORIES)
  return DEFAULT_CATEGORIES
}
const readTransactions = () => readKey<Transaction[]>(LOCAL_KEYS.transactions) ?? []
const readBudgets = () => readKey<Budget[]>(LOCAL_KEYS.budgets) ?? []
const readRecurring = () => readKey<Recurring[]>(LOCAL_KEYS.recurring) ?? []

/** Replaces the item with the same id. False if there isn't one. */
function replaceIn<T extends { id: string }>(key: string, items: T[], item: T): boolean {
  if (!items.some((i) => i.id === item.id)) return false
  writeKey(
    key,
    items.map((i) => (i.id === item.id ? item : i)),
  )
  return true
}

export const localBackend: Backend = {
  async listCategories() {
    return readCategories()
  },
  async insertCategory(category) {
    writeKey(LOCAL_KEYS.categories, [...readCategories(), category])
  },
  async updateCategory(category) {
    replaceIn(LOCAL_KEYS.categories, readCategories(), category)
  },
  async deleteCategory(id, fallbackId) {
    writeKey(LOCAL_KEYS.transactions, readTransactions().map((t) => (t.categoryId === id ? { ...t, categoryId: fallbackId } : t)))
    writeKey(LOCAL_KEYS.recurring, readRecurring().map((r) => (r.categoryId === id ? { ...r, categoryId: fallbackId } : r)))
    writeKey(LOCAL_KEYS.budgets, readBudgets().filter((b) => b.categoryId !== id))
    writeKey(LOCAL_KEYS.categories, readCategories().filter((c) => c.id !== id))
  },

  async listTransactions() {
    // Stored in the order added, so the index breaks same-day ties.
    return readTransactions()
      .map((tx, index) => ({ tx, index }))
      .sort((a, b) => b.tx.date.localeCompare(a.tx.date) || b.index - a.index)
      .map(({ tx }) => tx)
  },
  async getTransaction(id) {
    return readTransactions().find((tx) => tx.id === id) ?? null
  },
  async insertTransaction(tx) {
    writeKey(LOCAL_KEYS.transactions, [...readTransactions(), tx])
  },
  async updateTransaction(tx) {
    return replaceIn(LOCAL_KEYS.transactions, readTransactions(), tx)
  },
  async deleteTransaction(id) {
    writeKey(
      LOCAL_KEYS.transactions,
      readTransactions().filter((t) => t.id !== id),
    )
  },

  async listBudgets() {
    return readBudgets()
  },
  async putBudget(categoryId, month, fields) {
    const all = readBudgets()
    const existing = all.find((b) => b.categoryId === categoryId && b.month === month)
    // Built fresh (not spread over the old entry) so a switch from % to $ drops percentOfIncome.
    const entry: Budget = { id: existing?.id ?? newId(), categoryId, month, ...fields }
    writeKey(LOCAL_KEYS.budgets, existing ? all.map((b) => (b === existing ? entry : b)) : [...all, entry])
  },

  async listRecurring() {
    return readRecurring().sort((a, b) => a.nextDate.localeCompare(b.nextDate))
  },
  async getRecurring(id) {
    return readRecurring().find((r) => r.id === id) ?? null
  },
  async insertRecurring(item) {
    writeKey(LOCAL_KEYS.recurring, [...readRecurring(), item])
  },
  async updateRecurring(item) {
    return replaceIn(LOCAL_KEYS.recurring, readRecurring(), item)
  },
  async deleteRecurring(id) {
    writeKey(
      LOCAL_KEYS.recurring,
      readRecurring().filter((r) => r.id !== id),
    )
  },

  async getSettings() {
    return readKey<Settings>(LOCAL_KEYS.settings)
  },
  async saveSettings(settings) {
    writeKey(LOCAL_KEYS.settings, settings)
  },
}

/** Everything saved on this device, as stored (nothing seeded). Used to move it into an account. */
export interface LocalSnapshot {
  categories: Category[] | null
  transactions: Transaction[] // in the order they were added
  budgets: Budget[]
  recurring: Recurring[]
  settings: Settings | null
}

export function readLocalSnapshot(): LocalSnapshot {
  return {
    categories: readKey<Category[]>(LOCAL_KEYS.categories),
    transactions: readTransactions(),
    budgets: readBudgets(),
    recurring: readRecurring(),
    settings: readKey<Settings>(LOCAL_KEYS.settings),
  }
}

/** Removes this device's money data (after it's been moved, or sample data). Appearance is kept. */
export function clearLocalData(): void {
  for (const key of [LOCAL_KEYS.categories, LOCAL_KEYS.transactions, LOCAL_KEYS.budgets, LOCAL_KEYS.recurring, LOCAL_KEYS.settings, LOCAL_KEYS.demo]) {
    try {
      localStorage.removeItem(key)
    } catch {
      // Storage blocked: nothing to remove.
    }
  }
}
