// Nukvah's transfer box: a Cloudflare Worker that hands one device's library to another, once.
//
// The sending device seals its data with a short code (AES-GCM under a key made from the code, app/transfer.ts in the
// site) and puts the sealed bytes here under an id that is also made from the code; the receiving device, given the
// code, makes the same id, takes the bytes and opens them. The box never sees the code, the key or the data itself.
//
// - one read: the first GET empties the box (later ones find nothing)
// - short life: a box is gone after 10 minutes, read or not (an alarm sweeps it; every request sweeps too)
// - size: at most 4 MB a box, 256 MB for all boxes together
// - guessing: an address that asks for 12 boxes that do not exist within 10 minutes is refused until the window ends;
//   ids come from 8-character codes (31^8, about 8.5e11), so a guess that hits is out of reach anyway
// - nothing is kept: no logs of its own, no copies; the only storage is the box table of one Durable Object
//
// It also keeps the site's short team links (/l): a team's state under the first characters of its SHA-256 in base62
// (the same team always gets the same link), kept until links fill 256 MB, then the longest unread go first.
//
// One Durable Object holds every box, so a box is read at most once even when two requests race (Workers KV is
// eventually consistent between locations and could hand the same box out twice, or not find it for a minute).
// Deploy: tools/transfer-box/README.md.
import { DurableObject } from 'cloudflare:workers'

const ALLOWED = ['https://leghoste.github.io', 'http://localhost:5173', 'http://127.0.0.1:5173']
const TTL = 10 * 60 * 1000
const MAX_BYTES = 4 * 1024 * 1024
const MAX_TOTAL = 256 * 1024 * 1024
const WINDOW = 10 * 60 * 1000
const MISS_LIMIT = 12
const PUT_LIMIT = 30
const PATH = /^\/t\/([A-Za-z0-9_-]{43})(\/status)?\/?$/
const LINK_PATH = /^\/l(?:\/([0-9A-Za-z]{8,16}))?\/?$/
const LINK_MAX = 64 * 1024
const LINK_TOTAL = 256 * 1024 * 1024
const LINK_LIMIT = 60
const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
/** a team's link id: its SHA-256 in base62 (cut to the first 8 characters, longer only on a clash) */
async function digest62(text) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
  let n = 0n
  for (const b of h) n = (n << 8n) | BigInt(b)
  let out = ''
  while (n > 0n) { out = B62[Number(n % 62n)] + out; n /= 62n }
  return out.padStart(43, '0')
}

