import type { LucideIcon } from 'lucide-react'
import type { ButtonHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon
  /** Required: icon-only buttons need a spoken name. */
  label: string
}

/** Round 40px icon button (Figma: Close / Back). Hit area is extended to 44px. */
export function IconButton({ icon: Icon, label, className, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      className={cn(
        'relative inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-paper text-ink',
        'transition-[background-color,scale] duration-150 hover:bg-line motion-safe:active:scale-95',
        'after:absolute after:-inset-0.5 after:content-[""]',
        className,
      )}
      {...rest}
    >
      <Icon aria-hidden className="size-6" />
    </button>
  )
}
