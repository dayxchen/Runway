import type { ButtonHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

interface TextButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Spoken name when the visible text needs context ("Change" → "Change website"). */
  label?: string
}

/** Small underlined inline action, e.g. "Change" or "try again". Tap area is padded to ~44px. */
export function TextButton({ label, className, type = 'button', ...rest }: TextButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      className={cn(
        'relative inline-flex items-center gap-1 font-semibold text-ink underline decoration-line decoration-2 underline-offset-4 hover:decoration-ink',
        "after:absolute after:-inset-x-1 after:-inset-y-3 after:content-['']",
        className,
      )}
      {...rest}
    />
  )
}
