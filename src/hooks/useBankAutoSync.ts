import { useEffect } from 'react'
import { currentAccount, reloadAllData } from '../lib/auth'
import { syncBanks } from '../lib/storage'
import { useAccount } from './useAccount'

const KEY = 'sts:bank-synced-at:v1'
const EVERY_MS = 15 * 60 * 1000 // Plaid itself only checks banks a few times a day

/**
 * When the app opens (signed in), quietly brings in new bank transactions,
 * at most every 15 minutes, then refreshes the screens if anything changed.
 */
export function useBankAutoSync() {
  const account = useAccount()

  useEffect(() => {
    if (!account) return
    const key = `${KEY}:${account.id}`
    try {
      if (Date.now() - Number(localStorage.getItem(key) ?? 0) < EVERY_MS) return
      localStorage.setItem(key, String(Date.now()))
    } catch {
      return
    }
    // Not cancelled on unmount: the sync is worth finishing, and the check
    // below stops it refreshing screens for someone who has since signed out.
    syncBanks().then(
      (result) => {
        if (currentAccount()?.id !== account.id) return
        if (result.added + result.updated + result.removed > 0) reloadAllData()
      },
      (error: unknown) => console.warn('Background bank sync failed', error),
    )
  }, [account])
}
