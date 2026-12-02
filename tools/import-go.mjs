// Imports game data from a Genshin Optimizer checkout into web/src/data.
// GO is MIT-licensed (c) frzyc and contributors; see THIRD_PARTY_NOTICES.md.
//
// Usage: node tools/import-go.mjs [path-to-genshin-optimizer]
// The checkout only needs libs/gi/stats, libs/gi/dm-localization and libs/gi/keymap
// (a sparse clone is enough). Nothing from GO is executed: only JSON is read.

import { mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync, unlinkSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execSync } from 'node:child_process'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const goDir = process.argv[2] ?? join(root, '.cache', 'go')
const statsFile = join(goDir, 'libs/gi/stats/src/allStat_gen.json')
const locDir = join(goDir, 'libs/gi/dm-localization/assets/locales')
const outDir = join(root, 'web/src/data')
const LANGS = ['en', 'ru']

if (!existsSync(statsFile)) {
  console.error(`Not found: ${statsFile}\nClone GO first (see tools/README.md).`)
  process.exit(1)
}

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'))
const loc = (lang, file) => {
  const p = join(locDir, lang, `${file}_gen.json`)
  return existsSync(p) ? readJson(p) : undefined
}
const stripTags = (s) =>
  typeof s === 'string' ? s.replace(/<tooltip[^>]*>|<\/tooltip>/g, '').replace(/<br\/?>/g, '\n') : s
// a GO description: its paragraphs in order, list items (arrays) as bullet lines, no empty lines
const descText = (d) => Object.values(d)
  .flatMap((v) => (Array.isArray(v) ? v.map((x) => `• ${stripTags(x)}`) : [stripTags(v)]))
  .map((x) => (typeof x === 'string' ? x.trim() : ''))
  .filter((x) => x && x !== '•')
  .join('\n')
const byLang = (fn) => Object.fromEntries(LANGS.map((l) => [l, fn(l)]))

const stats = readJson(statsFile)
const goCommit = (() => {
  try {
    return execSync('git rev-parse HEAD', { cwd: goDir }).toString().trim()
  } catch {
    return 'unknown'
  }
})()

// ---------- characters ----------
const TALENTS = ['auto', 'skill', 'burst']
// "{{2, percent(fixed: 1)}}" or a bare "{{2}}" (the flat part of a heal or shield: "12% Max HP+{{2}}")
const PARAM_RE = /\{\{(\d+)(?:,\s*(\w+))?[^}]*\}\}/g

// GO's localization encodings index the game's raw param list, while GO's skillParam arrays drop a few
// duplicate entries for some characters. From each listed encoding index on, shift by the given amount.
// Checked against each character's GO sheet (dm.* indices).
const PARAM_SHIFT = {
  KamisatoAyaka: { auto: [[6, -2]] }, // GO keeps one 4-Hit value (raw has 3)
  Clorinde: { auto: [[9, -2]] },
  Diona: { auto: [[6, -1]] },
  Sigewinne: { skill: [[6, -1]] },
  // GO drops raw params that are 0 at every level; found by tools/data-audit against Yatta's raw params
  Fischl: { skill: [[3, -1]], burst: [[4, -3]] },
  Mona: { skill: [[4, -2]], burst: [[9, -3]] },
  Faruzan: { skill: [[3, -1]] },
  Lynette: { skill: [[5, -1]] },
  Lyney: { skill: [[4, -1]] },
  Vesna: { skill: [[11, -1]] },
}
function shifted(key, talent, i) {
  let out = i
  for (const [from, by] of PARAM_SHIFT[key]?.[talent] ?? []) if (i >= from) out = i + by
  return out
}

/** Turns GO's "skillParamsEncoding" into rows of param indices with a unit. */
function talentRows(key, talent, params, locKey = key) {
  const enT = loc('en', `char_${locKey}`)?.[talent]
  if (!enT?.skillParamsEncoding) return []
  const labels = byLang((l) => loc(l, `char_${locKey}`)?.[talent]?.skillParams ?? {})
  const rows = []
  for (const [i, enc] of Object.entries(enT.skillParamsEncoding)) {
    if (!enc) continue
    const parts = [...enc.matchAll(PARAM_RE)].map((m) => ({ index: shifted(key, talent, Number(m[1])), format: m[2] ?? 'flat' }))
    if (!parts.length) continue
    // trailing text after the last placeholder, e.g. "% DEF", "s", "% Max HP"
    const suffix = enc.slice(enc.lastIndexOf('}}') + 2).replace(/^%/, '').trim()
    rows.push({
      label: byLang((l) => stripTags(labels[l]?.[i] || labels.en?.[i] || '')),
      encoding: enc,
      scaling: suffix || null,
      parts: parts.map((p) => ({ ...p, values: params[p.index] ?? null })),
    })
  }
  return rows
}

