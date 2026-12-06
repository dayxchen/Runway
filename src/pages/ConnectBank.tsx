import { Check, Landmark, Lock, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { usePlaidLink, type PlaidLinkError, type PlaidLinkOnSuccessMetadata } from 'react-plaid-link'
import { useNavigate } from 'react-router'
import { FullScreenLayout } from '../components/layout/FullScreenLayout'
import { Button, ButtonLink } from '../components/ui/Button'
import { LoadingState } from '../components/ui/States'
import { useAccount } from '../hooks/useAccount'
import { useGoBack } from '../hooks/useGoBack'
import { reloadAllData } from '../lib/auth'
import { connectBank, createBankLinkToken, syncBanks } from '../lib/storage'

const POINTS = ["We only read transactions. We can't move money.", 'Your bank login goes to Plaid, not to us.', 'Disconnect any time in Settings.']

/** How long to keep asking for a new connection's first transactions. */
const WAIT_TRIES = 8
const WAIT_MS = 2500

type Stage =
  | { kind: 'intro' }
  | { kind: 'connecting'; bank: string; message: string }
  | { kind: 'failed'; bank: string; message: string; publicToken: string }
  | { kind: 'done'; bank: string; added: number; ready: boolean }

/** Connect a bank with Plaid Link, in Sandbox (Figma: Connect bank). */
export default function ConnectBank() {
  const account = useAccount()
  const goBack = useGoBack('/settings')
  const navigate = useNavigate()
  const [stage, setStage] = useState<Stage>({ kind: 'intro' })

  const finish = useCallback(async (publicToken: string, bank: string) => {
    setStage({ kind: 'connecting', bank, message: `Connecting to ${bank}…` })
    try {
      const { connection, sync } = await connectBank(publicToken)
      const name = connection.institutionName
      let added = sync.added
      let ready = sync.ready
      // A brand-new connection can take a few seconds before Plaid has transactions.
      for (let i = 0; !ready && i < WAIT_TRIES; i++) {
        setStage({ kind: 'connecting', bank: name, message: `Bringing in your transactions from ${name}…` })
        await new Promise((r) => setTimeout(r, WAIT_MS))
        const more = await syncBanks(connection.id).catch(() => null)
        if (more) {
          added += more.added
          ready = more.ready
        }
      }
      reloadAllData()
      setStage({ kind: 'done', bank: name, added, ready })
    } catch (error) {
      setStage({ kind: 'failed', bank, publicToken, message: error instanceof Error ? error.message : "Couldn't finish connecting. Please try again." })
    }
  }, [])

  if (stage.kind === 'connecting') {
    return (
      <FullScreenLayout documentTitle="Connect your bank" nav="back">
        <LoadingState label={stage.message} className="my-auto" />
      </FullScreenLayout>
    )
  }

  if (stage.kind === 'done') {
    const { bank, added, ready } = stage
    const body = !ready
      ? `${bank} is connected. Your transactions are on the way and will show up in a few minutes.`
      : added > 0
        ? `We brought in ${added.toLocaleString('en-US')} ${added === 1 ? 'transaction' : 'transactions'} from ${bank}. New ones show up on their own.`
        : `${bank} is connected. New transactions will show up on their own.`
    return (
      <FullScreenLayout
        documentTitle="Bank connected"
        nav="back"
        footer={
          <>
            <ButtonLink to="/activity?filter=bank" replace block>
              See bank transactions
            </ButtonLink>
            <Button variant="ghost" block onClick={goBack}>
              Done
            </Button>
          </>
        }
      >
        <Intro icon={Check} title="You're connected">
          <span role="status">{body}</span>
        </Intro>
      </FullScreenLayout>
    )
  }

  return (
    <FullScreenLayout
      documentTitle="Connect your bank"
      nav="back"
      footer={
        <>
          <TestModeNote />
          {account ? (
            <ConnectButton onSuccess={finish} retry={stage.kind === 'failed' ? stage : undefined} />
          ) : (
            <Button block onClick={() => navigate('/sign-in?next=/connect-bank')}>
              Sign in to connect
            </Button>
          )}
          <Button variant="ghost" block onClick={goBack}>
            Not now
          </Button>
        </>
      }
    >
      <Intro icon={Landmark} title="Connect your bank">
        Your transactions show up on their own, so you don't have to type them in.
      </Intro>
      <ul className="flex flex-col gap-4 px-6 pt-7 pb-6">
        {POINTS.map((point) => (
          <li key={point} className="flex items-start gap-3 text-body leading-[1.375rem] text-ink">
            <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-full bg-marigold-soft text-ink">
              <Check className="size-4" strokeWidth={2.5} />
            </span>
            {point}
          </li>
        ))}
      </ul>
      {!account && (
        <p className="px-6 pb-6 text-label text-muted">
          You'll sign in first, so the connection is kept safely with your account and works on all your devices.
        </p>
      )}
    </FullScreenLayout>
  )
}

/** Big badge, title and lead text (Figma: Bank badge, title, body). */
function Intro({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 px-6 pt-8">
      <span aria-hidden className="flex size-18 items-center justify-center rounded-[24px] bg-marigold text-on-marigold">
        <Icon className="size-9" strokeWidth={1.75} />
      </span>
      <h1 className="font-display text-title font-bold text-ink">{title}</h1>
      <p className="text-lead leading-[1.5625rem] text-muted">{children}</p>
    </div>
  )
}

function TestModeNote() {
  return (
    <p className="flex items-start gap-2.5 rounded-field bg-paper px-3.5 py-3 text-caption text-muted">
      <Lock aria-hidden className="mt-px size-4.5 shrink-0" />
      <span>
        Test mode: fake banks only. Log in with <span className="font-semibold text-ink">user_good</span> and{' '}
        <span className="font-semibold text-ink">pass_good</span>.
      </span>
    </p>
  )
}

interface ConnectButtonProps {
  onSuccess: (publicToken: string, bank: string) => void
  /** Set after the last try failed on our side, to retry without going through Plaid again. */
  retry?: { message: string; publicToken: string; bank: string }
}

/** Gets a Link token ahead of time, so tapping opens Plaid straight away. */
function ConnectButton({ onSuccess, retry }: ConnectButtonProps) {
  const [token, setToken] = useState<string | null>(null)
  const [tokenError, setTokenError] = useState<string>()
  const [linkError, setLinkError] = useState<string>()
  const [attempt, setAttempt] = useState(0)
  const [waitingToOpen, setWaitingToOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    createBankLinkToken().then(
      (t) => !cancelled && setToken(t),
      (error: unknown) => !cancelled && setTokenError(error instanceof Error ? error.message : "Couldn't start connecting. Please try again."),
    )
    return () => {
      cancelled = true
    }
  }, [attempt])

  const handleSuccess = useCallback(
    (publicToken: string | null, metadata: PlaidLinkOnSuccessMetadata) => {
      // Null only in Plaid's multi-bank mode, which we don't turn on.
      if (!publicToken) return setLinkError("The connection didn't finish. Please try again.")
      onSuccess(publicToken, metadata.institution?.name ?? 'your bank')
    },
    [onSuccess],
  )
  const handleExit = useCallback((error: PlaidLinkError | null) => {
    if (!error) return // closed on purpose: nothing to say
    setLinkError(error.display_message ?? "The connection didn't finish. Please try again.")
    // A used or expired token can't be opened again: get a fresh one.
    setToken(null)
    setAttempt((n) => n + 1)
  }, [])

  const { open, ready } = usePlaidLink({ token, onSuccess: handleSuccess, onExit: handleExit })

  // Tapped before Link had loaded: open as soon as it's ready.
  const openedRef = useRef(false)
  useEffect(() => {
    if (waitingToOpen && ready && !openedRef.current) {
      openedRef.current = true
      setWaitingToOpen(false)
      open()
    }
  }, [waitingToOpen, ready, open])

  function handleClick() {
    setLinkError(undefined)
    if (retry) return onSuccess(retry.publicToken, retry.bank)
    if (tokenError) {
      setTokenError(undefined)
      setAttempt((n) => n + 1)
    }
    if (ready) {
      open()
      return
    }
    openedRef.current = false
    setWaitingToOpen(true)
  }

  const message = retry?.message ?? linkError ?? tokenError
  return (
    <>
      {message && (
        <p role="alert" className="rounded-field bg-over-soft px-3.5 py-3 text-caption font-medium text-over">
          {message}
        </p>
      )}
      <Button block loading={waitingToOpen && !tokenError} onClick={handleClick}>
        {retry || tokenError ? 'Try again' : 'Connect bank'}
      </Button>
    </>
  )
}
