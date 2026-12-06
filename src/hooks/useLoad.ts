import { useCallback, useEffect, useState } from 'react'
import { useAuth } from './useAccount'

export type LoadState<T> =
  | { status: 'loading' }
  | { status: 'error'; error: Error }
  | { status: 'ready'; data: T }

/**
 * Runs an async storage read and tracks loading / error / ready.
 * Pass a stable function (a module-level storage function or a useCallback).
 *
 * Loads again when someone signs in or out (the data now comes from
 * somewhere else) or after data is moved into the account.
 */
export function useLoad<T>(load: () => Promise<T>) {
  const [state, setState] = useState<LoadState<T>>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const { account, dataVersion } = useAuth()
  const owner = account?.id ?? 'device'
  const [loadedOwner, setLoadedOwner] = useState(owner)
  // Someone else's data (or the device's): don't show the old data while the new loads.
  // A data refresh (e.g. bank transactions arrived) re-reads quietly instead.
  if (loadedOwner !== owner) {
    setLoadedOwner(owner)
    setState({ status: 'loading' })
  }

  useEffect(() => {
    let cancelled = false // ignore results that arrive after unmount or a newer reload
    load().then(
      (data) => !cancelled && setState({ status: 'ready', data }),
      (error: unknown) =>
        !cancelled && setState({ status: 'error', error: error instanceof Error ? error : new Error(String(error)) }),
    )
    return () => {
      cancelled = true
    }
  }, [load, attempt, owner, dataVersion])

  /** Start over, showing the loading state (e.g. "Try again" after an error). */
  const reload = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((n) => n + 1)
  }, [])
  /** Re-read in the background after a change, keeping what's on screen meanwhile. */
  const refresh = useCallback(() => setAttempt((n) => n + 1), [])
  return { ...state, reload, refresh } as LoadState<T> & { reload: () => void; refresh: () => void }
}
