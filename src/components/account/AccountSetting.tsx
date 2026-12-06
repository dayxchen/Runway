import { CloudUpload, LogOut, UserRound } from 'lucide-react'
import { useState } from 'react'
import { useAccount, useAuth } from '../../hooks/useAccount'
import { accountsAvailable, signOut } from '../../lib/auth'
import { describe, hasData, localDataSummary } from '../../lib/moveData'
import { LinkRow } from '../ui/LinkRow'
import { Sheet } from '../ui/Sheet'
import { IconTile } from '../ui/IconTile'
import { MoveDataDialog } from './MoveDataDialog'

/** Settings › Account: sign in, or who's signed in, sign out, and moving leftover device data. */
export function AccountSetting() {
  const account = useAccount()
  const { dataVersion } = useAuth()
  const [moving, setMoving] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [notice, setNotice] = useState('')

  // Re-read after a move (dataVersion changes) so the row disappears.
  const [checked, setChecked] = useState({ version: -1, leftover: '' })
  if (account && checked.version !== dataVersion) {
    const summary = localDataSummary()
    setChecked({ version: dataVersion, leftover: hasData(summary) ? describe(summary) : '' })
  }

  async function handleSignOut() {
    setSigningOut(true)
    await signOut()
    setSigningOut(false)
    setNotice("You're signed out. This device now shows only what's saved on it.")
  }

  if (!account) {
    return (
      <div className="flex flex-col gap-2">
        <Sheet>
          <LinkRow
            to="/sign-in"
            leading={<IconTile icon={UserRound} />}
            title="Sign in"
            description={accountsAvailable ? 'Keep your money in sync across devices' : 'Not set up on this copy of the app'}
          />
        </Sheet>
        <p role="status" className="px-1 text-caption text-muted">
          {notice || 'Right now everything is saved on this device only.'}
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <Sheet divided>
        <div className="flex items-center gap-3 py-2.5">
          <IconTile icon={UserRound} />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-body font-semibold text-ink">Signed in</span>
            <span className="truncate text-caption text-muted">{account.email}</span>
          </span>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            disabled={signingOut}
            className="-mr-2 flex min-h-11 shrink-0 items-center gap-1.5 rounded-field px-3 text-label font-semibold text-ink transition-colors hover:bg-paper disabled:opacity-60"
          >
            <LogOut aria-hidden className="size-4" />
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
        {checked.leftover && (
          <div>
            <button
              type="button"
              onClick={() => setMoving(true)}
              aria-haspopup="dialog"
              className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-tile px-2 py-2.5 text-left transition-colors hover:bg-paper/70 active:bg-paper"
            >
              <IconTile icon={CloudUpload} />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-body font-semibold text-ink">Move this device's data</span>
                <span className="text-caption text-muted">{checked.leftover} saved before you signed in</span>
              </span>
            </button>
          </div>
        )}
      </Sheet>
      <p role="status" className="px-1 text-caption text-muted">
        Your money is saved to your account, so it's the same on every device you sign in on.
      </p>
      <MoveDataDialog open={moving} onClose={() => setMoving(false)} />
    </div>
  )
}
