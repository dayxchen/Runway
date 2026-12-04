/**
 * Random id for new records. crypto.randomUUID only exists on HTTPS and
 * localhost, so fall back to getRandomValues (available everywhere) when the
 * dev server is opened on a phone over the local network.
 */
export function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}
