import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/*
 * The Supabase client, or null when this copy of the app has no Supabase
 * project configured. Without one, everything is saved on the device only.
 */
function create(): SupabaseClient | null {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim()
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (!url || !key) return null

  // A secret key would give anyone full access to the database. Refuse it.
  if (key.startsWith('sb_secret_') || key.includes('service_role')) {
    console.error('VITE_SUPABASE_PUBLISHABLE_KEY is a secret key. Use the publishable key (sb_publishable_…) instead.')
    return null
  }

  return createClient(url, key, {
    auth: {
      persistSession: true, // stay signed in between visits
      autoRefreshToken: true,
      detectSessionInUrl: true, // also accept a magic link if the email template still has one
    },
  })
}

export const supabase = create()
