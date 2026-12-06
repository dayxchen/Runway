import type { SupabaseClient } from '@supabase/supabase-js'
import type { PlaidItemRow } from './bankSync.js'
import { check } from './supabaseAdmin.js'

/** What the app may know about a connection. Never includes the access token. */
export interface BankConnectionDto {
  id: string
  institutionName: string
  lastSyncedAt: string | null
  error: string | null
}

export const toDto = (row: Pick<PlaidItemRow, 'item_id' | 'institution_name' | 'last_synced_at' | 'last_error'>): BankConnectionDto => ({
  id: row.item_id,
  institutionName: row.institution_name ?? 'Your bank',
  lastSyncedAt: row.last_synced_at,
  error: row.last_error,
})

export async function userItems(db: SupabaseClient, userId: string): Promise<PlaidItemRow[]> {
  return check(
    await db.from('plaid_items').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
    'read bank connections',
  ) as PlaidItemRow[]
}
