import { cn } from '../lib/cn'
import type { CategoryTint } from '../lib/types'
import { tintClasses } from './categoryStyles'

interface MerchantTileProps {
  name: string
  tint: CategoryTint
  className?: string
}

/**
 * 40px rounded square with the merchant's first letter on the category tint
 * (Figma: Transaction row › Logo). Phase 5 adds the real logo with this as
 * the fallback.
 */
export function MerchantTile({ name, tint, className }: MerchantTileProps) {
  // Array.from keeps emoji / accented letters whole.
  const initial = Array.from(name.trim())[0]?.toUpperCase() ?? '?'
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-tile',
        'font-display text-[17px] font-semibold text-ink',
        tintClasses[tint],
        className,
      )}
    >
      {initial}
    </span>
  )
}
