/*
 * Money helpers. Amounts are integer minor units (cents) everywhere.
 * We never divide money into a float: amounts are turned into exact decimal
 * strings ("1234.50"), and Intl.NumberFormat formats those strings directly.
 */

const MINUS = '−' // typographic minus, as in the Figma ("−$6.50")

const formatterCache = new Map<string, Intl.NumberFormat>()

function currencyFormatter(currency: string, whole: boolean): Intl.NumberFormat {
  const key = `${currency}:${whole}`
  let formatter = formatterCache.get(key)
  if (!formatter) {
    formatter = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      ...(whole && { minimumFractionDigits: 0, maximumFractionDigits: 0 }),
    })
    formatterCache.set(key, formatter)
  }
  return formatter
}

/** Number of minor-unit digits for a currency: USD 2, JPY 0, KWD 3. */
export function minorUnitDigits(currency: string): number {
  return currencyFormatter(currency, false).resolvedOptions().maximumFractionDigits ?? 2
}

/** 123456 with 2 digits → "1234.56". Exact for any integer. */
function toDecimalString(minorUnits: number, digits: number): `${number}` {
  const abs = Math.abs(minorUnits).toString().padStart(digits + 1, '0')
  if (digits === 0) return abs as `${number}`
  return `${abs.slice(0, -digits)}.${abs.slice(-digits)}` as `${number}`
}

export interface FormatOptions {
  /** Currency of the amount. Defaults to USD. */
  currency?: string
  /** Round to whole units ("$284") instead of showing cents. */
  whole?: boolean
  /** Prefix positive amounts with "+" (used for income). */
  plus?: boolean
}

/**
 * Formats integer minor units as currency.
 * formatMoney(-650) → "−$6.50", formatMoney(56000, { plus: true }) → "+$560.00"
 */
export function formatMoney(minorUnits: number, options: FormatOptions = {}): string {
  const { currency = 'USD', whole = false, plus = false } = options
  const digits = minorUnitDigits(currency)
  let abs = Math.abs(minorUnits)

  if (whole && digits > 0) {
    // Round half up to the nearest whole unit using integer math.
    const unit = 10 ** digits
    abs = Math.floor((abs + unit / 2) / unit) * unit
  }

  const text = currencyFormatter(currency, whole).format(toDecimalString(abs, digits))
  if (minorUnits < 0 && abs !== 0) return MINUS + text
  if (plus && minorUnits > 0) return '+' + text
  return text
}

/**
 * Rounds cents down to a whole dollar: 28470 → 28400, −4030 → −4100.
 * Used for "safe to spend" figures so we never show more than is really there.
 */
export function floorToDollar(cents: number): number {
  return Math.floor(cents / 100) * 100
}

/** Minor units → editable text: 650 → "6.50", 600 → "6", 0 → "". */
export function toAmountInput(minorUnits: number, currency = 'USD'): string {
  if (minorUnits <= 0) return ''
  const text = toDecimalString(minorUnits, minorUnitDigits(currency))
  return text.replace(/\.0+$/, '')
}

/**
 * Cleans amount-field input as the person types: digits and one decimal
 * point, at most `digits` decimals and 7 whole digits. A decimal comma
 * (European iOS keypads) is treated as a point.
 */
export function sanitizeAmountInput(raw: string, currency = 'USD'): string {
  const digits = minorUnitDigits(currency)
  const cleaned = raw.replace(/,/g, '.').replace(/[^\d.]/g, '')
  const [whole = '', ...rest] = cleaned.split('.')
  const wholePart = whole.replace(/^0+(?=\d)/, '').slice(0, 7)
  if (rest.length === 0 || digits === 0) return wholePart
  return `${wholePart || '0'}.${rest.join('').slice(0, digits)}`
}

/**
 * Parses what a person typed ("12", "12.5", "$1,234.56") into integer minor
 * units. Returns null for anything that isn't a valid non-negative amount.
 */
export function parseMoney(input: string, currency = 'USD'): number | null {
  const digits = minorUnitDigits(currency)
  const cleaned = input.replace(/[\s,$€£¥]/g, '')
  const pattern = digits === 0 ? /^\d+$/ : new RegExp(`^(\\d*)(?:\\.(\\d{0,${digits}}))?$`)
  const match = cleaned.match(pattern)
  if (!match || cleaned === '' || cleaned === '.') return null

  if (digits === 0) return Number.parseInt(cleaned, 10)
  const whole = match[1] || '0'
  const fraction = (match[2] ?? '').padEnd(digits, '0')
  return Number.parseInt(whole + fraction, 10)
}
