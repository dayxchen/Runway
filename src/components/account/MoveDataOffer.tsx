import { useState } from 'react'
import { useAccount } from '../../hooks/useAccount'
import { shouldOfferMove } from '../../lib/moveData'
import { MoveDataDialog } from './MoveDataDialog'

/** On an account's first sign-in on this device, offers to bring this device's data along. */
export function MoveDataOffer() {
  const account = useAccount()
  const [checkedFor, setCheckedFor] = useState<string | null>(null)
  const [open, setOpen] = useState(false)

  // Checked once per account, when it signs in (adjusting state during render, per the React docs).
  const accountId = account?.id ?? null
  if (accountId !== checkedFor) {
    setCheckedFor(accountId)
    setOpen(accountId !== null && shouldOfferMove(accountId))
  }

  return <MoveDataDialog open={open} onClose={() => setOpen(false)} />
}
