import { Globe } from 'lucide-react'
import { useState, type Ref } from 'react'
import { normalizeDomain } from '../../lib/merchants'
import type { CategoryTint } from '../../lib/types'
import { MerchantTile } from '../MerchantTile'
import { Field } from '../ui/Field'
import { TextButton } from '../ui/TextButton'

interface MerchantWebsiteProps {
  merchant: string
  tint: CategoryTint
  /** The website as typed (or filled in for a known merchant). */
  value: string
  onChange: (value: string) => void
  error?: string
  inputRef?: Ref<HTMLInputElement>
}

/**
 * One quiet line under "Where": "Logo from starbucks.com · Change", or a link
 * to add a website. Opens into a field only when asked, so the form keeps the
 * Figma layout for the usual case.
 */
export function MerchantWebsite({ merchant, tint, value, onChange, error, inputRef }: MerchantWebsiteProps) {
  const [editing, setEditing] = useState(false)
  const domain = normalizeDomain(value)

  if (!merchant.trim()) return null

  if (editing || error) {
    return (
      <Field
        ref={inputRef}
        label="Website"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        // Close again once it's empty or valid, tidied to the bare domain.
        onBlur={() => {
          if (domain) onChange(domain)
          if (domain || !value.trim()) setEditing(false)
        }}
        // Enter closes the field rather than submitting the whole form.
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          e.preventDefault()
          e.currentTarget.blur()
        }}
        autoFocus={editing || Boolean(error)}
        placeholder="starbucks.com"
        inputMode="url"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        autoComplete="off"
        maxLength={120}
        hint="Only used to show the shop's logo."
        error={error}
      />
    )
  }

  return (
    <p className="flex min-w-0 items-center gap-2 text-caption text-muted">
      {domain ? (
        <>
          <MerchantTile name={merchant} tint={tint} domain={domain} size="sm" />
          <span className="min-w-0 truncate">Logo from {domain}</span>
          <span aria-hidden>·</span>
          <TextButton label="Change website" onClick={() => setEditing(true)}>
            Change
          </TextButton>
        </>
      ) : (
        <>
          <Globe aria-hidden className="size-4 shrink-0" />
          <TextButton onClick={() => setEditing(true)}>Add a website for the logo</TextButton>
        </>
      )}
    </p>
  )
}
