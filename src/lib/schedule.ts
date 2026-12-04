import { addMonths, addWeeks, format, parseISO } from 'date-fns'
import type { Frequency } from './types'

/*
 * Repeating dates (paydays, recurring bills). Occurrence k is always computed
 * from the original anchor date, so monthly dates don't drift: Jan 31 →
 * Feb 28 → Mar 31, not Jan 31 → Feb 28 → Mar 28.
 */

export const FREQUENCY_LABELS: Record<Frequency, string> = {
  weekly: 'Every week',
  biweekly: 'Every 2 weeks',
  monthly: 'Every month',
}

/** The k-th occurrence after `anchor` (k = 0 is the anchor itself). */
export function occurrence(anchor: string, frequency: Frequency, k: number): string {
  const date = parseISO(anchor)
  const next = frequency === 'monthly' ? addMonths(date, k) : addWeeks(date, frequency === 'weekly' ? k : 2 * k)
  return format(next, 'yyyy-MM-dd')
}

/** Safety cap so a corrupt date can never spin forever (~20 years of weekly dates). */
const MAX_STEPS = 1000

/** First occurrence strictly after `today`. */
export function nextOccurrenceAfter(anchor: string, frequency: Frequency, today: string): string {
  for (let k = 0; k < MAX_STEPS; k++) {
    const date = occurrence(anchor, frequency, k)
    if (date > today) return date // "YYYY-MM-DD" strings compare correctly as text
  }
  return anchor
}

/** All occurrences in [from, before), starting from `anchor`. */
export function occurrencesBetween(anchor: string, frequency: Frequency, from: string, before: string): string[] {
  const dates: string[] = []
  for (let k = 0; k < MAX_STEPS; k++) {
    const date = occurrence(anchor, frequency, k)
    if (date >= before) break
    if (date >= from) dates.push(date)
  }
  return dates
}
