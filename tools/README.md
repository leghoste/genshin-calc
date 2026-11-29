# tools

`import-go.mjs` regenerates `web/src/data` from Genshin Optimizer. Only JSON is read; no GO code runs.

```
git clone --depth 1 --filter=blob:none --sparse https://github.com/frzyc/genshin-optimizer.git .cache/go
git -C .cache/go sparse-checkout set libs/gi/stats libs/gi/dm-localization libs/gi/keymap
node tools/import-go.mjs
```

The GO commit used is recorded in `web/src/data/meta.json`.

## go-gear: weapon passives and artifact set effects

GO's weapon and set sheets (MIT) are loaded once to dump their formula trees; the site evaluates those trees
(`web/src/core/gear/goGear.ts`). Hand-written passives in `web/src/core/gear/index.ts` win where they exist.

```
git -C .cache/go sparse-checkout add libs/gi/sheets/src/Weapons libs/gi/sheets/src/Artifacts libs/gi/wr libs/gi/wr-types libs/common/util libs/gi/localization
cd web && npx vitest run --config ../tools/go-gear/vitest.config.mts   # -> tools/go-gear/go-gear.json
python ../tools/go-gear/build.py                                       # -> web/src/data/gear.json
```
`ru.json` holds Russian for condition labels GO has no translation of.
