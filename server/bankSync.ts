/*
 * Brings a bank's new, changed and removed transactions into the person's
 * account with Plaid's /transactions/sync, which returns everything since the
 * last saved cursor.
 */
import { randomUUID } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { DEFAULT_CATEGORIES } from '../src/lib/categories.js'
import { ApiError } from './http.js'
import { plaid, plaidErrorCode, plaidFailure } from './plaid.js'
import { mapPlaidTransaction, type MappedTransaction, type PlaidTransactionLike } from './plaidMapping.js'
import { check } from './supabaseAdmin.js'

export interface PlaidItemRow {
  item_id: string
  user_id: string
  access_token: string
  institution_name: string | null
  cursor: string | null
  last_synced_at: string | null
  last_error: string | null
}

export interface SyncCounts {
  added: number
  updated: number
  removed: number
  /** False while Plaid is still gathering the first transactions for a new connection. */
  ready: boolean
}

/** The person's category ids, adding the starter ones if they have none yet. */
async function categoryIds(db: SupabaseClient, userId: string): Promise<Set<string>> {
  const read = async () => check(await db.from('categories').select('id').eq('user_id', userId), 'read categories') as { id: string }[]
  let rows = await read()
  if (rows.length === 0) {
    const seed = DEFAULT_CATEGORIES.map((c, position) => ({ ...c, user_id: userId, position }))
    check(await db.from('categories').upsert(seed, { onConflict: 'user_id,id', ignoreDuplicates: true }), 'seed categories')
    rows = await read()
  }
  return new Set(rows.map((r) => r.id))
}

/** Every page since `cursor`. Restarts from the same cursor if Plaid's data changed mid-way. */
async function pullChanges(accessToken: string, cursor: string | null) {
  for (let attempt = 0; ; attempt++) {
    const added: PlaidTransactionLike[] = []
    const modified: PlaidTransactionLike[] = []
    const removed: string[] = []
    let next = cursor ?? undefined
    let status = ''
    try {
      for (let hasMore = true; hasMore; ) {
        const page = await plaid().transactions.sync({ access_token: accessToken, cursor: next, count: 500 })
        added.push(...page.added)
        modified.push(...page.modified)
        removed.push(...page.removed.map((r) => r.transaction_id))
        next = page.next_cursor
        hasMore = page.has_more
        status = String(page.transactions_update_status ?? '')
      }
      return { added, modified, removed, cursor: next || null, status }
    } catch (error) {
      if (plaidErrorCode(error) === 'TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION' && attempt < 2) continue
      throw plaidFailure(error)
    }
  }
}

const chunks = <T>(items: T[], size: number) => Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, i * size + size))

/** Our rows for these Plaid ids: plaid id → our id. */
async function existingRows(db: SupabaseClient, userId: string, plaidIds: string[]): Promise<Map<string, string>> {
  const found = new Map<string, string>()
  for (const ids of chunks([...new Set(plaidIds)], 100)) {
    const rows = check(
      await db.from('transactions').select('id, plaid_transaction_id').eq('user_id', userId).in('plaid_transaction_id', ids),
      'read bank transactions',
    ) as { id: string; plaid_transaction_id: string }[]
    for (const r of rows) found.set(r.plaid_transaction_id, r.id)
  }
  return found
}

export async function syncItem(db: SupabaseClient, item: PlaidItemRow): Promise<SyncCounts> {
  const userId = item.user_id
  let changes: Awaited<ReturnType<typeof pullChanges>>
  try {
    changes = await pullChanges(item.access_token, item.cursor)
  } catch (error) {
    const message = error instanceof ApiError ? error.message : "Couldn't reach your bank."
    await db.from('plaid_items').update({ last_error: message }).eq('item_id', item.item_id).eq('user_id', userId)
    throw error
  }

  const categories = await categoryIds(db, userId)
  const removedIds = new Set(changes.removed)
  const lookupIds = [...changes.added, ...changes.modified].flatMap((t) => [t.transaction_id, t.pending_transaction_id ?? '']).filter(Boolean)
  const existing = await existingRows(db, userId, lookupIds)

  const inserts: (MappedTransaction & { id: string; user_id: string })[] = []
  const updates: { id: string; fields: Partial<MappedTransaction> }[] = []

  for (const tx of [...changes.added, ...changes.modified]) {
    const mapped = mapPlaidTransaction(tx, categories)
    if ('skip' in mapped) continue
    // Only bank facts are refreshed; the person's category, name and note stay as they set them.
    const bankFacts = { type: mapped.type, amount_cents: mapped.amount_cents, date: mapped.date }
    const ownId = existing.get(tx.transaction_id)
    const pendingId = tx.pending_transaction_id ? existing.get(tx.pending_transaction_id) : undefined
    if (ownId) {
      updates.push({ id: ownId, fields: bankFacts })
    } else if (pendingId && tx.pending_transaction_id) {
      // A pending purchase has posted: keep the same row (and any edits), now with the posted id.
      updates.push({ id: pendingId, fields: { ...bankFacts, plaid_transaction_id: tx.transaction_id } })
      removedIds.delete(tx.pending_transaction_id)
      existing.set(tx.transaction_id, pendingId)
    } else {
      inserts.push({ ...mapped, id: randomUUID(), user_id: userId })
      existing.set(tx.transaction_id, '')
    }
  }

  for (const rows of chunks(inserts, 500)) {
    // The unique (user_id, plaid_transaction_id) rule means a retry never adds a duplicate.
    check(await db.from('transactions').upsert(rows, { onConflict: 'user_id,plaid_transaction_id', ignoreDuplicates: true }), 'add bank transactions')
  }
  for (const { id, fields } of updates) {
    check(await db.from('transactions').update(fields).eq('user_id', userId).eq('id', id), 'update bank transaction')
  }
  let removed = 0
  for (const ids of chunks([...removedIds], 100)) {
    const rows = check(
      await db.from('transactions').delete().eq('user_id', userId).in('plaid_transaction_id', ids).select('id'),
      'remove bank transactions',
    ) as unknown[]
    removed += rows.length
  }

  // Saved last, so a failure above means the same changes come again next time.
  check(
    await db
      .from('plaid_items')
      .update({ cursor: changes.cursor, last_synced_at: new Date().toISOString(), last_error: null })
      .eq('item_id', item.item_id)
      .eq('user_id', userId),
    'save sync position',
  )

  return {
    added: inserts.length,
    updated: updates.length,
    removed,
    ready: changes.cursor !== null && changes.status !== 'NOT_READY',
  }
}
