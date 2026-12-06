import { Sparkles } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { clearSampleData } from '../../lib/storage'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { IconTile } from '../ui/IconTile'
import { Sheet } from '../ui/Sheet'
import { TextButton } from '../ui/TextButton'

interface SampleDataNoticeProps {
  /** Move focus here when it first appears (right after sample data is added). */
  autoFocus?: boolean
  onCleared: () => void
}

/** Says the dashboard is showing sample data, and offers a fresh start. No Figma frame: built from Sheet and IconTile. */
export function SampleDataNotice({ autoFocus = false, onCleared }: SampleDataNoticeProps) {
  const id = useId()
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string>()

  useEffect(() => {
    if (autoFocus) titleRef.current?.focus()
  }, [autoFocus])

  function handleClear() {
    try {
      clearSampleData()
      setConfirming(false)
      onCleared()
    } catch (err) {
      setConfirming(false)
      setError(err instanceof Error ? err.message : "Couldn't remove the sample data. Please try again.")
    }
  }

  return (
    <Sheet as="section" aria-labelledby={`${id}-title`} className="flex-row items-start gap-3 py-3.5">
      <IconTile icon={Sparkles} />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <h2 id={`${id}-title`} ref={titleRef} tabIndex={-1} className="text-body font-semibold text-ink outline-none">
          This is sample data
        </h2>
        <p className="text-caption text-muted">Look around and change anything. Start fresh when you're ready to add your own.</p>
        {error && (
          <p role="alert" className="text-caption font-medium text-over">
            {error}
          </p>
        )}
        <TextButton onClick={() => setConfirming(true)} aria-haspopup="dialog" className="mt-2 text-label">
          Start fresh
        </TextButton>
      </div>
      <ConfirmDialog
        open={confirming}
        title="Remove the sample data?"
        body="This clears the sample data and anything you've added while trying it, from this device."
        confirmLabel="Remove sample data"
        onConfirm={handleClear}
        onCancel={() => setConfirming(false)}
      />
    </Sheet>
  )
}
