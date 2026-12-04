#!/bin/bash
# Builds gcsim's wasm engine from source (github.com/genshinsim/gcsim, AGPLv3 at this commit) at the commit every preset was checked
# against, with the patches in tools/gcsim-patches applied, into web/public/gcsim (gitignored; the Pages workflow runs this too).
# Needs Go >= 1.27 and git.
set -euo pipefail
SHA=cc504297b85e86172a4744a94ef55522bed2644f
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT/.cache/gcsim"
OUT="$ROOT/web/public/gcsim"
[ -e "$SRC/.git" ] || git clone --filter=blob:none https://github.com/genshinsim/gcsim.git "$SRC"
git -C "$SRC" fetch -q origin "$SHA" 2>/dev/null || true
git -C "$SRC" checkout -q -f "$SHA"
# nukvah's patches on top (characters upstream gcsim does not have yet: Mitya, Valeriy); kept in this repository as AGPLv3
# requires for a modified build. A clean tree first, so a rebuild applies them once.
git -C "$SRC" clean -fdq -- internal pkg
for p in "$ROOT"/tools/gcsim-patches/*.patch; do [ -f "$p" ] && git -C "$SRC" apply --whitespace=nowarn "$p"; done
mkdir -p "$OUT"
(cd "$SRC/cmd/wasm" && GOOS=js GOARCH=wasm go build -trimpath -o "$OUT/main.wasm" .)
gzip -9 -f "$OUT/main.wasm"
cp "$(go env GOROOT)/lib/wasm/wasm_exec.js" "$OUT/wasm_exec.js"
cp "$ROOT/web/gcsim/worker.js" "$OUT/worker.js"
cp "$SRC/LICENSE" "$OUT/LICENSE-gcsim.txt"
ls -la "$OUT"