// Only items present in the live game (official HoYoWiki lists, tools/live-roster.json).
// GO sometimes carries placeholders or beta entries (e.g. 'Somnia', 'QuantumCatalyst').
const roster = readJson(join(root, 'tools/live-roster.json'))
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const live = {
  char: new Set(roster.characters.filter((c) => !(roster.upcoming ?? []).includes(c)).map(norm)),
  weapon: new Set(roster.weapons.map(norm)),
  set: new Set(roster.artifactSets.map(norm)),
}
const excluded = []
const isLive = (kind, key, enName) => {
  if (live[kind].has(norm(enName ?? key))) return true
  excluded.push(`${kind}:${key}`)
  return false
}

const characters = {}
for (const [key, data] of Object.entries(stats.char.data)) {
  if (!isLive('char', key, loc('en', `char_${key}`)?.name)) continue
  const sp = stats.char.skillParam[key] ?? {}
  const names = byLang((l) => loc(l, `char_${key}`)?.name ?? loc(l, 'charNames')?.[key] ?? key)
  const talents = {}
  for (const t of TALENTS) {
    talents[t] = {
      name: byLang((l) => loc(l, `char_${key}`)?.[t]?.name ?? ''),
      rows: talentRows(key, t, sp[t] ?? []),
    }
  }
  const passives = {}
  for (const k of ['passive1', 'passive2', 'passive3', 'passive', 'constellation1', 'constellation2',
    'constellation3', 'constellation4', 'constellation5', 'constellation6']) {
    passives[k] = {
      name: byLang((l) => loc(l, `char_${key}`)?.[k]?.name ?? ''),
      description: byLang((l) => {
        const d = loc(l, `char_${key}`)?.[k]?.description
        return d ? descText(d) : ''
      }),
    }
  }
  characters[key] = {
    key,
    name: names,
    element: data.ele,
    region: data.region ?? null,
    weaponType: data.weaponType,
    rarity: data.rarity,
    lvlCurves: data.lvlCurves,
    ascensionBonus: data.ascensionBonus,
    // flat stats independent of level (e.g. Lauma 200 EM, Nefer 100 EM)
    baseStats: data.baseStats ?? {},
    talents,
    // raw GO skillParam arrays, indexed the same way as GO character sheets
    skillParam: sp,
    passives,
  }
}

// The Traveler: GO keeps one shared base ('Traveler', no talents) and per-element talents ('TravelerAnemoF', ...).
// Each live element becomes its own character 'Traveler<Element>' (female variant's talents; the male one has the same values).
const travelerNames = { en: (e) => `Traveler (${e})`, ru: (e) => `Путешественник (${({ Anemo: 'Анемо', Geo: 'Гео', Electro: 'Электро', Dendro: 'Дендро', Hydro: 'Гидро', Pyro: 'Пиро', Cryo: 'Крио' })[e]})` }
const travelerLoc = {}
if (characters.Traveler) {
  const base = characters.Traveler
  delete characters.Traveler
  for (const e of ['Anemo', 'Geo', 'Electro', 'Dendro', 'Hydro', 'Pyro', 'Cryo']) {
    const goKey = `Traveler${e}F`
    const sp = stats.char.skillParam[goKey]
    if (!sp || !live.char.has(norm(`Traveler (${e})`))) continue
    const key = `Traveler${e}`
    travelerLoc[key] = goKey
    const talents = {}
    for (const t of TALENTS) {
      talents[t] = { name: byLang((l) => loc(l, `char_${goKey}`)?.[t]?.name ?? ''), rows: talentRows(goKey, t, sp[t] ?? [], goKey) }
    }
    const passives = {}
    for (const k of Object.keys(base.passives)) {
      passives[k] = {
        name: byLang((l) => loc(l, `char_${goKey}`)?.[k]?.name ?? ''),
        description: byLang((l) => {
          const d = loc(l, `char_${goKey}`)?.[k]?.description
          return d ? descText(d) : ''
        }),
      }
    }
    characters[key] = { ...base, key, name: byLang((l) => travelerNames[l](e)), element: e.toLowerCase(), talents, skillParam: sp, passives }
  }
}

// ---------- weapons ----------
const weapons = {}
for (const [key, data] of Object.entries(stats.weapon.data)) {
  if (!isLive('weapon', key, loc('en', `weapon_${key}`)?.name)) continue
  weapons[key] = {
    key,
    name: byLang((l) => loc(l, `weapon_${key}`)?.name ?? loc(l, 'weaponNames')?.[key] ?? key),
    weaponType: data.weaponType,
    rarity: data.rarity,
    lvlCurves: data.lvlCurves,
    ascensionBonus: data.ascensionBonus,
    refinementBonus: data.refinementBonus,
    passiveName: byLang((l) => loc(l, `weapon_${key}`)?.passiveName ?? ''),
    passive: byLang((l) => {
      const d = loc(l, `weapon_${key}`)?.passiveDescription
      return d ? Object.values(d).map((r) => Object.values(r).map(stripTags).join('\n')) : []
    }),
  }
}

