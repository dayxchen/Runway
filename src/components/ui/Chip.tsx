import type { ButtonHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

/**
 * - choice: category picker on a white screen. Paper chip, marigold when selected.
 * - filter: list filters on a paper screen. White chip, ink when selected.
 */
type Variant = 'choice' | 'filter'

interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean
  variant?: Variant
}

const styles: Record<Variant, { base: string; on: string; off: string }> = {
  choice: {
    base: 'py-2.25',
    on: 'bg-marigold text-on-marigold font-semibold',
    off: 'bg-paper text-ink font-medium hover:bg-line',
  },
  filter: {
    base: 'py-2',
    on: 'bg-ink text-surface font-medium',
    off: 'bg-surface text-ink font-medium hover:bg-line',
  },
}

/**
 * Pill toggle. Announces its state with aria-pressed by default; pass
 * role="radio" for single-choice groups and it uses aria-checked instead.
 */
export function Chip({ selected = false, variant = 'choice', className, role, type = 'button', ...rest }: ChipProps) {
  const style = styles[variant]
  const stateProp = role === 'radio' ? { 'aria-checked': selected } : { 'aria-pressed': selected }

  return (
    <button
      type={type}
      role={role}
      {...stateProp}
      className={cn(
        'relative shrink-0 rounded-full px-3.5 text-label whitespace-nowrap',
        'transition-[background-color,color,scale] duration-150 motion-safe:active:scale-[0.97]',
        // Invisible 4px extension so 34–36px chips still give a 44px tap target.
        'after:absolute after:inset-x-0 after:-inset-y-1 after:content-[""]',
        style.base,
        selected ? style.on : style.off,
        className,
      )}
      {...rest}
    />
  )
}
