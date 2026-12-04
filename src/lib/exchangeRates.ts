/*
 * Exchange rates from Frankfurter (https://frankfurter.dev): free, no API key,
 * and it allows calls straight from the browser (CORS). We use v2:
 *   GET /v2/rate/EUR/USD?date=2026-11-20 → { date, base, quote, rate }
 *   GET /v2/currencies → [{ iso_code, name, type, … }]
 * Errors come back as { status, message } with 404 (no data) or 422 (bad code).
 */
import { COMMON_CURRENCIES, HOME_CURRENCY } from './currency'
import { todayISO } from './dates'

const API = 'https://api.frankfurter.dev/v2'
const TIMEOUT_MS = 8000

export interface ExchangeRate {
  /** US dollars per 1 unit of the other currency. */
  rate: number
  /** The day the rate is from. */
  date: string
}

export class ExchangeRateError extends Error {}

// Rates for past days don't change, so one request per currency and day is enough.
const rateCache = new Map<string, Promise<ExchangeRate>>()

async function getJSON(url: string): Promise<unknown> {
  let response: Response
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  } catch {
    throw new ExchangeRateError(
      navigator.onLine === false ? "You're offline, so we can't get the rate." : "The exchange rate service isn't answering.",
    )
  }
  if (response.status === 404 || response.status === 422) {
    throw new ExchangeRateError("We couldn't find a rate for this currency and date.")
  }
  if (!response.ok) throw new ExchangeRateError("The exchange rate service isn't answering.")
  return response.json()
}

/**
 * The rate to turn `currency` into US dollars on `date`.
 * Today's and future dates use the latest rate (a future day has none yet,
 * and Frankfurter's "today" is in UTC, which can be behind ours).
 */
export function getUsdRate(currency: string, date: string): Promise<ExchangeRate> {
  const day = date < todayISO() ? date : 'latest'
  const key = `${currency}:${day}`
  let request = rateCache.get(key)
  if (!request) {
    const url = `${API}/rate/${encodeURIComponent(currency)}/${HOME_CURRENCY}${day === 'latest' ? '' : `?date=${day}`}`
    request = getJSON(url).then((body) => {
      const { rate, date: rateDate } = (body ?? {}) as { rate?: unknown; date?: unknown }
      if (typeof rate !== 'number' || !(rate > 0) || typeof rateDate !== 'string') {
        throw new ExchangeRateError('The exchange rate service sent something unexpected.')
      }
      return { rate, date: rateDate }
    })
    rateCache.set(key, request)
    // Don't keep failures: the next try should ask again.
    request.catch(() => rateCache.delete(key))
  }
  return request
}

export interface CurrencyList {
  codes: string[]
  /** True when we fell back to the built-in list of common currencies. */
  partial: boolean
}

let currencyRequest: Promise<CurrencyList> | undefined

/** Every currency Frankfurter has rates for. Never fails: falls back to common ones. */
export function listCurrencies(): Promise<CurrencyList> {
  currencyRequest ??= getJSON(`${API}/currencies`)
    .then((body) => {
      if (!Array.isArray(body)) throw new ExchangeRateError('Unexpected currency list.')
      const codes = (body as { iso_code?: unknown; type?: unknown }[])
        .filter((c) => c.type === 'currency' && typeof c.iso_code === 'string')
        .map((c) => c.iso_code as string)
      if (!codes.includes(HOME_CURRENCY)) codes.unshift(HOME_CURRENCY)
      return { codes, partial: false }
    })
    .catch(() => {
      currencyRequest = undefined // try again next time the picker opens
      return { codes: COMMON_CURRENCIES, partial: true }
    })
  return currencyRequest
}
