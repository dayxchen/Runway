import { Link } from 'react-router'
import { cn } from '../lib/cn'
import { transactionDomain } from '../lib/merchants'
import { formatMoney } from '../lib/money'
import { signedCents, transactionDetail, transactionTitle } from '../lib/transactions'
import type { Category, Transaction } from '../lib/types'
import { MerchantTile } from './MerchantTile'

interface TransactionRowProps {
  transaction: Transaction
  /** Missing if the category was deleted; the row still renders. */
  category?: Category
  /** Makes the whole row a link, e.g. to the edit screen. */
  to?: string
}

/** One transaction: tile, title + detail, signed amount (Figma: Transaction row). */
export function TransactionRow({ transaction, category, to }: TransactionRowProps) {
  const title = transactionTitle(transaction, category)
  const isIncome = transaction.type === 'income'

  const content = (
    <>
      <MerchantTile name={title} tint={category?.color ?? 'neutral'} domain={transactionDomain(transaction)} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-body font-semibold text-ink">{title}</span>
        <span className="truncate text-caption text-muted">{transactionDetail(transaction, category)}</span>
      </span>
      <span className={cn('shrink-0 text-right font-display text-button leading-normal font-semibold', isIncome ? 'text-income' : 'text-ink')}>
        {formatMoney(signedCents(transaction), { plus: true })}
      </span>
    </>
  )

  // -mx-2/px-2 gives hover and focus states a little breathing room.
  const layout = '-mx-2 flex items-center gap-3 rounded-tile px-2 py-2.5 text-left'

  if (!to) return <div className={layout}>{content}</div>

  return (
    <Link to={to} className={cn(layout, 'transition-colors hover:bg-paper/70 active:bg-paper')}>
      {content}
    </Link>
  )
}
