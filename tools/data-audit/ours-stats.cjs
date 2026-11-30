// prints our HP/ATK/DEF at 80/90 (6th ascension), 90, 95, 100 and the ascension stat for the given characters (JSON)
const c = require('../../web/src/data/curves.json').char
const idx = require('../../web/src/data/characterIndex.json')
const out = {}
for (const name of process.argv.slice(2)) {
  const e = idx.find((x) => x.name.en === name || x.key === name)
  if (!e) { out[name] = null; continue }
  const d = require(`../../web/src/data/characters/${e.key}.json`)
  const at = (lv) => d.lvlCurves.map((lc) => +(lc.base * c[lc.curve][lv] + (d.ascensionBonus[lc.key]?.[6] ?? 0)).toFixed(2))
  const special = Object.keys(d.ascensionBonus).find((k) => !['hp', 'atk', 'def'].includes(k))
  out[name] = { 80: at(80), 90: at(90), 95: at(95), 100: at(100), asc: special && [special, d.ascensionBonus[special][6]], flat: d.baseStats }
}
console.log(JSON.stringify(out))
