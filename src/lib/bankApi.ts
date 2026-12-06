/*
 * Talks to our /api functions for bank connections (Plaid Sandbox). The
 * browser never sees a Plaid access token: it only gets connection names
 * and the transactions the server saved to the account.
 */
import { currentAccount } from './auth'
import { StorageError } from './storageError'
import { supabase } from './supabase'
import type { BankConnection } from './types'

export interface BankSyncResult {
  added: number
  updated: number
  removed: number
  /** False while Plaid is still gathering a new connection's first transactions. */
  ready: boolean
}

async function call<T>(path: string, init: { method: 'GET' | 'POST'; body?: unknown }): Promise<T> {
  if (!supabase || !currentAccount()) throw new StorageError('Sign in to connect a bank.')
  // getSession refreshes the sign-in token first if it has expired.
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new StorageError('Your sign-in has expired. Sign in again from Settings.')

  let response: Response
  try {
    response = await fetch(`/api/plaid/${path}`, {
      method: init.method,
      headers: { authorization: `Bearer ${token}`, ...(init.body !== undefined && { 'content-type': 'application/json' }) },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    })
  } catch (cause) {
    throw new StorageError("Couldn't reach the server. Check your connection and try again.", { cause })
  }

  const payload = (await response.json().catch(() => null)) as (T & { error?: { code?: string; message?: string } }) | null
  if (!response.ok || !payload) {
    // Plain `vite preview` and static hosts have no /api: say so plainly.
    if (response.status === 404 && !payload?.error) throw new StorageError("Bank connections aren't available on this copy of the app.")
    throw new StorageError(payload?.error?.message ?? 'Something went wrong. Please try again.', { cause: payload?.error?.code })
  }
  return payload
}

export async function createBankLinkToken(): Promise<string> {
  return (await call<{ linkToken: string }>('link-token', { method: 'POST' })).linkToken
}

/** Finishes connecting after Plaid Link succeeds, and brings in the first transactions. */
export function connectBank(publicToken: string) {
  return call<{ connection: BankConnection; sync: BankSyncResult }>('exchange', { method: 'POST', body: { publicToken } })
}

export async function listBankConnections(): Promise<BankConnection[]> {
  if (!currentAccount()) return []
  return (await call<{ connections: BankConnection[] }>('connections', { method: 'GET' })).connections
}

/** Brings in new bank transactions for one connection, or all of them. */
export function syncBanks(connectionId?: string) {
  return call<BankSyncResult & { connections: BankConnection[] }>('sync', { method: 'POST', body: { connectionId } })
}

export async function disconnectBank(connectionId: string): Promise<void> {
  await call('disconnect', { method: 'POST', body: { connectionId } })
}
