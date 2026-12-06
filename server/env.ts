import { ApiError } from './http.js'

/*
 * Server-only settings. These are read from the environment (Vercel project
 * settings, or .env.local in development) and never sent to the browser:
 * none of them start with VITE_.
 */
export interface ServerEnv {
  supabaseUrl: string
  supabaseSecretKey: string
  plaidClientId: string
  plaidSecret: string
}

export function serverEnv(): ServerEnv {
  const supabaseUrl = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL
  const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY
  const plaidClientId = process.env.PLAID_CLIENT_ID
  const plaidSecret = process.env.PLAID_SECRET
  const plaidEnv = (process.env.PLAID_ENV ?? 'sandbox').toLowerCase()

  if (!supabaseUrl || !supabaseSecretKey || !plaidClientId || !plaidSecret) {
    throw new ApiError(503, 'not_configured', "Bank connections aren't set up on this copy of the app yet.")
  }
  // This project only ever talks to Plaid's Sandbox (test banks, fake money).
  if (plaidEnv !== 'sandbox') {
    throw new ApiError(503, 'not_configured', 'This app only connects to Plaid Sandbox test banks.')
  }
  return { supabaseUrl, supabaseSecretKey, plaidClientId, plaidSecret }
}