const json = (body, status, headers) => new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json' } })

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || ''
    const ok = ALLOWED.includes(origin)
    const cors = {
      'Access-Control-Allow-Origin': ok ? origin : ALLOWED[0],
      'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Owner',
      'Access-Control-Expose-Headers': 'Retry-After',
      'Access-Control-Max-Age': '86400',
      'Cache-Control': 'no-store',
      'Vary': 'Origin',
    }
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
    const url = new URL(request.url)
    if (url.pathname === '/' && request.method === 'GET') return new Response('Nukvah transfer box: one-time, 10 minutes, sealed by the sender. https://leghoste.github.io/nukvah/\n', { headers: { ...cors, 'Content-Type': 'text/plain; charset=utf-8' } })
    // only the site's own pages use the box (a browser cannot fake Origin, so other sites cannot store things here)
    if (!ok) return json({ error: 'origin' }, 403, cors)
    const lm = url.pathname.match(LINK_PATH)
    if (lm) {
      const ip = request.headers.get('CF-Connecting-IP') || 'unknown'
      const hub = env.HUB.get(env.HUB.idFromName('hub'))
      if (request.method === 'POST' && !lm[1]) {
        if (Number(request.headers.get('Content-Length') || 0) > LINK_MAX) return json({ error: 'too-large', max: LINK_MAX }, 413, cors)
        const text = await request.text()
        if (!text || text.length > LINK_MAX) return json({ error: text ? 'too-large' : 'empty' }, text ? 413 : 400, cors)
        const r = await hub.link(text, await digest62(text), ip)
        return json(r.body, r.status, r.retry ? { ...cors, 'Retry-After': String(r.retry) } : cors)
      }
      if (request.method === 'GET' && lm[1]) {
        const r = await hub.resolve(lm[1], ip)
        if (r.data !== undefined) return new Response(r.data, { status: 200, headers: { ...cors, 'Content-Type': 'text/plain; charset=utf-8' } })
        return json(r.body, r.status, r.retry ? { ...cors, 'Retry-After': String(r.retry) } : cors)
      }
      return json({ error: 'POST /l or GET /l/<id>' }, 405, cors)
    }
    const m = url.pathname.match(PATH)
    if (!m) return json({ error: 'use /t/<id>' }, 404, cors)
    const id = m[1], status = !!m[2]
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown'
    const hub = env.HUB.get(env.HUB.idFromName('hub'))
    const owner = request.headers.get('X-Owner') || ''

    if (status && request.method === 'GET') return json(await hub.status(id, owner), 200, cors)
    if (status) return json({ error: 'GET only' }, 405, cors)

    if (request.method === 'PUT') {
      const len = Number(request.headers.get('Content-Length') || 0)
      if (len > MAX_BYTES) return json({ error: 'too-large', max: MAX_BYTES }, 413, cors)
      const body = await request.arrayBuffer()
      if (body.byteLength > MAX_BYTES) return json({ error: 'too-large', max: MAX_BYTES }, 413, cors)
      if (!body.byteLength) return json({ error: 'empty' }, 400, cors)
      const r = await hub.put(id, body, ip)
      return json(r.body, r.status, r.retry ? { ...cors, 'Retry-After': String(r.retry) } : cors)
    }
    if (request.method === 'GET') {
      const r = await hub.take(id, ip)
      if (r.data) return new Response(r.data, { status: 200, headers: { ...cors, 'Content-Type': 'application/octet-stream' } })
      return json(r.body, r.status, r.retry ? { ...cors, 'Retry-After': String(r.retry) } : cors)
    }
    if (request.method === 'DELETE') {
      await hub.drop(id, owner)
      return new Response(null, { status: 204, headers: cors })
    }
    return json({ error: 'method' }, 405, cors)
  },
}

