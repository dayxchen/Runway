/*
 * Moving data saved on this device (before signing in) into the account.
 * Offered once per account on first sign-in, and from Settings after that.
 */
import { reloadAllData } from './auth'
import { FALLBACK_CATEGORY, isUnchangedDefault } from './categories'
import { isDemoActive } from './demo'
import { clearLocalData, LOCAL_KEYS, readKey, readLocalSnapshot, writeKey, type LocalSnapshot } from './localBackend'
import { importIntoAccount, remoteBackend } from './remoteBackend'
import type { Budget, Category, Recurring, Settings, Transaction } from './types'

export interface LocalSummary {
  transactions: number
  recurring: number
  /** Budget entries that set a limit (not "removed from this month"). */
  budgets: number
  /** Categories made or changed on this device. */
  categories: number
  payday: boolean
}

export function summarize(local: LocalSnapshot): LocalSummary {
  return {
    transactions: local.transactions.length,
    recurring: local.recurring.length,
    budgets: local.budgets.filter((b) => b.limitCents > 0 || b.percentOfIncome !== undefined).length,
    categories: (local.categories ?? []).filter((c) => !isUnchangedDefault(c)).length,
    payday: local.settings !== null,
  }
}

export function hasData(s: LocalSummary): boolean {
  return s.transactions + s.recurring + s.budgets + s.categories > 0 || s.payday
}

const count = (n: number, one: string, many: string) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`

/** "42 transactions, 3 recurring items, 2 budgets and your payday" */
export function describe(s: LocalSummary): string {
  const parts = [
    s.transactions > 0 && count(s.transactions, 'transaction', 'transactions'),
    s.recurring > 0 && count(s.recurring, 'recurring item', 'recurring items'),
    s.budgets > 0 && count(s.budgets, 'budget', 'budgets'),
    s.categories > 0 && count(s.categories, 'category', 'categories'),
    s.payday && 'your payday',
  ].filter((p): p is string => typeof p === 'string')
  if (parts.length <= 1) return parts[0] ?? 'nothing'
  return `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`
}

export interface MovePlan {
  /** Categories the account doesn't have yet. */
  newCategories: Category[]
  /** Starter categories changed on this device while the account still has the original. */
  categoryUpdates: Category[]
  transactions: Transaction[]
  recurring: Recurring[]
  budgets: Budget[]
  settings: Settings | null
}

const nameKey = (c: Pick<Category, 'type' | 'name'>) => `${c.type}:${c.name.trim().toLowerCase()}`

/**
 * Works out what to copy. The account wins where both have something:
 * a local category with the same name as an account one is merged into it,
 * and existing budgets for a month and the payday are kept.
 */
export function planMove(local: LocalSnapshot, accountCategories: Category[]): MovePlan {
  const accountById = new Map(accountCategories.map((c) => [c.id, c]))
  const idByName = new Map(accountCategories.map((c) => [nameKey(c), c.id]))
  const idMap = new Map<string, string>() // local category id → account category id
  const newCategories: Category[] = []
  const categoryUpdates: Category[] = []

  for (const category of local.categories ?? []) {
    const sameId = accountById.get(category.id)
    if (sameId && sameId.type === category.type) {
      idMap.set(category.id, category.id)
      if (isUnchangedDefault(sameId) && !isUnchangedDefault(category)) categoryUpdates.push(category)
      continue
    }
    const sameName = idByName.get(nameKey(category))
    if (sameName) {
      idMap.set(category.id, sameName)
      continue
    }
    idMap.set(category.id, category.id)
    idByName.set(nameKey(category), category.id)
    newCategories.push(category)
  }

  const known = new Set([...accountById.keys(), ...newCategories.map((c) => c.id)])
  const mapCategory = <T extends { categoryId: string; type: Category['type'] }>(item: T): T => {
    const id = idMap.get(item.categoryId) ?? item.categoryId
    return { ...item, categoryId: known.has(id) ? id : FALLBACK_CATEGORY[item.type] }
  }

  // A recurring bill appears once per date (the database insists).
  const seen = new Set<string>()
  const transactions = local.transactions.map(mapCategory).filter((t) => {
    if (!t.recurringId) return true
    const key = `${t.recurringId}:${t.date}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })

  // Last entry wins if two local categories merged into one.
  const budgets = new Map<string, Budget>()
  for (const b of local.budgets) {
    const categoryId = idMap.get(b.categoryId) ?? b.categoryId
    if (known.has(categoryId)) budgets.set(`${categoryId}:${b.month}`, { ...b, categoryId })
  }

  return {
    newCategories,
    categoryUpdates,
    transactions,
    recurring: local.recurring.map(mapCategory),
    budgets: [...budgets.values()],
    settings: local.settings,
  }
}

const NOTHING: LocalSummary = { transactions: 0, recurring: 0, budgets: 0, categories: 0, payday: false }

/** What's on this device, or an empty summary if it can't be read. Sample data counts as nothing: it's never moved. */
export function localDataSummary(): LocalSummary {
  if (isDemoActive()) return NOTHING
  try {
    return summarize(readLocalSnapshot())
  } catch {
    return NOTHING
  }
}

function decidedAccounts(): string[] {
  try {
    return readKey<string[]>(LOCAL_KEYS.moveOffers) ?? []
  } catch {
    return []
  }
}

/** True on an account's first sign-in on this device, when there's something to move. */
export function shouldOfferMove(accountId: string): boolean {
  return !decidedAccounts().includes(accountId) && hasData(localDataSummary())
}

/** Don't ask this account again on this device (Settings still offers it). */
export function rememberMoveChoice(accountId: string): void {
  try {
    const ids = decidedAccounts()
    if (!ids.includes(accountId)) writeKey(LOCAL_KEYS.moveOffers, [...ids, accountId])
  } catch {
    // Can't save the choice: worst case we ask again next time.
  }
}

/** Copies everything into the account, then clears it from this device. Safe to retry. */
export async function moveLocalDataToAccount(): Promise<void> {
  const local = readLocalSnapshot()
  const accountCategories = await remoteBackend.listCategories() // seeds a new account first
  await importIntoAccount(planMove(local, accountCategories))
  clearLocalData()
}

/** Re-reads every screen after moving. */
export const refreshAfterMove = reloadAllData
