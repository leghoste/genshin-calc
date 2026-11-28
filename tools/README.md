# tools

`import-go.mjs` regenerates `web/src/data` from Genshin Optimizer. Only JSON is read; no GO code runs.

```
git clone --depth 1 --filter=blob:none --sparse https://github.com/frzyc/genshin-optimizer.git .cache/go
git -C .cache/go sparse-checkout set libs/gi/stats libs/gi/dm-localization libs/gi/keymap
node tools/import-go.mjs
```

The GO commit used is recorded in `web/src/data/meta.json`.