/** every box, in one SQLite table; the per-address counters live in memory (they only slow guessing down) */
export class TransferHub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.sql = ctx.storage.sql
    this.sql.exec('CREATE TABLE IF NOT EXISTS box (id TEXT PRIMARY KEY, data BLOB NOT NULL, size INTEGER NOT NULL, exp INTEGER NOT NULL, owner TEXT NOT NULL, taken INTEGER NOT NULL DEFAULT 0)')
    this.sql.exec('CREATE TABLE IF NOT EXISTS link (id TEXT PRIMARY KEY, data TEXT NOT NULL, size INTEGER NOT NULL, made INTEGER NOT NULL, seen INTEGER NOT NULL)')
    /** address -> { at: window start, miss, put } */
    this.hits = new Map()
  }

  /** the address's counters for the current window */
  counter(ip, now) {
    let h = this.hits.get(ip)
    if (!h || now - h.at >= WINDOW) {
      if (this.hits.size > 50000) for (const [k, v] of this.hits) if (now - v.at >= WINDOW) this.hits.delete(k)
      h = { at: now, miss: 0, put: 0, link: 0 }
      this.hits.set(ip, h)
    }
    return h
  }

  sweep(now) {
    this.sql.exec('DELETE FROM box WHERE exp <= ?', now)
  }

  async wake(exp) {
    const at = await this.ctx.storage.getAlarm()
    if (at === null || at > exp) await this.ctx.storage.setAlarm(exp)
  }

  async alarm() {
    const now = Date.now()
    this.sweep(now)
    const next = this.sql.exec('SELECT MIN(exp) AS e FROM box').one().e
    if (next !== null) await this.ctx.storage.setAlarm(next)
  }

  async put(id, data, ip) {
    const now = Date.now()
    this.sweep(now)
    const h = this.counter(ip, now)
    if (h.put >= PUT_LIMIT) return { status: 429, body: { error: 'rate' }, retry: Math.ceil((h.at + WINDOW - now) / 1000) }
    if (this.sql.exec('SELECT 1 FROM box WHERE id = ?', id).toArray().length) return { status: 409, body: { error: 'taken' } }
    const total = this.sql.exec('SELECT COALESCE(SUM(size), 0) AS s FROM box').one().s
    if (total + data.byteLength > MAX_TOTAL) return { status: 503, body: { error: 'full' }, retry: 60 }
    h.put++
    const owner = crypto.randomUUID()
    const exp = now + TTL
    this.sql.exec('INSERT INTO box (id, data, size, exp, owner) VALUES (?, ?, ?, ?, ?)', id, data, data.byteLength, exp, owner)
    await this.wake(exp)
    return { status: 201, body: { owner, exp } }
  }

  /** the box's bytes, once: the row keeps only its "taken" mark (for the sender's status) until it expires */
  async take(id, ip) {
    const now = Date.now()
    this.sweep(now)
    const h = this.counter(ip, now)
    if (h.miss >= MISS_LIMIT) return { status: 429, body: { error: 'rate' }, retry: Math.ceil((h.at + WINDOW - now) / 1000) }
    const row = this.sql.exec('SELECT data FROM box WHERE id = ? AND taken = 0', id).toArray()[0]
    if (!row) { h.miss++; return { status: 404, body: { error: 'none' } } }
    this.sql.exec("UPDATE box SET data = X'', size = 0, taken = 1 WHERE id = ?", id)
    return { data: row.data }
  }

  /** for the sender (who holds the owner token): waiting, taken, or gone (expired, cancelled, never there) */
  async status(id, owner) {
    const now = Date.now()
    this.sweep(now)
    const row = this.sql.exec('SELECT taken, exp FROM box WHERE id = ? AND owner = ?', id, owner).toArray()[0]
    if (!row) return { state: 'gone' }
    return { state: row.taken ? 'taken' : 'waiting', exp: row.exp }
  }

  /** a short link for a team's state: the same state gets the same id; a clash with another state takes a longer one */
  async link(data, digest, ip) {
    const now = Date.now()
    const h = this.counter(ip, now)
    for (const n of [8, 10, 12, 16]) {
      const id = digest.slice(0, n)
      const row = this.sql.exec('SELECT data FROM link WHERE id = ?', id).toArray()[0]
      if (row && row.data === data) { this.sql.exec('UPDATE link SET seen = ? WHERE id = ?', now, id); return { status: 200, body: { id } } }
      if (row) continue
      if (h.link >= LINK_LIMIT) return { status: 429, body: { error: 'rate' }, retry: Math.ceil((h.at + WINDOW - now) / 1000) }
      h.link++
      // full: the links read longest ago make room
      let total = this.sql.exec('SELECT COALESCE(SUM(size), 0) AS s FROM link').one().s
      while (total + data.length > LINK_TOTAL) {
        const old = this.sql.exec('SELECT id, size FROM link ORDER BY seen LIMIT 1').toArray()[0]
        if (!old) break
        this.sql.exec('DELETE FROM link WHERE id = ?', old.id)
        total -= old.size
      }
      this.sql.exec('INSERT INTO link (id, data, size, made, seen) VALUES (?, ?, ?, ?, ?)', id, data, data.length, now, now)
      return { status: 201, body: { id } }
    }
    return { status: 409, body: { error: 'clash' } }
  }

  async resolve(id, ip) {
    const now = Date.now()
    const h = this.counter(ip, now)
    if (h.miss >= MISS_LIMIT) return { status: 429, body: { error: 'rate' }, retry: Math.ceil((h.at + WINDOW - now) / 1000) }
    const row = this.sql.exec('SELECT data FROM link WHERE id = ?', id).toArray()[0]
    if (!row) { h.miss++; return { status: 404, body: { error: 'none' } } }
    this.sql.exec('UPDATE link SET seen = ? WHERE id = ?', now, id)
    return { data: row.data }
  }

  async drop(id, owner) {
    this.sql.exec('DELETE FROM box WHERE id = ? AND owner = ?', id, owner)
  }
}
