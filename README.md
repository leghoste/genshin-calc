# Nukvah: Genshin damage calculator

Static site (TypeScript + Vite + React) for team damage calculation, hosted on GitHub Pages.

- `web/` — the site. `web/src/core` is the damage engine, `web/src/data` holds generated game data.
- `tools/` — scripts that extract data from Genshin Optimizer into our JSON.
- `reference/` — the original Python model; it produces golden numbers the TS core is tested against.

Data and formula logic are derived from [Genshin Optimizer](https://github.com/frzyc/genshin-optimizer) (MIT).

```
cd web
npm install
npm run dev
npm test
```
