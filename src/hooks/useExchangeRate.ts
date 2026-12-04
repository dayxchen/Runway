import { useEffect, useState } from 'react'
import { HOME_CURRENCY } from '../lib/currency'
import { getUsdRate, type ExchangeRate } from '../lib/exchangeRates'

export type RateState =
  | { status: 'none' } // already in US dollars
  | { status: 'loading' }
  | { status: 'ready'; rate: number; date: string; saved: boolean }
  | { status: 'error'; message: string }

interface SavedRate {
  currency: string
  date: string
  rate: number
}

/**
 * The USD rate for `currency` on `date`. When editing, pass the rate the
 * transaction was saved with: it's reused while the currency and date are
 * unchanged, so opening and saving an old expense never changes its amount.
 */
export function useExchangeRate(currency: string, date: string, saved?: SavedRate): RateState & { retry: () => void } {
  const [attempt, setAttempt] = useState(0)
  // The result is tagged with what it was for, so a stale one reads as "loading".
  const [result, setResult] = useState<{ key: string; state: RateState }>()

  const key = `${currency}:${date}:${attempt}`
  const useSaved = saved !== undefined && saved.currency === currency && saved.date === date
  const skip = currency === HOME_CURRENCY || useSaved

  useEffect(() => {
    if (skip) return
    let cancelled = false
    const [code, day] = key.split(':')
    getUsdRate(code, day).then(
      (rate: ExchangeRate) => !cancelled && setResult({ key, state: { status: 'ready', ...rate, saved: false } }),
      (error: unknown) =>
        !cancelled &&
        setResult({ key, state: { status: 'error', message: error instanceof Error ? error.message : "Couldn't get the rate." } }),
    )
    return () => {
      cancelled = true
    }
  }, [key, skip])

  const retry = () => setAttempt((n) => n + 1)
  if (currency === HOME_CURRENCY) return { status: 'none', retry }
  if (useSaved) return { status: 'ready', rate: saved.rate, date: saved.date, saved: true, retry }
  if (result?.key !== key) return { status: 'loading', retry }
  return { ...result.state, retry }
}
