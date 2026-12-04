import type { HTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

interface SheetProps extends HTMLAttributes<HTMLElement> {
  /** Draw a hairline between rows (Figma: budget list). */
  divided?: boolean
  as?: 'div' | 'ul' | 'section'
}

/** White rounded container that groups rows (Figma: "Sheet"). */
export function Sheet({ divided = false, as: Tag = 'div', className, ...rest }: SheetProps) {
  return (
    <Tag
      className={cn('flex w-full flex-col rounded-sheet bg-surface px-4 py-1', divided && 'divide-y divide-line', className)}
      {...rest}
    />
  )
}
