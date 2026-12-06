import { useState } from 'react'
import { cn } from '../lib/cn'
import { logoUrl } from '../lib/merchants'
import type { CategoryTint } from '../lib/types'
import { tintClasses } from './categoryStyles'

interface MerchantTileProps {
  name: string
  tint: CategoryTint
  /** Merchant's website, e.g. "starbucks.com". Shows its logo when there is one. */
  domain?: string
  /** md: 40px (list rows). sm: 24px (inline previews). */
  size?: 'md' | 'sm'
  className?: string
}

// Some domains only have a tiny favicon, which looks blurry in the tile:
// treat anything under this size as "no logo".
const MIN_LOGO_PX = 32

// Domains with no usable logo, so other rows don't ask again and flash.
const failedDomains = new Set<string>()

const sizes = {
  md: 'size-10 rounded-tile text-[1.0625rem]',
  sm: 'size-6 rounded-md text-[0.75rem]',
}

/**
 * Rounded square for a transaction (Figma: Transaction row › Logo): the
 * merchant's logo, or their first letter on the category tint. The letter is
 * always there underneath; the logo fades in on top only once it has loaded,
 * so a slow or missing logo never shows a broken image.
 */
export function MerchantTile({ name, tint, domain, size = 'md', className }: MerchantTileProps) {
  const [loaded, setLoaded] = useState<string>()
  const [failed, setFailed] = useState<string>()

  // Array.from keeps emoji / accented letters whole.
  const initial = Array.from(name.trim())[0]?.toUpperCase() ?? '?'
  const showLogo = domain !== undefined && failed !== domain && !failedDomains.has(domain)

  function fail() {
    if (!domain) return
    failedDomains.add(domain)
    setFailed(domain)
  }

  return (
    <span
      aria-hidden
      className={cn(
        'relative flex shrink-0 items-center justify-center overflow-hidden font-display font-semibold text-ink',
        sizes[size],
        tintClasses[tint],
        className,
      )}
    >
      {initial}
      {showLogo && (
        <img
          // key: a new domain starts hidden again until it loads.
          key={domain}
          src={logoUrl(domain)}
          alt=""
          // Logos are made for white: keep the light palette in dark mode too.
          data-theme="light"
          loading="lazy"
          decoding="async"
          // Don't tell the logo service which page of the app asked.
          referrerPolicy="no-referrer"
          onLoad={(e) => (e.currentTarget.naturalWidth < MIN_LOGO_PX ? fail() : setLoaded(domain))}
          onError={fail}
          className={cn(
            'absolute inset-0 size-full bg-surface object-cover transition-opacity duration-200',
            // A hairline inside the edge, so white logos don't melt into a white row.
            'outline-1 -outline-offset-1 outline-ink/10',
            size === 'md' ? 'rounded-tile' : 'rounded-md',
            loaded === domain ? 'opacity-100' : 'opacity-0',
          )}
        />
      )}
    </span>
  )
}
