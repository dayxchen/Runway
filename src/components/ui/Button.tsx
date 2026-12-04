import { LoaderCircle } from 'lucide-react'
import type { ButtonHTMLAttributes } from 'react'
import { Link, type LinkProps } from 'react-router'
import { cn } from '../../lib/cn'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
type Size = 'md' | 'sm'

interface StyleProps {
  variant?: Variant
  size?: Size
  /** Stretch to the full width of the container (Figma footer buttons). */
  block?: boolean
}

const variants: Record<Variant, string> = {
  primary: 'bg-ink text-surface hover:bg-ink/90',
  secondary: 'bg-paper text-ink hover:bg-line',
  ghost: 'bg-transparent text-ink hover:bg-paper',
  danger: 'bg-over-soft text-over hover:bg-over-soft/70',
}

const sizes: Record<Size, string> = {
  md: 'rounded-button px-6 py-4.25 text-button', // 56px tall, as in Figma
  sm: 'rounded-field px-4 py-2.5 text-body', // 40px tall, for inline actions
}

function buttonClasses({ variant = 'primary', size = 'md', block = false }: StyleProps, className?: string) {
  return cn(
    'inline-flex items-center justify-center gap-2 font-semibold select-none',
    'transition-[background-color,scale] duration-150 motion-safe:active:scale-[0.98]',
    'disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40',
    variants[variant],
    sizes[size],
    block && 'w-full',
    className,
  )
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, StyleProps {
  /** Shows a spinner and blocks clicks while an action runs. */
  loading?: boolean
}

export function Button({ variant, size, block, loading = false, className, children, disabled, type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses({ variant, size, block }, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && <LoaderCircle aria-hidden className="size-5 motion-safe:animate-spin" />}
      {children}
    </button>
  )
}

/** A router link that looks like a Button. Use for navigation, Button for actions. */
export function ButtonLink({ variant, size, block, className, ...rest }: LinkProps & StyleProps) {
  return <Link className={buttonClasses({ variant, size, block }, className)} {...rest} />
}
