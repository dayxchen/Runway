/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/react" />

// Only VITE_ variables reach the browser. Never put a secret key here.
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  /** The publishable key (sb_publishable_…), safe in the browser because RLS guards every table. */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
