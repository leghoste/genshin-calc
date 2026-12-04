// Moving the library to another device (Max, 4 Dec 2026): one device seals its data with a short code and puts it in
// the site's transfer box (tools/transfer-box, a Cloudflare Worker); the other device, given the code (typed, or in
// the QR code's link), takes it out once. The box keeps it 10 minutes at most and never sees the code: the box's id
// and the key are both made from the code here (PBKDF2), the data is gzipped and sealed with AES-GCM.
//
// Codes: 8 characters from 31 that cannot be mistaken for each other (no 0/O, 1/I/L), shown as ABCD-EFGH. Typing
// is forgiving: case, spaces and dashes do not matter, and Cyrillic look-alikes (А, В, Е, К, М, Н, Р, С, Т, Х, У, З)
// count as their Latin twins, so a Russian keyboard layout does not break the code.

/** the box's address: the site's own Worker on Max's Cloudflare account, overridable at build time
 * (VITE_TRANSFER_BOX) or, for testing, in this browser (localStorage transferBox) */
export const TRANSFER_BOX: string =
  (typeof localStorage !== 'undefined' && localStorage.getItem('transferBox')) || (import.meta.env?.VITE_TRANSFER_BOX as string | undefined) || 'https://nukvah-transfer.ghoust4r.workers.dev'

export const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
export const CODE_LENGTH = 8
/** how long a box lives (the Worker's TTL) */
export const BOX_TTL = 10 * 60 * 1000
/** the Worker's size limit for one box */
export const BOX_MAX = 4 * 1024 * 1024

const LOOKALIKE: Record<string, string> = { А: 'A', В: 'B', Е: 'E', К: 'K', М: 'M', Н: 'H', Р: 'P', С: 'C', Т: 'T', Х: 'X', У: 'Y', З: '3' }

/** a new random code */
export function newCode(rand: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  let out = ''
  // rejection sampling: bytes past the last whole multiple of the alphabet are thrown away, so every letter is as likely
  const top = 256 - (256 % CODE_ALPHABET.length)
  while (out.length < CODE_LENGTH) for (const b of rand(16)) if (b < top && out.length < CODE_LENGTH) out += CODE_ALPHABET[b % CODE_ALPHABET.length]
  return out
}

/** what the reader typed as a code: the 8 characters, or null when it is not one (yet) */
export function normCode(input: string): string | null {
  const s = [...input.toUpperCase()].map((ch) => LOOKALIKE[ch] ?? ch).join('').replace(/[\s\-_.·]/g, '')
  return s.length === CODE_LENGTH && [...s].every((ch) => CODE_ALPHABET.includes(ch)) ? s : null
}

/** the typed text tidied while typing: look-alikes made Latin, a dash after the fourth character */
export function tidyCode(input: string): string {
  const s = [...input.toUpperCase()].map((ch) => LOOKALIKE[ch] ?? ch).join('').replace(/[^0-9A-Z]/g, '').slice(0, CODE_LENGTH)
  return s.length > 4 ? `${s.slice(0, 4)}-${s.slice(4)}` : s
}

export const showCode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`

/** the link a QR code carries: the site's receive screen with the code (after #, so it never reaches a server) */
export const transferLink = (code: string, base = `${location.origin}${import.meta.env?.BASE_URL ?? '/'}`) => `${base}#/transfer?c=${showCode(code)}`

/** the code in a #/transfer?c=… address, if any */
export function codeFromRoute(route: string): string | null {
  const m = /^\/transfer\b(?:\?(.*))?/.exec(route)
  if (!m) return null
  return normCode(new URLSearchParams(m[1] ?? '').get('c') ?? '') ?? ''
}

const b64url = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

/** PBKDF2 makes each guess at a code slow for anyone holding the sealed bytes; the box's id comes from the same
 * derivation, so the box cannot test codes against it faster */
const ITERATIONS = 150_000
const SALT = new TextEncoder().encode('nukvah-transfer-v1')

/** the box's id and the AES key, both from the code */
export async function keysFor(code: string): Promise<{ id: string; key: CryptoKey }> {
  if (!globalThis.crypto?.subtle) throw new TransferError('crypto')
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits'])
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: SALT, iterations: ITERATIONS }, base, 512))
  const key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt'])
  const id = b64url(await crypto.subtle.digest('SHA-256', bits.slice(32)))
  return { id, key }
}

