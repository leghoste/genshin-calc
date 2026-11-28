// Compares imported GO data with the official live roster (tools/live-roster.json, from HoYoWiki).
// Usage: node tools/audit-roster.mjs
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'))
const n = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const r = read('tools/live-roster.json')
const W = read('web/src/data/weapons.json')
const A = read('web/src/data/artifactSets.json')
const C = read('web/src/data/characterIndex.json')
const ws = new Set(r.weapons.map(n)), as = new Set(r.artifactSets.map(n)), cs = new Set(r.characters.map(n))
console.log('GO weapons not live:', Object.values(W).filter((w) => !ws.has(n(w.name.en))).map((w) => w.key))
console.log('GO sets not live:', Object.values(A).filter((a) => !as.has(n(a.name.en))).map((a) => a.key))
console.log('GO characters not live:', C.filter((c) => !cs.has(n(c.name.en))).map((c) => c.key))
const gw = new Set(Object.values(W).map((w) => n(w.name.en)))
const ga = new Set(Object.values(A).map((a) => n(a.name.en)))
const gc = new Set(C.map((c) => n(c.name.en)))
console.log('live weapons missing in GO:', r.weapons.filter((w) => !gw.has(n(w))))
console.log('live sets missing in GO:', r.artifactSets.filter((a) => !ga.has(n(a))))
console.log('live characters missing in GO:', r.characters.filter((c) => !gc.has(n(c)) && !c.startsWith('Traveler (')))
