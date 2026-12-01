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

## How Nukvah is built

Nukvah is designed, curated and verified by leghoste. The code and most of
the text drafts are written with Claude (Anthropic) under that direction:
the damage model, data sources, team presets, glossary structure, interface
design and Russian terminology are human decisions, and every number is checked
against at least two independent sources before it ships. Commits mark AI help
with an "Assisted-by: Claude" trailer
(`git config core.hooksPath .githooks` adds it and drops Co-Authored-By lines). Design and verification log: docs/AUTHORSHIP.md.

## License

Code is AGPL-3.0-or-later with an attribution term: forks must show
"Based on Nukvah" in their UI. Texts, glossary and datasets are CC BY-SA 4.0.
The logo is not licensed. Game assets belong to HoYoverse.
Details: NOTICE.md.