// ---------- artifacts ----------
const artifactSets = {}
for (const [key, data] of Object.entries(stats.art.data)) {
  if (!isLive('set', key, loc('en', `artifact_${key}`)?.setName)) continue
  artifactSets[key] = {
    key,
    name: byLang((l) => loc(l, `artifact_${key}`)?.setName ?? loc(l, 'artifactNames')?.[key] ?? key),
    rarities: data.rarities,
    setNum: data.setNum,
    effects: byLang((l) => {
      const e = loc(l, `artifact_${key}`)?.setEffects ?? {}
      return Object.fromEntries(Object.entries(e).map(([n, s]) => [n, stripTags(s)]))
    }),
  }
}

// Reaction level multipliers live in GO TypeScript, not JSON: read the array literal as text.
const keymapFile = join(goDir, 'libs/gi/keymap/src/StatConstants.ts')
const reactionLevel = (() => {
  const src = readFileSync(keymapFile, 'utf8')
  const m = src.match(/transformativeReactionLevelMultipliers = \[([\s\S]*?)\]/)
  if (!m) throw new Error('transformativeReactionLevelMultipliers not found')
  return m[1].split('\n').map((l) => l.replace(/\/\/.*/, '').trim().replace(/,$/, '')).filter(Boolean).map(Number)
})()

// Per-character facts that live in GO sheet code: Moonsign flag and which talent C3/C5 raise.
// Parsed as text (never executed). Missing sheets fall back to skill at C3, burst at C5.
const sheetsDir = join(goDir, 'libs/gi/sheets/src/Characters')
function sheetMeta(key) {
  const p = join(sheetsDir, key, 'index.tsx')
  if (!existsSync(p)) return null
  const src = readFileSync(p, 'utf8')
  const consOf = (v) => {
    const m = src.match(new RegExp(`const ${v} = greaterEq\\(\\s*input\\.constellation,\\s*(\\d)`))
    return m ? Number(m[1]) : null
  }
  const at = {}
  for (const t of ['auto', 'skill', 'burst']) {
    const v = src.match(new RegExp(`${t}Boost:\\s*(\\w+)`))?.[1]
    const c = v ? consOf(v) : null
    if (c) at[c] = t
  }
  return {
    moonsign: /isMoonsign:\s*constant\(1\)/.test(src),
    c3: at[3] ?? 'skill',
    c5: at[5] ?? 'burst',
  }
}
// (the Travelers' sheets are not read: Anemo, Geo, Electro and Cryo raise the Burst at C3 and the Skill at C5)
const TRAVELER_BURST_FIRST = new Set(['TravelerAnemo', 'TravelerGeo', 'TravelerElectro', 'TravelerCryo'])
const charMeta = Object.fromEntries(Object.keys(characters).map((k) => [k, sheetMeta(travelerLoc[k] ?? k) ?? (TRAVELER_BURST_FIRST.has(k) ? { moonsign: false, c3: 'burst', c5: 'skill' } : { moonsign: false, c3: 'skill', c5: 'burst' })]))

const curves = {
  char: stats.char.expCurve,
  weapon: stats.weapon.expCurve,
  reactionLevel,
}
const artifactStats = { main: stats.art.main, sub: stats.art.sub }

mkdirSync(join(outDir, 'characters'), { recursive: true })
const write = (name, obj) => writeFileSync(join(outDir, name), JSON.stringify(obj) + '\n')

// characters are split so the site loads only those in the team
for (const c of Object.values(characters)) write(`characters/${c.key}.json`, c)
// stale files from removed characters
for (const f of readdirSync(join(outDir, 'characters')))
  if (!characters[f.replace(/\.json$/, '')]) unlinkSync(join(outDir, 'characters', f))

write('characterIndex.json', Object.values(characters).map((c) => ({
  key: c.key, name: c.name, element: c.element, region: c.region, weaponType: c.weaponType, rarity: c.rarity,
})))
write('charMeta.json', charMeta)
write('weapons.json', weapons)
write('artifactSets.json', artifactSets)
write('artifactStats.json', artifactStats)
write('curves.json', curves)
write('meta.json', { source: 'https://github.com/frzyc/genshin-optimizer', commit: goCommit, languages: LANGS, rosterFetched: roster.fetched, excluded })
if (excluded.length) console.log('excluded (not in live roster):', excluded.join(', '))

console.log(`characters ${Object.keys(characters).length}, weapons ${Object.keys(weapons).length}, ` +
  `artifact sets ${Object.keys(artifactSets).length}, GO ${goCommit.slice(0, 10)}`)
