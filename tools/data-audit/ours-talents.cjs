// prints every number our talent tables show at talent level 10 (as the Atlas writes them), per character (JSON)
const idx = require('../../web/src/data/characterIndex.json')
const out = {}
for (const name of process.argv.slice(2)) {
  const e = idx.find((x) => x.name.en === name || x.key === name)
  const d = require(`../../web/src/data/characters/${e.key}.json`)
  const nums = []
  for (const t of ['auto', 'skill', 'burst']) for (const r of d.talents[t]?.rows ?? []) for (const p of r.parts) {
    const v = p.values?.[9]
    if (v == null) continue
    nums.push(p.format === 'percent' ? Math.round(v * 1000) / 10 : Math.round(v * 100) / 100)
  }
  out[name] = [...new Set(nums)]
}
console.log(JSON.stringify(out))
