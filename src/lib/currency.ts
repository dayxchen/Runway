/*
 * Currency helpers for amounts entered in another currency.
 * The app keeps every total in US dollars; a foreign amount is converted once,
 * when it's saved, and the original amount, currency and rate are kept with it.
 */
import { minorUnitDigits } from './money'

export const HOME_CURRENCY = 'USD'

/** Shown before the full list loads, and if it can't load. */
export const COMMON_CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'MXN', 'JPY', 'AUD', 'CHF', 'CNY', 'INR', 'BRL', 'KRW', 'SEK', 'NZD', 'SGD', 'HKD', 'THB', 'ZAR', 'DKK', 'NOK', 'PLN', 'CZK', 'TRY', 'ILS']

const displayNames = new Intl.DisplayNames(['en'], { type: 'currency' })

/** "EUR" → "Euro", "USD" → "US Dollar". Falls back to the code. */
export function currencyName(code: string): string {
  try {
    return displayNames.of(code) ?? code
  } catch {
    return code
  }
}

/** For sentences: "USD" → "US dollars", "EUR" → "euros", "JPY" → "Japanese yen". */
export function currencyPluralName(code: string): string {
  try {
    const parts = new Intl.NumberFormat('en-US', { style: 'currency', currency: code, currencyDisplay: 'name' }).formatToParts(2)
    return parts.find((part) => part.type === 'currency')?.value ?? code
  } catch {
    return code
  }
}

/** "EUR" → "€", "CAD" → "CA$", "CHF" → "CHF". Unambiguous, unlike "$" for every dollar. */
export function currencySymbol(code: string): string {
  try {
    const parts = new Intl.NumberFormat('en-US', { style: 'currency', currency: code }).formatToParts(0)
    return parts.find((part) => part.type === 'currency')?.value ?? code
  } catch {
    return code
  }
}

/**
 * A positive rate as an exact integer and a power of ten: 1.0987 → 10987n / 10^4.
 * String(rate) is the shortest text that round-trips the number, so these are
 * exactly the digits the API (or the person) gave us. Tiny rates can come out
 * in e-notation ("6e-7"), which is handled too.
 */
function rateAsScaledInteger(rate: number): { units: bigint; scale: number } | null {
  if (!Number.isFinite(rate) || rate <= 0) return null
  const [mantissa, exponent = '0'] = String(rate).toLowerCase().split('e')
  const [whole, fraction = ''] = mantissa.split('.')
  let units = BigInt(whole + fraction)
  let scale = fraction.length - Number(exponent)
  if (scale < 0) {
    units *= 10n ** BigInt(-scale)
    scale = 0
  }
  return { units, scale }
}

/**
 * Converts an amount in another currency (its minor units) to USD cents,
 * rounding half up. `rate` is US dollars per 1 unit of the other currency.
 * Uses BigInt, so there's no float rounding: €12.00 at 1.0987 → 1318 ($13.18).
 */
export function convertToUsdCents(originalMinor: number, currency: string, rate: number): number | null {
  const scaled = rateAsScaledInteger(rate)
  if (!scaled || !Number.isSafeInteger(originalMinor) || originalMinor < 0) return null
  const fromDigits = minorUnitDigits(currency)
  const toDigits = minorUnitDigits(HOME_CURRENCY)
  // cents = original / 10^fromDigits × units / 10^scale × 10^toDigits
  const numerator = BigInt(originalMinor) * scaled.units * 10n ** BigInt(toDigits)
  const denominator = 10n ** BigInt(scaled.scale + fromDigits)
  return Number((2n * numerator + denominator) / (2n * denominator))
}

const MAX_RATE_DECIMALS = 8

/** Cleans a typed rate: digits and one point (comma accepted), up to 8 decimals. */
export function sanitizeRateInput(raw: string): string {
  const cleaned = raw.replace(/,/g, '.').replace(/[^\d.]/g, '')
  const [whole = '', ...rest] = cleaned.split('.')
  const wholePart = whole.replace(/^0+(?=\d)/, '').slice(0, 6)
  if (rest.length === 0) return wholePart
  return `${wholePart || '0'}.${rest.join('').slice(0, MAX_RATE_DECIMALS)}`
}

/** "1.0987" → 1.0987. Null for anything that isn't a rate above zero. */
export function parseRate(text: string): number | null {
  if (!/^\d*\.?\d+$/.test(text.trim())) return null
  const rate = Number(text)
  return rate > 0 && Number.isFinite(rate) ? rate : null
}

/** A rate for display and editing: up to 8 significant digits, no e-notation. */
export function formatRate(rate: number): string {
  return rate.toLocaleString('en-US', { maximumSignificantDigits: 8, useGrouping: false })
}
