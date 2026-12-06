import type { LucideIcon } from 'lucide-react'

/** 40px leading tile for settings rows that aren't categories. */
export function IconTile({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-tile bg-marigold-soft text-ink">
      <Icon className="size-5" />
    </span>
  )
}
