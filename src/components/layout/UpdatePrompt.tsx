import { RefreshCw, X } from 'lucide-react'
import { useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Button } from '../ui/Button'

/** How often an open app checks for a new version. */
const CHECK_EVERY_MS = 60 * 60 * 1000

/**
 * "A new version is ready" (vite-plugin-pwa, prompt mode). The app never
 * reloads by itself, so nobody loses a half-typed entry. No Figma frame.
 */
export function UpdatePrompt() {
  const [updating, setUpdating] = useState(false)
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      // Installed apps can stay open for days: look for updates now and then.
      if (registration) setInterval(() => void registration.update().catch(() => {}), CHECK_EVERY_MS)
    },
  })

  return (
    // Polite live region: announced when it appears, without taking focus.
    <div role="status" className="pointer-events-none fixed inset-x-0 top-0 z-30 mx-auto w-full max-w-[430px] px-3 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
      {needRefresh && (
        <div data-theme="dark" className="pointer-events-auto flex items-center gap-3 rounded-sheet bg-surface py-2.5 pr-2 pl-4 text-ink shadow-lg">
          <RefreshCw aria-hidden className="size-5 shrink-0 text-marigold" />
          <p className="min-w-0 flex-1 text-label font-medium">A new version of Runway is ready.</p>
          <Button
            size="sm"
            loading={updating}
            onClick={() => {
              setUpdating(true)
              void updateServiceWorker()
            }}
          >
            Update
          </Button>
          <button
            type="button"
            onClick={() => setNeedRefresh(false)}
            aria-label="Not now"
            className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-paper hover:text-ink"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>
      )}
    </div>
  )
}
