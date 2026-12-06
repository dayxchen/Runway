import { formatDistanceToNow, parseISO } from 'date-fns'
import { Landmark } from 'lucide-react'
import { useState } from 'react'
import { useAccount } from '../../hooks/useAccount'
import { useLoad } from '../../hooks/useLoad'
import { reloadAllData } from '../../lib/auth'
import { disconnectBank, listBankConnections, syncBanks } from '../../lib/storage'
import type { BankConnection } from '../../lib/types'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { IconTile } from '../ui/IconTile'
import { LinkRow } from '../ui/LinkRow'
import { Sheet } from '../ui/Sheet'
import { TextButton } from '../ui/TextButton'

function statusText(c: BankConnection): string {
  if (c.error) return c.error
  if (!c.lastSyncedAt) return 'Getting your transactions…'
  return `Updated ${formatDistanceToNow(parseISO(c.lastSyncedAt), { addSuffix: true })}`
}

/** Settings › Bank: connected banks, update now, disconnect, connect another. */
export function BankSetting() {
  const account = useAccount()
  if (!account) {
    return (
      <Sheet>
        <LinkRow to="/connect-bank" leading={<IconTile icon={Landmark} />} title="Connect a bank" description="Sign in first, then bring in transactions" />
      </Sheet>
    )
  }
  return <Connections />
}

function Connections() {
  const data = useLoad(listBankConnections)
  const [confirming, setConfirming] = useState<BankConnection | null>(null)
  const [busy, setBusy] = useState<'sync' | 'disconnect'>()
  const [notice, setNotice] = useState('')
  const [failed, setFailed] = useState(false)

  async function update() {
    setBusy('sync')
    setNotice('')
    setFailed(false)
    try {
      const result = await syncBanks()
      const changed = result.added + result.updated + result.removed
      setNotice(
        result.added > 0
          ? `Added ${result.added} new ${result.added === 1 ? 'transaction' : 'transactions'}.`
          : changed > 0
            ? 'Updated your bank transactions.'
            : 'Everything is up to date.',
      )
      if (changed > 0) reloadAllData()
      else data.refresh()
    } catch (error) {
      setFailed(true)
      setNotice(error instanceof Error ? error.message : "Couldn't update. Please try again.")
    } finally {
      setBusy(undefined)
    }
  }

  async function disconnect() {
    if (!confirming) return
    setBusy('disconnect')
    try {
      await disconnectBank(confirming.id)
      setNotice(`${confirming.institutionName} is disconnected.`)
      setFailed(false)
      data.refresh()
    } catch (error) {
      setFailed(true)
      setNotice(error instanceof Error ? error.message : "Couldn't disconnect. Please try again.")
    } finally {
      setBusy(undefined)
      setConfirming(null)
    }
  }

  const connections = data.status === 'ready' ? data.data : []

  return (
    <div className="flex flex-col gap-2">
      <Sheet divided>
        {data.status === 'loading' && <p className="py-4 text-caption text-muted">Checking your bank connections…</p>}
        {data.status === 'error' && (
          <p className="py-4 text-caption text-muted">
            {data.error.message}{' '}
            <TextButton onClick={data.reload} className="text-caption">
              Try again
            </TextButton>
          </p>
        )}
        {connections.map((c) => (
          <div key={c.id} className="flex items-center gap-3 py-2.5">
            <IconTile icon={Landmark} />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-body font-semibold text-ink">{c.institutionName}</span>
              <span className={c.error ? 'text-caption text-over' : 'text-caption text-muted'}>{statusText(c)}</span>
            </span>
            <TextButton label={`Disconnect ${c.institutionName}`} className="shrink-0 text-label" onClick={() => setConfirming(c)}>
              Disconnect
            </TextButton>
          </div>
        ))}
        <div>
          <LinkRow
            to="/connect-bank"
            leading={<IconTile icon={Landmark} />}
            title={connections.length > 0 ? 'Connect another bank' : 'Connect a bank'}
            description="Bring in transactions automatically"
          />
        </div>
      </Sheet>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-caption text-muted">
        {connections.length > 0 && (
          <TextButton onClick={() => void update()} disabled={busy !== undefined} className="text-caption">
            {busy === 'sync' ? 'Updating…' : 'Update now'}
          </TextButton>
        )}
        <span role="status" className={failed ? 'text-over' : undefined}>
          {notice || (connections.length > 0 ? 'New bank transactions come in when you open the app.' : '')}
        </span>
      </p>

      <ConfirmDialog
        open={confirming !== null}
        title={`Disconnect ${confirming?.institutionName ?? 'this bank'}?`}
        body="New transactions will stop coming in. The ones already brought in stay in Activity."
        confirmLabel="Disconnect"
        busy={busy === 'disconnect'}
        onConfirm={() => void disconnect()}
        onCancel={() => setConfirming(null)}
      />
    </div>
  )
}
