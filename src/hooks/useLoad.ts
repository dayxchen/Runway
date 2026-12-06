import { useCallback, useEffect, useState } from 'react'

export type LoadState<T> =
  | { status: 'loading' }
  | { status: 'error'; error: Error }
  | { status: 'ready'; data: T }

/**
 * Runs an async storage read and tracks loading / error / ready.
 * Pass a stable function (a module-level storage function or a useCallback).
 */
export function useLoad<T>(load: () => Promise<T>) {
  const [state, setState] = useState<LoadState<T>>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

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
  }, [load, attempt])

  /** Start over, showing the loading state (e.g. "Try again" after an error). */
  const reload = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((n) => n + 1)
  }, [])
  /** Re-read in the background after a change, keeping what's on screen meanwhile. */
  const refresh = useCallback(() => setAttempt((n) => n + 1), [])
  return { ...state, reload, refresh } as LoadState<T> & { reload: () => void; refresh: () => void }
}
