import { PlaidClient, PlaidEnvironment, PlaidError } from 'plaid'
import { serverEnv } from './env.js'
import { ApiError } from './http.js'

let client: PlaidClient | undefined

/** Plaid, always in Sandbox. */
export function plaid(): PlaidClient {
  if (!client) {
    const env = serverEnv()
    client = new PlaidClient({
      environment: PlaidEnvironment.Sandbox,
      clientId: env.plaidClientId,
      secret: env.plaidSecret,
      timeoutInSeconds: 30,
      maxRetries: 1,
    })
  }
  return client
}

/** Plaid's error code (e.g. "ITEM_LOGIN_REQUIRED"), if this is a Plaid error. */
export function plaidErrorCode(error: unknown): string | undefined {
  if (!(error instanceof PlaidError)) return undefined
  const body = error.body as { error_code?: unknown } | undefined
  return typeof body?.error_code === 'string' ? body.error_code : undefined
}

/** A message people can act on, for errors from Plaid. */
export function plaidFailure(error: unknown): ApiError {
  const code = plaidErrorCode(error)
  if (code) console.warn('Plaid error', code, error instanceof PlaidError ? error.requestId : '')
  else console.error(error)
  switch (code) {
    case 'ITEM_LOGIN_REQUIRED':
    case 'PENDING_EXPIRATION':
    case 'SANDBOX_ITEM_EXPIRED':
      return new ApiError(409, 'reconnect', 'Your bank needs you to connect again. Disconnect it in Settings, then connect it again.')
    case 'INVALID_API_KEYS':
    case 'INVALID_CLIENT_ID':
    case 'INVALID_SECRET':
      return new ApiError(503, 'not_configured', "The server's Plaid keys aren't right. Check PLAID_CLIENT_ID and PLAID_SECRET.")
    case 'INVALID_PUBLIC_TOKEN':
      return new ApiError(400, 'expired', 'That bank connection expired before it finished. Please connect again.')
    case 'RATE_LIMIT_EXCEEDED':
      return new ApiError(429, 'busy', 'Too many tries for now. Please wait a minute.')
    default:
      return new ApiError(502, 'bank_unavailable', "Couldn't reach your bank right now. Please try again in a minute.")
  }
}