const MAGIC = [0x4e, 0x4b, 1] // "NK", format 1
const GZIP = 1

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> {
  const out = new Response(new Blob([data as BlobPart]).stream().pipeThrough(stream))
  return new Uint8Array(await out.arrayBuffer())
}

/** JSON, gzipped when the browser can, sealed with the key: NK 1 flags iv[12] ciphertext */
export async function seal(value: unknown, key: CryptoKey): Promise<Uint8Array> {
  let body: Uint8Array<ArrayBuffer> = new TextEncoder().encode(JSON.stringify(value))
  let flags = 0
  if (typeof CompressionStream !== 'undefined') { body = await pipe(body, new CompressionStream('gzip')); flags |= GZIP }
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, body as BufferSource))
  const out = new Uint8Array(4 + 12 + ct.length)
  out.set([...MAGIC, flags]); out.set(iv, 4); out.set(ct, 16)
  return out
}

export async function unseal<T>(bytes: Uint8Array, key: CryptoKey): Promise<T> {
  if (bytes.length < 16 + 16 || bytes[0] !== MAGIC[0] || bytes[1] !== MAGIC[1]) throw new TransferError('format')
  if (bytes[2] !== MAGIC[2]) throw new TransferError('version')
  const flags = bytes[3]
  let body: Uint8Array<ArrayBuffer>
  try { body = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(4, 16) }, key, bytes.slice(16))) } catch { throw new TransferError('format') }
  if (flags & GZIP) {
    if (typeof DecompressionStream === 'undefined') throw new TransferError('browser')
    body = await pipe(body, new DecompressionStream('gzip'))
  }
  return JSON.parse(new TextDecoder().decode(body)) as T
}

export type TransferFailure = 'network' | 'none' | 'rate' | 'too-large' | 'full' | 'format' | 'version' | 'browser' | 'crypto' | 'server'
export class TransferError extends Error {
  why: TransferFailure
  /** seconds the box asks to wait (Retry-After) */
  retry?: number
  constructor(why: TransferFailure, retry?: number) { super(why); this.why = why; this.retry = retry }
}

async function call(path: string, init?: RequestInit): Promise<Response> {
  let r: Response
  try { r = await fetch(`${TRANSFER_BOX}${path}`, { ...init, cache: 'no-store' }) } catch { throw new TransferError('network') }
  if (r.ok) return r
  const retry = Number(r.headers.get('Retry-After')) || undefined
  if (r.status === 404) throw new TransferError('none')
  if (r.status === 429) throw new TransferError('rate', retry)
  if (r.status === 413) throw new TransferError('too-large')
  if (r.status === 503) throw new TransferError('full', retry)
  throw new TransferError('server')
}

/** what the sender holds while its box waits */
export interface Sent {
  code: string
  id: string
  /** the box's owner token: lets this device ask whether the box was taken, and cancel it */
  owner: string
  /** when the box expires (ms) */
  exp: number
  bytes: number
}

/** seal `value` and put it in a new box; a code whose box id is taken (practically never) gives way to another */
export async function sendBox(value: unknown): Promise<Sent> {
  for (let tries = 0; ; tries++) {
    const code = newCode()
    const { id, key } = await keysFor(code)
    const bytes = await seal(value, key)
    if (bytes.length > BOX_MAX) throw new TransferError('too-large')
    try {
      const r = await call(`/t/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: bytes as BodyInit })
      const { owner, exp } = (await r.json()) as { owner: string; exp: number }
      return { code, id, owner, exp, bytes: bytes.length }
    } catch (e) {
      if (!(e instanceof TransferError) || e.why !== 'server' || tries >= 2) throw e
    }
  }
}

/** take the box of this code (it is gone from the server after this) and open it */
export async function receiveBox<T>(code: string): Promise<T> {
  const { id, key } = await keysFor(code)
  const r = await call(`/t/${id}`)
  return unseal<T>(new Uint8Array(await r.arrayBuffer()), key)
}

export async function boxStatus(s: Sent): Promise<'waiting' | 'taken' | 'gone'> {
  const r = await call(`/t/${s.id}/status`, { headers: { 'X-Owner': s.owner } })
  return ((await r.json()) as { state: 'waiting' | 'taken' | 'gone' }).state
}

export async function cancelBox(s: Sent): Promise<void> {
  await call(`/t/${s.id}`, { method: 'DELETE', headers: { 'X-Owner': s.owner } }).catch(() => {})
}
