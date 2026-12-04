// Short team links (Max, 4 Dec 2026: "instead of walls of text"): the site's Worker (tools/transfer-box) keeps a team's
// state under the first 8 characters of its SHA-256 in base62, so a shared link is …/nukvah/#p/FrE654iK and the
// same team always gets the same one. The address bar keeps the full state as before (a reload needs no network);
// only the Share/Link button hands out the short form, and a short link opened is read once from the Worker.
import { TRANSFER_BOX } from '../core/library/transfer'

export const SHORT_LINK = /^#p\/([0-9A-Za-z]{8,16})$/
/** the short link's id in an address hash, if it is one */
export const shortIdOf = (hash: string): string | undefined => SHORT_LINK.exec(hash)?.[1]
export const shortUrl = (id: string, base = `${location.origin}${location.pathname}`) => `${base}#p/${id}`

/** the id the Worker keeps this encoded state under (the same state, the same id) */
export async function shorten(encoded: string, box = TRANSFER_BOX): Promise<string> {
  const r = await fetch(`${box}/l`, { method: 'POST', body: encoded, headers: { 'Content-Type': 'text/plain' }, signal: AbortSignal.timeout(6000) })
  if (!r.ok) throw new Error(`shorten: ${r.status}`)
  const { id } = (await r.json()) as { id?: string }
  if (!id || !/^[0-9A-Za-z]{8,16}$/.test(id)) throw new Error('shorten: bad id')
  return id
}

/** the encoded state a short link stands for */
export async function resolveShort(id: string, box = TRANSFER_BOX): Promise<string> {
  const r = await fetch(`${box}/l/${id}`, { signal: AbortSignal.timeout(8000) })
  if (!r.ok) throw new Error(r.status === 404 ? 'none' : `resolve: ${r.status}`)
  return r.text()
}

/** copy a link that is still being made: browsers that take a promise in a ClipboardItem keep the click's permission
 * while the Worker answers (Safari needs this); others get the text once it is there */
export async function copyPending(url: Promise<string>): Promise<void> {
  const C = (globalThis as unknown as { ClipboardItem?: typeof ClipboardItem }).ClipboardItem
  if (C && navigator.clipboard?.write) {
    try {
      await navigator.clipboard.write([new C({ 'text/plain': url.then((u) => new Blob([u], { type: 'text/plain' })) })])
      return
    } catch { /* falls back below */ }
  }
  await navigator.clipboard.writeText(await url)
}
