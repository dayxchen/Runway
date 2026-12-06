/*
 * Data kept in the signed-in person's Supabase account. Row Level Security
 * (supabase/schema.sql) limits every query to their own rows, so no query
 * here needs to filter by user.
 */
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import { currentAccount } from './auth'
import type { Backend } from './backend'
import { DEFAULT_CATEGORIES } from './categories'
import type { MovePlan } from './moveData'
import { StorageError } from './storageError'
import { supabase } from './supabase'
import {
  budgetFromRow,
  budgetToRow,
  categoryFromRow,
  categoryToRow,
  friendlyDbError,
  recurringFromRow,
  recurringToRow,
  settingsFromRow,
  settingsToRow,
  transactionFromRow,
  transactionToRow,
  type BudgetRow,
  type CategoryRow,
  type RecurringRow,
  type SettingsRow,
  type TransactionRow,
} from './supabaseRows'

/** Categories people add go after the starter ones (0–8), in the order they were made. */
const CUSTOM_POSITION = 100
/** Supabase returns at most 1,000 rows per request by default. */
const PAGE_SIZE = 1000

function db(): SupabaseClient {
  if (!supabase) throw new StorageError("Accounts aren't set up for this app.")
  return supabase
}

function userId(): string {
  const account = currentAccount()
  if (!account) throw new StorageError("You've been signed out. Sign in again from Settings.")
  return account.id
}

type Result<T> = { data: T | null; error: PostgrestError | null }

async function load<T>(query: PromiseLike<Result<T>>): Promise<T | null> {
  const { data, error } = await query
  if (error) throw friendlyDbError(error, 'load')
  return data
}

async function save<T>(query: PromiseLike<Result<T>>): Promise<T | null> {
  const { data, error } = await query
  if (error) throw friendlyDbError(error, 'save')
  return data
}

/** Reads every row of a table, a page at a time, in a stable order. */
async function loadAll<Row>(table: string, order: [column: string, ascending: boolean][]): Promise<Row[]> {
  const rows: Row[] = []
  let total = Number.POSITIVE_INFINITY
  while (rows.length < total) {
    let query = db()
      .from(table)
      .select('*', { count: rows.length === 0 ? 'exact' : undefined })
    for (const [column, ascending] of order) query = query.order(column, { ascending })
    const { data, error, count } = await query.range(rows.length, rows.length + PAGE_SIZE - 1)
    if (error) throw friendlyDbError(error, 'load')
    if (typeof count === 'number') total = count
    if (!data || data.length === 0) break
    rows.push(...(data as Row[]))
  }
  return rows
}

const CATEGORY_ORDER: [string, boolean][] = [
  ['position', true],
  ['created_at', true],
]

async function seedCategories(): Promise<void> {
  const user_id = userId()
  // ignoreDuplicates makes this safe if two screens seed at the same moment.
  await save(
    db()
      .from('categories')
      .upsert(
        DEFAULT_CATEGORIES.map((c, position) => ({ ...categoryToRow(c), user_id, position })),
        { onConflict: 'user_id,id', ignoreDuplicates: true },
      ),
  )
}

/** Gives rows in one batch increasing created_at times, so their order survives. */
function stamps(count: number): (index: number) => string {
  const start = Date.now() - count
  return (index) => new Date(start + index).toISOString()
}

