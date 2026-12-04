import {
  Banknote,
  Bus,
  Ellipsis,
  HandCoins,
  PartyPopper,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  Utensils,
  type LucideIcon,
} from 'lucide-react'
import type { CategoryIconName, CategoryTint } from '../lib/types'

// Explicit maps (not string building) so Tailwind sees every class
// and the bundle only includes the icons we use.

export const categoryIcons: Record<CategoryIconName, LucideIcon> = {
  utensils: Utensils,
  'shopping-cart': ShoppingCart,
  bus: Bus,
  'shopping-bag': ShoppingBag,
  'party-popper': PartyPopper,
  receipt: Receipt,
  ellipsis: Ellipsis,
  banknote: Banknote,
  'hand-coins': HandCoins,
}

export const tintClasses: Record<CategoryTint, string> = {
  marigold: 'bg-tint-marigold',
  green: 'bg-tint-green',
  red: 'bg-tint-red',
  blue: 'bg-tint-blue',
  violet: 'bg-tint-violet',
  teal: 'bg-tint-teal',
  neutral: 'bg-tint-neutral',
}
