import { Mail, MailCheck, UserRound, type LucideIcon } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { FullScreenLayout } from '../components/layout/FullScreenLayout'
import { Button } from '../components/ui/Button'
import { Field } from '../components/ui/Field'
import { EmptyState, LoadingState } from '../components/ui/States'
import { TextButton } from '../components/ui/TextButton'
import { useAccount } from '../hooks/useAccount'
import { useGoBack } from '../hooks/useGoBack'
import { accountsAvailable, isEmail, sendSignInCode, verifySignInCode } from '../lib/auth'

/** Supabase lets a person ask for a new code once a minute. */
const RESEND_SECONDS = 60

/** Only same-site paths, never "//evil.example". */
function safeNext(value: string | null): string {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/settings'
}

/**
 * /sign-in (?next=/connect-bank). No Figma frame: laid out like Connect bank
 * (badge, big title, short text, actions at the bottom).
 */
export default function SignIn() {
  const account = useAccount()
  const [params] = useSearchParams()
  const goBack = useGoBack(safeNext(params.get('next')))
  const left = useRef(false)

  // Signed in (just now, or already): go back to where they came from, once.
  useEffect(() => {
    if (account && !left.current) {
      left.current = true
      goBack()
    }
  }, [account, goBack])

  if (account) {
    return (
      <FullScreenLayout documentTitle="Sign in" nav="back">
        <LoadingState label="Signing you in…" className="my-auto" />
      </FullScreenLayout>
    )
  }

  if (!accountsAvailable) {
    return (
      <FullScreenLayout documentTitle="Sign in" nav="back">
        <EmptyState
          icon={UserRound}
          title="Accounts aren't set up yet"
          level={1}
          body="This copy of the app saves everything on this device. To turn on sign-in, add a Supabase project's URL and publishable key to .env.local, then restart the app. The README explains how."
          className="my-auto"
        />
      </FullScreenLayout>
    )
  }

  return <SignInFlow onCancel={goBack} />
}

function Intro({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-4">
      <span aria-hidden className="flex size-18 items-center justify-center rounded-[24px] bg-marigold text-on-marigold">
        <Icon className="size-9" strokeWidth={1.75} />
      </span>
      <h1 className="font-display text-title font-bold text-ink">{title}</h1>
      <p className="text-lead text-muted">{children}</p>
    </div>
  )
}

function SignInFlow({ onCancel }: { onCancel: () => void }) {
  const formId = useId()
  const emailRef = useRef<HTMLInputElement>(null)
  const codeRef = useRef<HTMLInputElement>(null)

  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('') // read out by screen readers
  const [resendAt, setResendAt] = useState(0)
  const [now, setNow] = useState(() => Date.now())

  const waitSeconds = Math.max(0, Math.ceil((resendAt - now) / 1000))

  // Count down to "Send a new code".
  useEffect(() => {
    if (resendAt <= Date.now()) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [resendAt])

  async function send(kind: 'first' | 'again') {
    setBusy(true)
    setError(undefined)
    try {
      await sendSignInCode(email)
      setResendAt(Date.now() + RESEND_SECONDS * 1000)
      setNow(Date.now())
      setCode('')
      if (kind === 'first') setStep('code')
      setNotice(kind === 'first' ? `We emailed a code to ${email.trim()}.` : 'We sent a new code.')
      // After the step renders, put the cursor in the code box.
      requestAnimationFrame(() => codeRef.current?.focus())
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send the code. Please try again.")
      ;(kind === 'first' ? emailRef : codeRef).current?.focus()
    } finally {
      setBusy(false)
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy) return

    if (step === 'email') {
      if (!isEmail(email)) {
        setError('Enter your email address, like you@example.com.')
        emailRef.current?.focus()
        return
      }
      void send('first')
      return
    }

    if (!/^\d{6,10}$/.test(code)) {
      setError('Enter the 6-digit code from the email.')
      codeRef.current?.focus()
      return
    }
    setBusy(true)
    setError(undefined)
    try {
      await verifySignInCode(email, code)
      // Signed in: the page notices and goes back on its own.
    } catch (err) {
      setError(err instanceof Error ? err.message : "That code didn't work. Please try again.")
      setBusy(false)
      codeRef.current?.focus()
    }
  }

  function changeEmail() {
    setStep('email')
    setCode('')
    setError(undefined)
    setNotice('')
    requestAnimationFrame(() => emailRef.current?.focus())
  }

  return (
    <FullScreenLayout
      documentTitle="Sign in"
      nav="back"
      footer={
        <>
          <Button type="submit" form={formId} block loading={busy}>
            {step === 'email' ? 'Email me a code' : 'Sign in'}
          </Button>
          {step === 'email' && (
            <Button variant="ghost" block onClick={onCancel}>
              Not now
            </Button>
          )}
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className="flex flex-col gap-8 px-6 pt-8 pb-6">
        {step === 'email' ? (
          <>
            <Intro icon={Mail} title="Sign in to sync">
              Keep your money in sync on your phone and laptop. We'll email you a code, so there's no password to remember.
            </Intro>
            <Field
              ref={emailRef}
              label="Email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                if (error) setError(undefined)
              }}
              placeholder="you@example.com"
              autoComplete="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="send"
              hint="New here? This creates your account."
              error={error}
            />
          </>
        ) : (
          <>
            <Intro icon={MailCheck} title="Check your email">
              We sent a code to <span className="font-semibold break-all text-ink">{email.trim()}</span>. Enter it here to sign in.
            </Intro>
            <div className="flex flex-col gap-4">
              <Field
                ref={codeRef}
                label="Code"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.replace(/\D/g, '').slice(0, 10))
                  if (error) setError(undefined)
                }}
                placeholder="123456"
                inputMode="numeric"
                autoComplete="one-time-code"
                enterKeyHint="go"
                className="[&_input]:font-semibold [&_input]:tracking-[0.3em]"
                hint="It can take a minute to arrive. Check your spam folder too."
                error={error}
              />
              <div className="flex flex-wrap items-center gap-x-6 gap-y-4 text-label">
                {waitSeconds > 0 ? (
                  <span className="text-muted">Send a new code in {waitSeconds}s</span>
                ) : (
                  <TextButton onClick={() => void send('again')} disabled={busy}>
                    Send a new code
                  </TextButton>
                )}
                <TextButton onClick={changeEmail} disabled={busy}>
                  Use a different email
                </TextButton>
              </div>
            </div>
          </>
        )}
        <p role="status" className="sr-only">
          {notice}
        </p>
      </form>
    </FullScreenLayout>
  )
}
