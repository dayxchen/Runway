import { useSyncExternalStore } from 'react'
import { getAuthSnapshot, subscribeAuth } from '../lib/auth'

/** The signed-in account (null on this device only) and the data version. */
export function useAuth() {
  return useSyncExternalStore(subscribeAuth, getAuthSnapshot)
}

export function useAccount() {
  return useAuth().account
}
