/*
 * Sample data, so someone can try the app without typing in their own money.
 *
 * It lives on this device only (never in an account) and is marked with a
 * flag, so the app can say it's sample data, offer to clear it, and never
 * offer to move it into an account.
 *
 * Built from today's date: about three months of history ending today, a
 * paycheck every two weeks, a few monthly bills, and everyday spending.
 */
import { addDays, addMonths, format, parseISO, startOfMonth } from 'date-fns'
import { DEFAULT_CATEGORIES } from './categories'
import { convertToUsdCents } from './currency'
import { clearLocalData, LOCAL_KEYS, readKey, writeKey, type LocalSnapshot } from './localBackend'
import { newId } from './id'
import { nextOccurrenceAfter, occurrencesBetween } from './schedule'
import type { Budget, Frequency, Recurring, Transaction } from './types'

const iso = (date: Date) => format(date, 'yyyy-MM-dd')

/** Repeatable "random" numbers (mulberry32): the same day always gives the same demo, and tests are stable. */
function seeded(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface RepeatingItem {
  type: Recurring['type']
  merchant: string
  categoryId: string
  amountCents: number
  frequency: Frequency
  /** The first date it was due, on or after the start of the history. */
  firstDate: string
}

/**
 * Everyday spending, shaped like real habits: coffee most weekdays,
 * groceries every few days, takeout at the end of the week. `chance` is the
 * odds of it happening on a day (0 to 1), given the weekday (0 = Sunday) and
 * how many days into the history it is.
 */
const HABITS: { chance: (weekday: number, day: number) => number; categoryId: string; merchants: string[]; min: number; max: number }[] = [
  { chance: (w) => (w >= 1 && w <= 5 ? 0.8 : 0.15), categoryId: 'food', merchants: ['Starbucks', 'Blue Bottle Coffee', "Peet's Coffee"], min: 425, max: 745 },
  { chance: (w) => (w >= 1 && w <= 5 ? 0.35 : 0.1), categoryId: 'food', merchants: ['Chipotle', 'Sweetgreen', 'Panera Bread', 'Shake Shack'], min: 1150, max: 1790 },
  { chance: (w) => (w === 5 || w === 6 ? 0.6 : 0.06), categoryId: 'food', merchants: ['DoorDash', 'Uber Eats', 'Pizza Hut'], min: 2400, max: 5200 },
  { chance: (_w, d) => (d % 5 === 2 ? 1 : 0), categoryId: 'groceries', merchants: ["Trader Joe's", "Trader Joe's", 'Whole Foods', 'Safeway'], min: 4200, max: 9800 },
  { chance: () => 0.18, categoryId: 'transport', merchants: ['Uber', 'Lyft', 'BART'], min: 650, max: 2700 },
  { chance: (_w, d) => (d % 10 === 6 ? 1 : 0), categoryId: 'transport', merchants: ['Shell', 'Chevron'], min: 3800, max: 5600 },
  { chance: () => 0.12, categoryId: 'shopping', merchants: ['Target', 'Amazon', 'Uniqlo', 'CVS'], min: 1500, max: 7800 },
  { chance: (w) => (w === 0 || w === 6 ? 0.3 : 0.05), categoryId: 'fun', merchants: ['AMC Theatres', 'Eventbrite', 'Steam'], min: 1400, max: 5400 },
]

/** About three months of believable data, ending today. Pure: the same `today` gives the same amounts and dates. */
export function buildDemoData(today: string): LocalSnapshot {
  const random = seeded(20261205)
  const pick = <T,>(items: T[]) => items[Math.floor(random() * items.length)]
  const cents = (min: number, max: number) => Math.round(min + random() * (max - min))

  const thisMonth = startOfMonth(parseISO(today))
  const start = addMonths(thisMonth, -2) // history starts on the 1st, two months back
  const startISO = iso(start)
  const dayOf = (monthStart: Date, day: number) => iso(addDays(monthStart, day - 1))

  // Paid every two weeks, with a payday on the 1st of this month, so this
  // month always has income and the main number reads well on any day.
  let firstPayday = thisMonth
  while (addDays(firstPayday, -14) >= start) firstPayday = addDays(firstPayday, -14)

  const repeating: RepeatingItem[] = [
    { type: 'income', merchant: 'Northwind Studio', categoryId: 'paycheck', amountCents: 240000, frequency: 'biweekly', firstDate: iso(firstPayday) },
    { type: 'expense', merchant: 'Parkside Apartments', categoryId: 'bills', amountCents: 125000, frequency: 'monthly', firstDate: dayOf(start, 1) },
    { type: 'expense', merchant: 'Planet Fitness', categoryId: 'fun', amountCents: 2499, frequency: 'monthly', firstDate: dayOf(start, 8) },
    { type: 'expense', merchant: 'Verizon', categoryId: 'bills', amountCents: 6500, frequency: 'monthly', firstDate: dayOf(start, 12) },
    { type: 'expense', merchant: 'Xfinity', categoryId: 'bills', amountCents: 5999, frequency: 'monthly', firstDate: dayOf(start, 18) },
    { type: 'expense', merchant: 'Spotify', categoryId: 'fun', amountCents: 1199, frequency: 'monthly', firstDate: dayOf(start, 22) },
  ]

  // Transactions are kept in the order they happened (that breaks same-day ties).
  const transactions: Transaction[] = []
  const add = (tx: Omit<Transaction, 'id' | 'source'>) => transactions.push({ ...tx, id: newId(), source: 'manual' })

  const recurring: Recurring[] = repeating.map((item) => ({
    id: newId(),
    type: item.type,
    amountCents: item.amountCents,
    categoryId: item.categoryId,
    merchant: item.merchant,
    frequency: item.frequency,
    startDate: item.firstDate,
    nextDate: nextOccurrenceAfter(item.firstDate, item.frequency, today),
  }))
  const dueOn = new Map<string, Recurring[]>()
  for (const item of recurring) {
    for (const date of occurrencesBetween(item.startDate!, item.frequency, startISO, iso(addDays(parseISO(today), 1)))) {
      dueOn.set(date, [...(dueOn.get(date) ?? []), item])
    }
  }

  // A long weekend in Paris about seven weeks ago, to show other currencies.
  const tripStart = iso(addDays(parseISO(today), -50))
  const EUR_RATE = 1.0842
  const trip = [
    { day: 0, merchant: 'Café de Flore', categoryId: 'food', eur: 1480 },
    { day: 1, merchant: "Musée d'Orsay", categoryId: 'fun', eur: 1600 },
    { day: 1, merchant: 'Monoprix', categoryId: 'groceries', eur: 2340 },
    { day: 2, merchant: 'Le Comptoir', categoryId: 'food', eur: 4250 },
  ]

  for (let date = start, index = 0; iso(date) <= today; date = addDays(date, 1), index++) {
    const day = iso(date)

    for (const item of dueOn.get(day) ?? []) {
      add({ type: item.type, amountCents: item.amountCents, categoryId: item.categoryId, merchant: item.merchant, date: day, recurringId: item.id })
    }

    const away = day >= tripStart && day <= iso(addDays(parseISO(tripStart), 2))
    if (away) {
      for (const spend of trip.filter((t) => iso(addDays(parseISO(tripStart), t.day)) === day)) {
        add({
          type: 'expense',
          amountCents: convertToUsdCents(spend.eur, 'EUR', EUR_RATE) ?? spend.eur,
          originalAmountCents: spend.eur,
          originalCurrency: 'EUR',
          exchangeRate: EUR_RATE,
          categoryId: spend.categoryId,
          merchant: spend.merchant,
          date: day,
          note: day === tripStart ? 'Long weekend in Paris' : undefined,
        })
      }
      continue
    }

    for (const habit of HABITS) {
      // Draw every time, so skipping a weekend doesn't shift the amounts that follow.
      const roll = random()
      const merchant = pick(habit.merchants)
      const amountCents = cents(habit.min, habit.max)
      if (roll < habit.chance(date.getDay(), index)) {
        add({ type: 'expense', amountCents, categoryId: habit.categoryId, merchant, date: day })
      }
    }
  }

  // A friend paying back their share of concert tickets.
  const payback = iso(addDays(parseISO(today), -20))
  if (payback >= startISO) {
    const index = transactions.findIndex((t) => t.date > payback)
    const tx: Transaction = {
      id: newId(),
      type: 'income',
      amountCents: 4500,
      categoryId: 'other-income',
      merchant: 'Venmo',
      note: 'Sam, for the concert tickets',
      date: payback,
      source: 'manual',
    }
    transactions.splice(index === -1 ? transactions.length : index, 0, tx)
  }

  const budgetMonth = format(start, 'yyyy-MM')
  const budget = (categoryId: string, fields: Pick<Budget, 'limitCents' | 'percentOfIncome'>): Budget => ({ id: newId(), categoryId, month: budgetMonth, ...fields })

  return {
    categories: DEFAULT_CATEGORIES,
    transactions,
    recurring,
    budgets: [
      budget('food', { limitCents: 45000 }),
      budget('groceries', { limitCents: 45000 }),
      budget('transport', { limitCents: 25000 }),
      budget('shopping', { limitCents: 20000 }),
      budget('fun', { limitCents: 0, percentOfIncome: 4 }),
    ],
    settings: { paydayFrequency: 'biweekly', nextPayday: nextOccurrenceAfter(iso(firstPayday), 'biweekly', today) },
  }
}

/** True while this device is showing sample data. */
export function isDemoActive(): boolean {
  try {
    return readKey<boolean>(LOCAL_KEYS.demo) === true
  } catch {
    return false
  }
}

/** Replaces this device's data with sample data. */
export function startDemo(today: string): void {
  const data = buildDemoData(today)
  clearLocalData()
  writeKey(LOCAL_KEYS.categories, data.categories)
  writeKey(LOCAL_KEYS.transactions, data.transactions)
  writeKey(LOCAL_KEYS.recurring, data.recurring)
  writeKey(LOCAL_KEYS.budgets, data.budgets)
  writeKey(LOCAL_KEYS.settings, data.settings)
  writeKey(LOCAL_KEYS.demo, true)
}

/** Removes the sample data, and anything added while trying it. Appearance is kept. */
export function endDemo(): void {
  clearLocalData()
}
