// Builds web/src/data/roles.json: each character's Imaginarium Theater roles (the in-game tags On-Field, Off-Field,
// DPS, Support, Survivability shown in Performance Prep).
//
// Sources:
//  - tools/roles/wiki.json: the Fandom wiki character pages' "Character Roles" (they copy the game's tags),
//  - tools/roles/game.json: the game's own data (AnimeGameData): AvatarExcelConfigData.featureTagGroupID ->
//    FeatureTagGroupExcelConfigData.tagIDs, where 1100..1104 are the five roles. The id -> role mapping is read off
//    the data itself: each of the five ids occurs exactly with the characters the wiki gives that role (115 of 115).
// Every character present in both must agree, or the build fails. The newest characters are not in AnimeGameData,
// so they rest on the wiki alone (listed in `wikiOnly`); characters with no roles anywhere are left out (`missing`).
// The Travelers: the game keeps their roles in groups 11000001..06 with no table tying a group to an element found;
// in release order (Anemo, Geo, Electro, Dendro, Hydro, Pyro) they match the wiki except Anemo (game Off-Field,
// wiki On-Field). The wiki is used and the Travelers are listed in `wikiOnly`.
//
// Usage: node tools/roles/build.mjs

import { readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const read = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'))
const wiki = read('tools/roles/wiki.json').chars
const game = read('tools/roles/game.json').chars

const ROLES = {
  onField: { tag: 1100, wiki: 'On-Field', en: 'On-Field', ru: 'На поле', icon: 'https://static.wikia.nocookie.net/gensin-impact/images/6/66/Character_Role_On-Field.png' },
  offField: { tag: 1101, wiki: 'Off-Field', en: 'Off-Field', ru: 'Вне поля', icon: 'https://static.wikia.nocookie.net/gensin-impact/images/a/a0/Character_Role_Off-Field.png' },
  dps: { tag: 1102, wiki: 'DPS', en: 'DPS', ru: 'Урон', icon: 'https://static.wikia.nocookie.net/gensin-impact/images/5/5c/Character_Role_DPS.png' },
  support: { tag: 1103, wiki: 'Support', en: 'Support', ru: 'Поддержка', icon: 'https://static.wikia.nocookie.net/gensin-impact/images/0/04/Character_Role_Support.png' },
  survival: { tag: 1104, wiki: 'Survivability', en: 'Survivability', ru: 'Выживание', icon: 'https://static.wikia.nocookie.net/gensin-impact/images/f/f0/Character_Role_Survivability.png' },
}
const ORDER = Object.keys(ROLES)
const byWiki = Object.fromEntries(ORDER.map((id) => [ROLES[id].wiki, id]))
const byTag = Object.fromEntries(ORDER.map((id) => [ROLES[id].tag, id]))
const sort = (ids) => [...ids].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))

const problems = []
const chars = {}
const wikiOnly = []
const missing = []
for (const { key } of read('web/src/data/characterIndex.json')) {
  const w = wiki[key] ? sort(wiki[key].map((r) => byWiki[r] ?? (problems.push(`${key}: unknown wiki role ${r}`), r))) : null
  const g = game[key] ? sort(game[key].map((t) => byTag[t])) : null
  if (w && g && w.join() !== g.join()) problems.push(`${key}: wiki ${w.join('+')} vs game ${g.join('+')}`)
  const roles = w ?? g
  if (!roles) { missing.push(key); continue }
  if (!(w && g)) wikiOnly.push(key)
  chars[key] = roles
}
if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
const out = {
  note: 'Imaginarium Theater character roles. Fandom wiki "Character Roles" checked against the game data (AnimeGameData FeatureTagGroup, role tags 1100..1104); wikiOnly: no game data to check against (newest characters, Travelers); missing: no roles published anywhere yet. Icons: the wiki\'s copies of the in-game role icons. Built by tools/roles/build.mjs.',
  roles: ROLES,
  chars,
  wikiOnly,
  missing,
}
writeFileSync(join(root, 'web/src/data/roles.json'), JSON.stringify(out, null, 1) + '\n')
console.log(`${Object.keys(chars).length} characters (${Object.keys(chars).length - wikiOnly.length} checked against game data, wiki only: ${wikiOnly.join(', ')}; missing: ${missing.join(', ') || 'none'})`)
