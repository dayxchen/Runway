import { addMonths, format, isSameYear, isToday, isValid, isYesterday, parseISO } from 'date-fns'

/*
 * Dates are stored as "YYYY-MM-DD" strings in the user's local calendar.
 * parseISO reads a date-only string as local midnight, so nothing shifts
 * across time zones.
 */

export function todayISO(): string {
  return format(new Date(), 'yyyy-MM-dd')
}

export function isISODate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && isValid(parseISO(value))
}

/** "Fri, Dec 4", with the year added when it isn't this year. */
function shortDate(date: Date): string {
  return format(date, isSameYear(date, new Date()) ? 'EEE, MMM d' : 'EEE, MMM d, yyyy')
}

/** "Fri, Dec 12" from "YYYY-MM-DD" (year added when it isn't this year). */
export function formatShortDate(iso: string): string {
  return shortDate(parseISO(iso))
}

/** Activity day headers: "Today", "Yesterday", "Mon, Nov 30". */
export function dayLabel(iso: string): string {
  const date = parseISO(iso)
  if (isToday(date)) return 'Today'
  if (isYesterday(date)) return 'Yesterday'
  return shortDate(date)
}

/** Date field: "Today, Fri, Dec 4", "Yesterday, Thu, Dec 3", "Mon, Nov 30". */
export function friendlyDate(iso: string): string {
  const date = parseISO(iso)
  if (isToday(date)) return `Today, ${shortDate(date)}`
  if (isYesterday(date)) return `Yesterday, ${shortDate(date)}`
  return shortDate(date)
}

/** "2026-12" moved by `step` months: shiftMonth("2026-12", 1) → "2027-01". */
export function shiftMonth(month: string, step: number): string {
  return format(addMonths(parseISO(`${month}-01`), step), 'yyyy-MM')
}

/** "December", or "January 2027" outside the current year. */
export function monthName(month: string): string {
  return format(parseISO(`${month}-01`), month.slice(0, 4) === todayISO().slice(0, 4) ? 'MMMM' : 'MMMM yyyy')
}
