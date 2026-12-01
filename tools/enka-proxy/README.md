# Enka proxy: import by UID (5 minutes, free Cloudflare account)

Live since 2026-12-01: `https://nukvah-enka.ghoust4r.workers.dev` (Max's Cloudflare account, Worker `nukvah-enka`),
the site's default (core/library/enka.ts). The steps below are for setting it up again or elsewhere.

The site imports a player's in-game showcase (up to 12 characters with their weapons and artifacts) by UID through
Enka (enka.network). Enka's API cannot be called from a browser on another site (no CORS headers), so a tiny proxy
of our own sits between: a Cloudflare Worker (`worker.js`, 40 lines). It only forwards `GET /uid/<UID>` to
`https://enka.network/api/uid/<UID>/`, adds CORS headers for leghoste.github.io, and lets Cloudflare cache each answer
for Enka's own `ttl`. It stores nothing and needs no secrets.

## Set it up (dashboard, no command line)

1. Sign in at https://dash.cloudflare.com (a free account is enough).
2. **Workers & Pages** → **Create** → **Create Worker**. Name it `nukvah-enka`, then **Deploy** (the hello-world code).
3. **Edit code**: replace everything with the contents of `tools/enka-proxy/worker.js`, then **Deploy**.
4. Copy the Worker's address, e.g. `https://nukvah-enka.<your-subdomain>.workers.dev`.
5. Check it: open `https://nukvah-enka.<your-subdomain>.workers.dev/uid/<your UID>` in the browser: you get JSON.
6. Give the address to the site (either way):
   - for everyone: GitHub repo → **Settings** → **Secrets and variables** → **Actions** → **Variables** → **New
     repository variable** `ENKA_PROXY` = the address. The Pages build passes it on as `VITE_ENKA_PROXY` (see
     `.github/workflows`), and the next deploy shows the "By UID (Enka)" button in Allogenes.
   - only in your browser, to try it first: on the site, open the console and run
     `localStorage.setItem('enkaProxy', 'https://nukvah-enka.<your-subdomain>.workers.dev')`, then reload.

## Or with the command line

```powershell
npm install -g wrangler
wrangler login
wrangler deploy --config tools/enka-proxy/wrangler.toml
```

## Limits

- Cloudflare free plan: 100,000 requests a day. Each import is one request; repeats within Enka's ttl come from the cache.
- Enka answers 429 when asked too often for one UID, 424 during game maintenance; the site shows these as plain messages.
- Only characters in the player's in-game showcase with "Show character details" on are visible to Enka.
