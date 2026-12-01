// Nukvah's Enka proxy: a Cloudflare Worker that fetches a player's showcase from Enka (enka.network/api/uid/<UID>/)
// and answers with CORS headers for the site, so the site can read it from the browser. Nothing is stored; Cloudflare's
// cache keeps an answer for Enka's own ttl (the time Enka asks clients to wait before asking again).
// Deploy: tools/enka-proxy/README.md.
const ALLOWED = ['https://leghoste.github.io', 'http://localhost:5173', 'http://127.0.0.1:5173']

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin') || ''
    const cors = {
      'Access-Control-Allow-Origin': ALLOWED.includes(origin) ? origin : ALLOWED[0],
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Vary': 'Origin',
    }
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
    if (request.method !== 'GET') return new Response('GET only', { status: 405, headers: cors })
    const m = new URL(request.url).pathname.match(/^\/uid\/(\d{9,10})\/?$/)
    if (!m) return new Response('use /uid/<9-10 digits>', { status: 400, headers: cors })

    const cacheKey = new Request(`https://enka-cache/uid/${m[1]}`)
    const cached = await caches.default.match(cacheKey)
    if (cached) return new Response(cached.body, { status: cached.status, headers: { ...Object.fromEntries(cached.headers), ...cors } })

    // Enka asks API users to send a User-Agent that names the app
    const r = await fetch(`https://enka.network/api/uid/${m[1]}/`, { headers: { 'User-Agent': 'Nukvah-calculator/1.0 (+https://leghoste.github.io/genshin-calc/)' } })
    const body = await r.text()
    let ttl = 60
    if (r.ok) { try { ttl = Math.max(30, Math.min(600, JSON.parse(body).ttl || 60)) } catch { /* not JSON */ } }
    const res = new Response(body, { status: r.status, headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${ttl}` } })
    if (r.ok) ctx.waitUntil(caches.default.put(cacheKey, res.clone()))
    return new Response(body, { status: r.status, headers: { 'Content-Type': 'application/json', ...cors } })
  },
}
