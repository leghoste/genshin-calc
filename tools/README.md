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

## kqm-recs

Recommended gear per character from the KQM quick guides (keqingmains.com/q/*), in `web/src/data/recs.json`.
`kqm.json` holds what the guides' tables say (weapons, 4-piece sets, main stats, stat priority, ER requirement, last
update), read from the site in the browser on 2026-11-30; `python -X utf8 tools/kqm-recs/build.py` matches the names to
this site's keys and prints what it could not match. `web/src/core/recs.ts` turns a guide into a KQMS build (ER rolls up
to the guide's lowest requirement, then its substats in order). `RECS_REPORT=1 npx vitest run src/core/verify/recsRank.test.ts`
prints KQM's weapon order against this engine's for the preset teams.

## enemies

The enemy picker's list, `web/src/data/enemies.json`: `extract_gcsim.py` reads gcsim's monster catalog
(`.cache/gcsim/pkg/catalog/monster.dm.go`) into `gcsim-monsters.json`; `ambr-monsters.json` is Project Amber's monster
data (gi.yatta.moe/api/v2/{en,ru}/monster and /monster/<id>, read in the browser 2026-11-30); `build.py` keeps the
monsters on which both agree on RES to every element and base HP (312 of them), with en/ru names and the HP growth
curves for open-world HP by level. Abyss / Theater HP multipliers are not in either source.
