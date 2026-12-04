# Transfer box: moving the library to another device (Cloudflare Worker)

Live since 2026-12-04: `https://nukvah-transfer.ghoust4r.workers.dev` (Max's Cloudflare account, Worker `nukvah-transfer`,
deployed with wrangler signed in only for account read and Workers write), the site's default (core/library/transfer.ts).

The site's «Перенести данные» / "Transfer data" (Allogenes) moves everything a device keeps (the library, saved teams,
tags, Alchemy's characters) to another device by a short code or a QR code, with no file and no account. The data
passes through this Worker once:

1. The sending device makes a random 8-character code, derives from it (PBKDF2, 150,000 rounds) an AES key and a box
   id, gzips its data, seals it with the key and `PUT`s the sealed bytes to `/t/<id>`.
2. The receiving device, given the code (typed, or in the QR code's link `#/transfer?c=ABCD-EFGH`), derives the same
   id and key, `GET`s `/t/<id>` and opens the bytes.

The box never sees the code, the key or the data. What it promises:

- **One read.** The first `GET` empties the box; every later one gets 404.
- **Short life.** A box is gone after 10 minutes, taken or not (a Durable Object alarm sweeps it; every request sweeps too).
- **Size.** At most 4 MB a box (a whole account packs to a few hundred KB), 256 MB for all boxes together.
- **No guessing.** An address that asks for 12 boxes that do not exist within 10 minutes gets 429 until the window
  ends. Codes are 8 characters from 31 (about 8.5·10¹¹), and a box lives 10 minutes.
- **Nothing kept.** No logs (Workers Logs off in `wrangler.toml`), no copies. The only storage is one table in one
  Durable Object, holding sealed boxes until they are taken or expire.
- **Only the site.** Requests must come from `https://leghoste.github.io` (or localhost:5173 for development).

The sender also gets an owner token with its box: with it (`X-Owner`), `GET /t/<id>/status` says `waiting`, `taken` or
`gone`, and `DELETE /t/<id>` cancels the box. Nobody else can ask.

Why a Durable Object and not Workers KV: KV is eventually consistent between Cloudflare's locations, so a phone on
another network could miss a fresh box for up to a minute, or two requests could both take it. One Durable Object
sees every request in order, so "read once" holds.

## Short team links (since 0.13.7)

The same Worker keeps the site's short team links (Max, 4 Dec 2026: no more walls of text in shared links). The
Share/Link button `POST`s the team's encoded state (what the address bar holds after `#`) to `/l`; the Worker answers
with an id, the first 8 characters of the state's SHA-256 in base62 (longer only if two states clash), and the site
hands out `https://leghoste.github.io/nukvah/#p/<id>`. Opening it, the page `GET`s `/l/<id>` and shows the team (the
address bar then holds the full state again, so a reload needs no network).

- The same team always gets the same link; nothing else about the visitor is kept.
- At most 64 KB a team (a team is about 1–2 KB), 60 new links per address per 10 minutes.
- Links stay until all of them fill 256 MB; then those read longest ago go first.
- Missing ids count toward the same guessing limit as boxes (12 misses per 10 minutes).
- Only the site's own pages can make or read them (Origin check, as for boxes).

## Deploy (command line; a Durable Object cannot be set up from the dashboard editor)

The free Workers plan is enough (SQLite-backed Durable Objects: 100,000 requests and 100,000 rows written a day; a
transfer costs about 3 rows and, with the sender's status checks, a few dozen requests).

```powershell
cd tools/transfer-box
npx wrangler login
npx wrangler deploy
```

`wrangler login` opens the Cloudflare sign-in in the browser; allow the access there. The deploy prints the Worker's
address, `https://nukvah-transfer.<your-subdomain>.workers.dev`.

Check it: open that address in the browser; it answers with one line of text.

## Point the site at it

The site's default is `https://nukvah-transfer.ghoust4r.workers.dev` (core/library/transfer.ts). For another address:

- for everyone: repository variable `TRANSFER_BOX` (GitHub → Settings → Secrets and variables → Actions → Variables);
  the Pages build passes it as `VITE_TRANSFER_BOX`;
- only in your browser, to try it: in the site's console `localStorage.setItem('transferBox', '<address>')`, reload.

## Local development

`npx wrangler dev --port 8799` in this folder runs the Worker with its Durable Object on your machine; then set
`localStorage.transferBox = 'http://127.0.0.1:8799'` on the dev site (http://localhost:5173).