export const remoteBackend: Backend = {
  async listCategories() {
    let rows = await loadAll<CategoryRow>('categories', CATEGORY_ORDER)
    if (rows.length === 0) {
      // A new account: start it with the same categories as everyone else.
      await seedCategories()
      rows = await loadAll<CategoryRow>('categories', CATEGORY_ORDER)
    }
    return rows.map(categoryFromRow)
  },
  async insertCategory(category) {
    await save(db().from('categories').insert({ ...categoryToRow(category), user_id: userId(), position: CUSTOM_POSITION }))
  },
  async updateCategory(category) {
    const { name, color, icon } = categoryToRow(category)
    await save(db().from('categories').update({ name, color, icon }).eq('id', category.id))
  },
  async deleteCategory(id) {
    // One database function does the move and delete together (see schema.sql).
    await save(db().rpc('delete_category', { p_category_id: id }))
  },

  async listTransactions() {
    const rows = await loadAll<TransactionRow>('transactions', [
      ['date', false],
      ['created_at', false],
      ['id', false],
    ])
    return rows.map(transactionFromRow)
  },
  async getTransaction(id) {
    const row = await load(db().from('transactions').select('*').eq('id', id).maybeSingle<TransactionRow>())
    return row ? transactionFromRow(row) : null
  },
  async insertTransaction(tx) {
    await save(db().from('transactions').insert({ ...transactionToRow(tx), user_id: userId() }))
  },
  async updateTransaction(tx) {
    const { id, ...fields } = transactionToRow(tx)
    const rows = await save(db().from('transactions').update(fields).eq('id', id).select('id'))
    return (rows?.length ?? 0) > 0
  },
  async deleteTransaction(id) {
    await save(db().from('transactions').delete().eq('id', id))
  },

  async listBudgets() {
    const rows = await loadAll<BudgetRow>('budgets', [
      ['month', true],
      ['category_id', true],
    ])
    return rows.map(budgetFromRow)
  },
  async putBudget(categoryId, month, fields) {
    const row = { ...budgetToRow({ categoryId, month, ...fields }), user_id: userId(), updated_at: new Date().toISOString() }
    await save(db().from('budgets').upsert(row, { onConflict: 'user_id,category_id,month' }))
  },

  async listRecurring() {
    const rows = await loadAll<RecurringRow>('recurring', [
      ['next_date', true],
      ['created_at', true],
    ])
    return rows.map(recurringFromRow)
  },
  async getRecurring(id) {
    const row = await load(db().from('recurring').select('*').eq('id', id).maybeSingle<RecurringRow>())
    return row ? recurringFromRow(row) : null
  },
  async insertRecurring(item) {
    await save(db().from('recurring').insert({ ...recurringToRow(item), user_id: userId() }))
  },
  async updateRecurring(item) {
    const { id, ...fields } = recurringToRow(item)
    const rows = await save(db().from('recurring').update(fields).eq('id', id).select('id'))
    return (rows?.length ?? 0) > 0
  },
  async deleteRecurring(id) {
    await save(db().from('recurring').delete().eq('id', id))
  },

  async getSettings() {
    const row = await load(db().from('user_settings').select('*').maybeSingle<SettingsRow>())
    return row ? settingsFromRow(row) : null
  },
  async saveSettings(settings) {
    const row = { ...settingsToRow(settings), user_id: userId(), updated_at: new Date().toISOString() }
    await save(db().from('user_settings').upsert(row, { onConflict: 'user_id' }))
  },
}

/**
 * Copies data from this device into the account (see moveData.ts).
 * Everything is keyed by its id, and rows that already exist are skipped, so
 * if it fails halfway, running it again finishes the job without duplicates.
 */
export async function importIntoAccount(plan: MovePlan): Promise<void> {
  const user_id = userId()
  const skipExisting = (onConflict: string) => ({ onConflict, ignoreDuplicates: true })

  if (plan.newCategories.length > 0) {
    const at = stamps(plan.newCategories.length)
    const rows = plan.newCategories.map((c, i) => ({ ...categoryToRow(c), user_id, position: CUSTOM_POSITION, created_at: at(i) }))
    await save(db().from('categories').upsert(rows, skipExisting('user_id,id')))
  }
  // Starter categories renamed on this device, where the account still has the original.
  if (plan.categoryUpdates.length > 0) {
    const rows = plan.categoryUpdates.map((c) => ({ ...categoryToRow(c), user_id }))
    await save(db().from('categories').upsert(rows, { onConflict: 'user_id,id' }))
  }
  if (plan.recurring.length > 0) {
    const rows = plan.recurring.map((r) => ({ ...recurringToRow(r), user_id }))
    await save(db().from('recurring').upsert(rows, skipExisting('user_id,id')))
  }
  // In batches, keeping the order they were added on this device.
  const at = stamps(plan.transactions.length)
  for (let start = 0; start < plan.transactions.length; start += 500) {
    const rows = plan.transactions
      .slice(start, start + 500)
      .map((t, i) => ({ ...transactionToRow(t), user_id, created_at: at(start + i) }))
    await save(db().from('transactions').upsert(rows, skipExisting('user_id,id')))
  }
  if (plan.budgets.length > 0) {
    const rows = plan.budgets.map((b) => ({ ...budgetToRow(b), user_id }))
    await save(db().from('budgets').upsert(rows, skipExisting('user_id,category_id,month')))
  }
  if (plan.settings) {
    await save(db().from('user_settings').upsert({ ...settingsToRow(plan.settings), user_id }, skipExisting('user_id')))
  }
}
