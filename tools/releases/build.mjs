// Builds web/src/data/releases.json: the game version each character, weapon and artifact set came out in.
//
// Sources (tools/releases/wiki.json, read 2026-11-30 from the Genshin Impact Fandom wiki in the browser):
//  - each item page's Change History line "Released in Version X" (the version used),
//  - each character/weapon page's infobox release date, placed in the version calendar (the Version/* pages'
//    start dates, walked 1.0 -> 7.2 through their "next" links): must give the same version,
//  - for characters also Project Amber's release field (gi.yatta.moe, cached in .cache/yatta): same check.
// Artifact sets have no date on the wiki or in Amber, so only the Change History line backs them.
//
// Versions after 5.8 were named Luna I..VIII in the game (the wiki's Version/6.0 redirects to Luna I);
// they are stored as 6.0..6.7 and their names come along in `names`.
//
// Usage: node tools/releases/build.mjs   (fails if any check disagrees)

import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const read = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'))
const wiki = read('tools/releases/wiki.json')

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII']
const num = (v) => (v.startsWith('Luna ') ? `6.${ROMAN.indexOf(v.slice(5))}` : v)
const names = Object.fromEntries(ROMAN.map((r, i) => [`6.${i}`, `Luna ${r}`]))

const calendar = Object.entries(wiki.calendar).map(([v, d]) => [num(v), d])
// the version running on a date; a date up to 3 days before a version's start counts for it
// (Amber's dates fall a day or two before the update, at the pre-download)
const versionOn = (date) => {
  const t = Date.parse(date) + 3 * 86400e3
  let out = null
  for (const [v, d] of calendar) if (Date.parse(d) <= t) out = v
  return out
}

const problems = []
const result = { chars: {}, weapons: {}, sets: {} }
for (const kind of ['chars', 'weapons', 'sets']) {
  for (const [key, e] of Object.entries(wiki[kind])) {
    const v = num(e.v)
    result[kind][key] = v
    if (e.date && versionOn(e.date) !== v) problems.push(`${kind} ${key}: Change History ${v}, infobox date ${e.date} -> ${versionOn(e.date)}`)
  }
}

// Amber's character release dates (also kept: the Atlas used them first)
const charDates = {}
const amberFile = join(root, existsSync(join(root, '.cache')) ? '.cache/yatta' : '../yatta', 'en_avatar.json')
if (existsSync(amberFile)) {
  const items = JSON.parse(readFileSync(amberFile, 'utf8')).data.items
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
  const idx = read('web/src/data/characterIndex.json')
  for (const c of idx) {
    if (c.key.startsWith('Traveler')) continue
    const a = Object.values(items).find((x) => norm(x.name) === norm(c.name.en))
    if (!a?.release) { problems.push(`chars ${c.key}: not in Amber`); continue }
    const date = new Date(a.release * 1000).toISOString().slice(0, 10)
    charDates[c.key] = date
    if (versionOn(date) !== result.chars[c.key]) problems.push(`chars ${c.key}: wiki ${result.chars[c.key]}, Amber date ${date} -> ${versionOn(date)}`)
  }
} else console.warn(`no Amber cache at ${amberFile}: run tools/data-audit/audit.mjs first for the second check`)

// every item the site shows has a version
const want = {
  chars: read('web/src/data/characterIndex.json').map((c) => c.key),
  weapons: Object.keys(read('web/src/data/weapons.json')),
  sets: Object.keys(read('web/src/data/artifactSets.json')),
}
for (const [kind, keys] of Object.entries(want)) for (const k of keys) if (!result[kind][k]) problems.push(`${kind} ${k}: no version`)

if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
const out = {
  note: 'Game version each item came out in (Genshin Impact Fandom wiki, Change History, read 2026-11-30; checked against the wiki release dates and, for characters, Project Amber\'s). 6.x versions are the game\'s Luna I..VIII (names). charDates: Project Amber\'s release dates. Built by tools/releases/build.mjs.',
  ...result,
  names,
  calendar: Object.fromEntries(calendar),
  charDates,
}
writeFileSync(join(root, 'web/src/data/releases.json'), JSON.stringify(out, null, 1) + '\n')
console.log(`chars ${Object.keys(result.chars).length}, weapons ${Object.keys(result.weapons).length}, sets ${Object.keys(result.sets).length}: all checks agree`)
