/*
 * CSV export of every transaction, for spreadsheets.
 * Amounts are plain decimal numbers (expenses negative) so they add up in
 * Excel / Numbers / Google Sheets; money is still turned into text from
 * integer cents, never via floats.
 */
import { minorUnitDigits } from './money'
import { transactionDomain } from './merchants'
import type { Category, Transaction } from './types'

const HEADERS = [
  'Date',
  'Type',
  'Amount (USD)',
  'Category',
  'Merchant',
  'Note',
  'Original amount',
  'Original currency',
  'Exchange rate',
  'Website',
  'Source',
] as const

/** 650 → "6.50", -1200 → "-12.00", 1500 JPY → "1500". */
function decimal(minorUnits: number, currency = 'USD'): string {
  const digits = minorUnitDigits(currency)
  const abs = Math.abs(minorUnits).toString().padStart(digits + 1, '0')
  const text = digits === 0 ? abs : `${abs.slice(0, -digits)}.${abs.slice(-digits)}`
  return minorUnits < 0 ? `-${text}` : text
}

/**
 * One CSV cell. Quotes when needed (commas, quotes, line breaks), and stops
 * text starting with = + - @ from running as a formula when the file is
 * opened in a spreadsheet ("CSV injection").
 */
function cell(value: string | number | undefined, { text = false } = {}): string {
  let s = value === undefined ? '' : String(value)
  if (text && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** Oldest first, like a bank statement. */
export function transactionsToCsv(transactions: Transaction[], categories: Category[]): string {
  const categoryName = new Map(categories.map((c) => [c.id, c.name]))
  const rows = [...transactions]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((tx) => {
      const original =
        tx.originalCurrency && tx.originalAmountCents !== undefined ? decimal(tx.originalAmountCents, tx.originalCurrency) : undefined
      return [
        cell(tx.date),
        cell(tx.type === 'income' ? 'Income' : 'Expense'),
        cell(decimal(tx.type === 'expense' ? -tx.amountCents : tx.amountCents)),
        cell(categoryName.get(tx.categoryId) ?? 'Uncategorized', { text: true }),
        cell(tx.merchant, { text: true }),
        cell(tx.note, { text: true }),
        cell(original),
        cell(original ? tx.originalCurrency : undefined),
        cell(tx.exchangeRate),
        cell(transactionDomain(tx), { text: true }),
        cell(tx.source === 'plaid' ? 'Bank' : 'Manual'),
      ].join(',')
    })
  // CRLF line endings, as the CSV standard (RFC 4180) asks.
  return [HEADERS.join(','), ...rows].join('\r\n') + '\r\n'
}

/** Starts a download in the browser. The BOM makes Excel read the file as UTF-8 (€, accents). */
export function downloadCsv(filename: string, csv: string): void {
  const url = URL.createObjectURL(new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  // Give the browser a moment to start the download before freeing the file.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
