import { useId, useRef, useState, type RefObject } from 'react'
import { currentAccount, reloadAllData } from '../../lib/auth'
import { describe, localDataSummary, moveLocalDataToAccount, rememberMoveChoice } from '../../lib/moveData'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'

interface MoveDataDialogProps {
  open: boolean
  onClose: () => void
}

/** Offers to move data saved on this device (before signing in) into the account. */
export function MoveDataDialog({ open, onClose }: MoveDataDialogProps) {
  const titleId = useId()
  const bodyId = useId()
  const [busy, setBusy] = useState(false)
  const primaryRef = useRef<HTMLButtonElement>(null)

  return (
    <Modal open={open} onClose={onClose} labelledBy={titleId} describedBy={bodyId} initialFocus={primaryRef} locked={busy}>
      {/* Remounted on each opening, so it always describes what's on the device now. */}
      {open && <MoveDataContent titleId={titleId} bodyId={bodyId} primaryRef={primaryRef} onBusy={setBusy} onClose={onClose} />}
    </Modal>
  )
}

interface ContentProps {
  titleId: string
  bodyId: string
  primaryRef: RefObject<HTMLButtonElement | null>
  onBusy: (busy: boolean) => void
  onClose: () => void
}

function MoveDataContent({ titleId, bodyId, primaryRef, onBusy, onClose }: ContentProps) {
  const [summary] = useState(localDataSummary)
  const [status, setStatus] = useState<'idle' | 'moving' | 'done' | 'error'>('idle')
  const [error, setError] = useState<string>()
  const what = describe(summary)
  const many = summary.transactions + summary.recurring + summary.budgets + summary.categories + (summary.payday ? 1 : 0) > 1

  function remember() {
    const account = currentAccount()
    if (account) rememberMoveChoice(account.id)
  }

  async function move() {
    setStatus('moving')
    setError(undefined)
    onBusy(true)
    try {
      await moveLocalDataToAccount()
      remember()
      setStatus('done')
      reloadAllData() // the screens behind now show the account's data
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't move your data. Please try again.")
      setStatus('error')
    } finally {
      onBusy(false)
    }
  }

  if (status === 'done') {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <h2 id={titleId} className="font-display text-heading font-bold">
            All moved
          </h2>
          <p id={bodyId} className="text-body text-muted">
            Your {what} {many ? 'are' : 'is'} in your account now, so you'll see {many ? 'them' : 'it'} wherever you sign in.
          </p>
        </div>
        <Button ref={primaryRef} block onClick={onClose} autoFocus>
          Done
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h2 id={titleId} className="font-display text-heading font-bold">
          Bring your data with you?
        </h2>
        <p id={bodyId} className="text-body text-muted">
          This device has {what} from before you signed in. Move {many ? 'them' : 'it'} into your account to see {many ? 'them' : 'it'} on all your
          devices. Anything already in your account stays as it is.
        </p>
      </div>
      {error && (
        <p role="alert" className="rounded-field bg-over-soft px-3.5 py-3 text-caption font-medium text-over">
          {error}
        </p>
      )}
      <div className="flex flex-col gap-2">
        <Button ref={primaryRef} block loading={status === 'moving'} onClick={() => void move()}>
          {status === 'error' ? 'Try again' : 'Move to my account'}
        </Button>
        <Button
          variant="ghost"
          block
          disabled={status === 'moving'}
          onClick={() => {
            remember()
            onClose()
          }}
        >
          Keep it on this device
        </Button>
        <p className="text-center text-caption text-muted">You can move it later in Settings.</p>
      </div>
    </div>
  )
}
