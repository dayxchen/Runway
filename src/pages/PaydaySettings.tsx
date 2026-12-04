import { useId, useState, type FormEvent } from 'react'
import { FullScreenLayout } from '../components/layout/FullScreenLayout'
import { Button } from '../components/ui/Button'
import { ChipGroup } from '../components/ui/ChipGroup'
import { DateField } from '../components/ui/DateField'
import { ErrorState, LoadingState } from '../components/ui/States'
import { useGoBack } from '../hooks/useGoBack'
import { useLoad } from '../hooks/useLoad'
import { todayISO } from '../lib/dates'
import { nextPayday } from '../lib/safeToSpend'
import { FREQUENCY_LABELS } from '../lib/schedule'
import { getSettings, saveSettings } from '../lib/storage'
import type { Frequency, Settings } from '../lib/types'

const FREQUENCY_OPTIONS = (Object.keys(FREQUENCY_LABELS) as Frequency[]).map((value) => ({ value, label: FREQUENCY_LABELS[value] }))

export default function PaydaySettings() {
  const settings = useLoad(getSettings)

  if (settings.status === 'ready') return <PaydayForm initial={settings.data} />

  return (
    <FullScreenLayout title="Payday" nav="back">
      {settings.status === 'loading' ? (
        <LoadingState className="my-auto" />
      ) : (
        <ErrorState body={settings.error.message} onRetry={settings.reload} className="my-auto" />
      )}
    </FullScreenLayout>
  )
}

function PaydayForm({ initial }: { initial: Settings | null }) {
  const goBack = useGoBack('/settings')
  const formId = useId()
  const frequencyLabelId = `${formId}-frequency`
  const today = todayISO()

  const [frequency, setFrequency] = useState<Frequency>(initial?.paydayFrequency ?? 'biweekly')
  // Start from the next real payday, so an old saved date shows rolled forward.
  const [date, setDate] = useState(() => nextPayday(initial, today).date)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError(undefined)
    try {
      await saveSettings({ paydayFrequency: frequency, nextPayday: date })
      goBack()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save. Please try again.")
      setSaving(false)
    }
  }

  return (
    <FullScreenLayout
      title="Payday"
      nav="back"
      footer={
        <>
          {error && (
            <p role="alert" className="rounded-field bg-over-soft px-3.5 py-3 text-caption font-medium text-over">
              {error}
            </p>
          )}
          <Button type="submit" form={formId} block loading={saving}>
            Save payday
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="flex flex-col gap-5.5 px-5 pt-6">
        <p className="text-lead text-muted">Your payday sets the finish line: Safe to spend is what you can spend until then.</p>

        <div className="flex flex-col gap-2.5">
          <span id={frequencyLabelId} className="text-label font-semibold text-muted">
            How often do you get paid?
          </span>
          <ChipGroup labelledBy={frequencyLabelId} options={FREQUENCY_OPTIONS} value={frequency} onChange={setFrequency} />
        </div>

        <DateField
          label="Next payday"
          value={date}
          onChange={setDate}
          min={today}
          hint="We'll move it forward on its own after each payday."
        />
      </form>
    </FullScreenLayout>
  )
}
