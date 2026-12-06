/*
 * Who's signed in. Sign-in is by a 6-digit code sent by email: no password,
 * and unlike a magic link it works inside an installed iPhone app (links
 * open in Safari, which has its own separate storage).
 */
import { isAuthApiError, isAuthRetryableFetchError, type AuthError, type Session } from '@supabase/supabase-js'
import { supabase } from './supabase'

export interface Account {
  id: string
  email: string
}

interface AuthSnapshot {
  account: Account | null
  /** Bumped when the data behind the screens changes wholesale (e.g. after moving data into the account). */
  dataVersion: number
}

/** False when this copy of the app has no Supabase project set up. */
export const accountsAvailable = supabase !== null

let snapshot: AuthSnapshot = { account: null, dataVersion: 0 }
const listeners = new Set<() => void>()

function update(next: Partial<AuthSnapshot>) {
  snapshot = { ...snapshot, ...next }
  for (const listener of listeners) listener()
}

function setSession(session: Session | null) {
  const user = session?.user
  const next = user ? { id: user.id, email: user.email ?? '' } : null
  const prev = snapshot.account
  // Token refreshes fire often; only tell React when the person changes.
  if (prev?.id === next?.id && prev?.email === next?.email) return
  update({ account: next })
}

export function subscribeAuth(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getAuthSnapshot(): AuthSnapshot {
  return snapshot
}

/** The signed-in account, or null when data lives on this device. */
export function currentAccount(): Account | null {
  return snapshot.account
}

/** Tells every screen to load its data again. */
export function reloadAllData(): void {
  update({ dataVersion: snapshot.dataVersion + 1 })
}

/**
 * Reads the saved session before the first render, so the first screen
 * loads from the right place. Then follows sign-ins and sign-outs,
 * including ones in other tabs.
 */
export async function initAuth(): Promise<void> {
  if (!supabase) return
  try {
    const { data } = await supabase.auth.getSession()
    setSession(data.session)
  } catch (error) {
    console.warn("Couldn't read the saved sign-in", error)
  }
  // Don't call other Supabase methods inside this callback (the docs warn it can deadlock).
  supabase.auth.onAuthStateChange((_event, session) => setSession(session))
}

export class AuthFailure extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'AuthFailure'
  }
}

function friendly(error: AuthError | Error): AuthFailure {
  let message = "Something went wrong signing in. Please try again."
  if (isAuthRetryableFetchError(error) || error instanceof TypeError) {
    message = "Couldn't reach the sign-in service. Check your connection and try again."
  } else if (isAuthApiError(error)) {
    switch (error.code) {
      case 'over_email_send_rate_limit':
      case 'over_request_rate_limit':
        message = 'Too many tries for now. Wait a minute, then try again.'
        break
      case 'otp_expired':
        message = "That code didn't work. It may have expired. Check it, or send a new one."
        break
      case 'email_address_invalid':
      case 'validation_failed':
        message = "That email address doesn't look right."
        break
      case 'signup_disabled':
        message = "New accounts can't be created right now."
        break
      case 'email_provider_disabled':
      case 'otp_disabled':
        message = 'Email sign-in is turned off for this app.'
        break
      default:
        if (error.status === 429) message = 'Too many tries for now. Wait a minute, then try again.'
    }
  }
  return new AuthFailure(message, { cause: error })
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function isEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim())
}

/** Emails a sign-in code. Creates the account the first time. */
export async function sendSignInCode(email: string): Promise<void> {
  if (!supabase) throw new AuthFailure('Accounts aren’t set up for this app yet.')
  try {
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } })
    if (error) throw error
  } catch (error) {
    throw friendly(error as AuthError)
  }
}

/** Checks the emailed code. On success the session is saved and everyone listening is told. */
export async function verifySignInCode(email: string, code: string): Promise<void> {
  if (!supabase) throw new AuthFailure('Accounts aren’t set up for this app yet.')
  try {
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code, type: 'email' })
    if (error) throw error
  } catch (error) {
    throw friendly(error as AuthError)
  }
}

/** Signs out on this device only; other devices stay signed in. */
export async function signOut(): Promise<void> {
  if (!supabase) return
  // With scope "local" the session is removed from this device before the
  // server is called, so signing out works offline. A failed server call only
  // means the old token isn't revoked early; it still expires on its own.
  const { error } = await supabase.auth.signOut({ scope: 'local' })
  if (error) console.warn('Sign-out request failed', error)
}
