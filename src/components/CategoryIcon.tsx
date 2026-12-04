import { Ellipsis } from 'lucide-react'
import { cn } from '../lib/cn'
import type { Category } from '../lib/types'
import { categoryIcons, tintClasses } from './categoryStyles'

/** Category icon on its tinted 40px rounded square. Decorative: pair it with the name. */
export function CategoryIcon({ category, className }: { category: Category; className?: string }) {
  const Icon = categoryIcons[category.icon] ?? Ellipsis
  return (
    <span
      aria-hidden
      className={cn('flex size-10 shrink-0 items-center justify-center rounded-tile text-ink', tintClasses[category.color], className)}
    >
      <Icon className="size-5" />
    </span>
  )
}
