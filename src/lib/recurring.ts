/*
 * Recurring bills and income. When the app opens, anything that has come due
 * since last time is added as a transaction, and the item moves on to its
 * next date. Safe to spend then counts the remaining ones until payday.
 */
import { addDays, format, parseISO } from 'date-fns'
import { todayISO } from './dates'
import { nextOccurrenceAfter, occurrencesBetween } from './schedule'
import { createTransaction, listRecurring, listTransactions, updateRecurring } from './storage'
import type { Recurring } from './types'

/** The date its schedule counts from (see Recurring.startDate). */
export function scheduleAnchor(item: Recurring): string {
  return item.startDate ?? item.nextDate
}

/**
 * Due dates from nextDate up to and including today, and the next date after
 * today. Nothing is due if nextDate is still in the future.
 */
export function dueOccurrences(item: Recurring, today: string): { dates: string[]; nextDate: string } {
  if (item.nextDate > today) return { dates: [], nextDate: item.nextDate }
  const anchor = scheduleAnchor(item)
  const tomorrow = format(addDays(parseISO(today), 1), 'yyyy-MM-dd')
  return {
    dates: occurrencesBetween(anchor, item.frequency, item.nextDate, tomorrow),
    nextDate: nextOccurrenceAfter(anchor, item.frequency, today),
  }
}

async function addDueRecurring(today: string): Promise<number> {
  const due = (await listRecurring()).filter((r) => r.nextDate <= today)
  if (due.length === 0) return 0

  // Never add the same bill twice for the same day (another tab may have done it).
  const existing = new Set(
    (await listTransactions()).filter((t) => t.recurringId).map((t) => `${t.recurringId}:${t.date}`),
  )
  let added = 0
  for (const item of due) {
    try {
      const { dates, nextDate } = dueOccurrences(item, today)
      for (const date of dates) {
        if (existing.has(`${item.id}:${date}`)) continue
        await createTransaction({
          type: item.type,
          amountCents: item.amountCents,
          categoryId: item.categoryId,
          merchant: item.merchant,
          date,
          recurringId: item.id,
          source: 'manual',
        })
        added++
      }
      await updateRecurring({ ...item, nextDate, startDate: scheduleAnchor(item) })
    } catch (error) {
      // One broken item shouldn't stop the app from opening.
      console.warn(`Couldn't add recurring item ${item.id}`, error)
    }
  }
  return added
}

let running: Promise<number> | undefined

/**
 * Adds every recurring item that's due. Screens call this before loading
 * transactions. Concurrent calls share one run, so nothing is added twice.
 */
export function syncRecurring(today: string = todayISO()): Promise<number> {
  running ??= addDueRecurring(today).finally(() => {
    running = undefined
  })
  return running
}
