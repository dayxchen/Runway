import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

interface LinkRowProps {
  to: string
  /** Leading 40px tile, e.g. a CategoryIcon or an icon on a tint. */
  leading?: ReactNode
  title: string
  description?: string
}

/** Tappable row inside a Sheet that navigates somewhere (Settings lists). */
export function LinkRow({ to, leading, title, description }: LinkRowProps) {
  return (
    <Link
      to={to}
      className="-mx-2 flex items-center gap-3 rounded-tile px-2 py-2.5 transition-colors hover:bg-paper/70 active:bg-paper"
    >
      {leading}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-body font-semibold text-ink">{title}</span>
        {description && <span className="truncate text-caption text-muted">{description}</span>}
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-muted" />
    </Link>
  )
}
