import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { serverEnv } from './env.js'
import { ApiError } from './http.js'

let client: SupabaseClient | undefined

/**
 * Supabase with the secret key: it skips Row Level Security, so every query
 * here must name the user it acts for. Server only.
 */
export function adminDb(): SupabaseClient {
  if (!client) {
    const env = serverEnv()
    client = createClient(env.supabaseUrl, env.supabaseSecretKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
  }
  return client
}

/** Who's calling: checks the sign-in token the app sends with Supabase Auth. */
export async function requireUser(request: Request): Promise<string> {
  const token = /^Bearer\s+(.+)$/i.exec(request.headers.get('authorization') ?? '')?.[1]
  if (!token) throw new ApiError(401, 'signed_out', 'Sign in to connect a bank.')
  const { data, error } = await adminDb().auth.getUser(token)
  if (error || !data.user) throw new ApiError(401, 'signed_out', 'Your sign-in has expired. Sign in again.')
  return data.user.id
}

/** Throws a logged, generic error for a failed database call. */
export function check<T>(result: { data: T; error: { message: string; code?: string } | null }, what: string): T {
  if (result.error) {
    console.error(`Database error (${what})`, result.error)
    throw new ApiError(500, 'database_error', "Couldn't save your bank data. Please try again.")
  }
  return result.data
}
