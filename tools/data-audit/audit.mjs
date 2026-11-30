// Bulk audit of the game data the site shows (web/src/data) against a second, independent source:
// Project Amber / Yatta (gi.yatta.moe), which publishes the game's own Excel tables per item.
// GO (our import source) and Yatta both come from the game files, but through different pipelines,
// so a mismatch means one of them is wrong; each one is then checked by hand on the Genshin Wiki.
//
// Usage: node tools/data-audit/audit.mjs [--refresh]
// Downloads are cached in .cache/yatta (one JSON per item). Writes .cache/data-audit-report.json
// and prints a summary. Nothing is changed in web/src/data.
//
// What is compared:
//  characters: level curves (type and initial value), the curve tables (Lv1..100), ascension bonuses per phase,
//              flat base stats (e.g. Lauma's 200 EM), every talent param shown in the talent tables (all 15 levels),
//              and the numbers written in the passive/constellation texts and the engine's skillParam for them.
//  weapons:    base ATK and substat curves and initial values, ascension ATK, refinement texts (numbers per rank),
//              and the refinement values the engine uses (gear.json) against those texts.
//  sets:       the numbers in 2/4-piece texts, and the constants the engine uses (gear.json) against them.

import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
// <repo>/.cache/yatta; a clone kept inside .cache (like .cache/audit-work) shares its parent's
const CACHE = existsSync(join(root, '.cache')) ? join(root, '.cache', 'yatta') : join(root, '..', 'yatta')
mkdirSync(CACHE, { recursive: true })
const refresh = process.argv.includes('--refresh')
const data = (f) => JSON.parse(readFileSync(join(root, 'web/src/data', f), 'utf8'))

const API = 'https://gi.yatta.moe/api/v2'
async function get(path) {
  const file = join(CACHE, path.replace(/[/?=&]/g, '_') + '.json')
  if (!refresh && existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'))
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(`${API}/${path}`, { headers: { 'user-agent': 'data-audit' } })
      if (r.status === 404) return null
      if (!r.ok) throw new Error(`${r.status}`)
      const j = await r.json()
      writeFileSync(file, JSON.stringify(j))
      return j
    } catch (e) {
      if (i === 3) throw new Error(`${path}: ${e.message}`)
      await new Promise((res) => setTimeout(res, 1000 * 2 ** i))
    }
  }
}
async function pool(items, n, fn) {
  const out = []
  let i = 0
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]) } }))
  return out
}

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '')
const close = (a, b, rel = 1e-4) => Math.abs(a - b) <= Math.max(1e-6, rel * Math.max(Math.abs(a), Math.abs(b)))
const issues = []
const add = (kind, key, what, ours, theirs, note) => issues.push({ kind, key, what, ours, theirs, ...(note ? { note } : {}) })

// game FIGHT_PROP -> our stat keys
const PROP = {
  FIGHT_PROP_BASE_HP: 'hp', FIGHT_PROP_BASE_ATTACK: 'atk', FIGHT_PROP_BASE_DEFENSE: 'def',
  FIGHT_PROP_HP_PERCENT: 'hp_', FIGHT_PROP_ATTACK_PERCENT: 'atk_', FIGHT_PROP_DEFENSE_PERCENT: 'def_',
  FIGHT_PROP_CRITICAL: 'critRate_', FIGHT_PROP_CRITICAL_HURT: 'critDMG_', FIGHT_PROP_CHARGE_EFFICIENCY: 'enerRech_',
  FIGHT_PROP_ELEMENT_MASTERY: 'eleMas', FIGHT_PROP_HEAL_ADD: 'heal_', FIGHT_PROP_PHYSICAL_ADD_HURT: 'physical_dmg_',
  FIGHT_PROP_FIRE_ADD_HURT: 'pyro_dmg_', FIGHT_PROP_WATER_ADD_HURT: 'hydro_dmg_', FIGHT_PROP_GRASS_ADD_HURT: 'dendro_dmg_',
  FIGHT_PROP_ELEC_ADD_HURT: 'electro_dmg_', FIGHT_PROP_WIND_ADD_HURT: 'anemo_dmg_', FIGHT_PROP_ICE_ADD_HURT: 'cryo_dmg_',
  FIGHT_PROP_ROCK_ADD_HURT: 'geo_dmg_',
}

// ---------- numbers in a text ----------
// every number written in a description, as written (percentages stay as they read: "18%" -> 18), deduplicated
function numbers(text) {
  const s = String(text ?? '')
    .replace(/<[^>]+>/g, '')
    .replace(/\{LINK#[^}]*\}|\{\/LINK\}|#\{LAYOUT_MOBILE#[^}]*\}\{LAYOUT_PC#([^}]*)\}\{LAYOUT_PS#[^}]*\}/g, '$1')
    .replace(/\\n/g, ' ')
  const out = new Set()
  for (const m of s.matchAll(/\d+(?:[.,]\d+)?/g)) out.add(Number(m[0].replace(',', '.')))
  return out
}
const diffSets = (a, b) => [...a].filter((x) => ![...b].some((y) => close(x, y, 1e-3)))

// ---------- curves ----------
async function auditCurves() {
  const ours = data('curves.json')
  for (const [kind, path] of [['char', 'static/avatarCurve'], ['weapon', 'static/weaponCurve']]) {
    const y = (await get(path)).data
    for (const [curve, arr] of Object.entries(ours[kind])) {
      for (let lv = 1; lv < arr.length; lv++) {
        const t = y[lv]?.curveInfos?.[curve]
        if (t === undefined) { add('curve', curve, `Lv${lv}`, arr[lv], 'missing'); continue }
        if (!close(arr[lv], t, 1e-6)) add('curve', curve, `Lv${lv}`, arr[lv], t)
      }
    }
  }
}

// ---------- characters ----------
const TRAVELER_ELE = { Anemo: 'anemo', Geo: 'geo', Electro: 'electro', Dendro: 'dendro', Hydro: 'hydro', Pyro: 'pyro', Cryo: 'cryo' }
async function auditChars() {
  const list = (await get('en/avatar')).data.items
  const byName = new Map(Object.entries(list).map(([id, v]) => [norm(v.name), id]))
  const index = data('characterIndex.json')
  const res = await pool(index, 6, async (c) => {
    const ours = data(`characters/${c.key}.json`)
    let id = byName.get(norm(c.name.en))
    const trav = c.key.match(/^Traveler(\w+)$/)
    if (trav) id = `10000007-${TRAVELER_ELE[trav[1]]}`
    if (!id) { add('char', c.key, 'not found in Yatta', c.name.en, null); return }
    const y = (await get(`en/avatar/${id}`))?.data
    if (!y) { add('char', c.key, 'no Yatta detail', id, null); return }
    return [c.key, ours, y, id]
  })
  for (const r of res.filter(Boolean)) auditChar(...r)
}

function auditChar(key, ours, y, id) {
  const up = y.upgrade
  // level curves
  for (const p of up.prop) {
    const k = PROP[p.propType]
    const lc = ours.lvlCurves.find((x) => x.key === k)
    if (!lc) { add('char', key, `lvlCurve ${k}`, null, p.initValue); continue }
    if (lc.curve !== p.type) add('char', key, `curve type ${k}`, lc.curve, p.type)
    if (!close(lc.base, p.initValue, 1e-6)) add('char', key, `base ${k} (Lv1)`, lc.base, p.initValue)
  }
  // flat base stats
  const other = Object.fromEntries(Object.entries(up.propOther ?? {}).map(([k, v]) => [PROP[k] ?? k, v]))
  for (const k of new Set([...Object.keys(other), ...Object.keys(ours.baseStats ?? {})])) {
    if (!close(other[k] ?? 0, ours.baseStats?.[k] ?? 0)) add('char', key, `flat base ${k}`, ours.baseStats?.[k] ?? 0, other[k] ?? 0)
  }
  // ascension bonuses per phase
  const asc = {}
  for (const ph of up.promote) for (const [p, v] of Object.entries(ph.addProps ?? {})) (asc[PROP[p] ?? p] ??= [])[ph.promoteLevel] = v
  for (const k of new Set([...Object.keys(asc), ...Object.keys(ours.ascensionBonus)])) {
    for (let ph = 0; ph <= 6; ph++) {
      const a = ours.ascensionBonus[k]?.[ph] ?? 0
      const b = asc[k]?.[ph] ?? 0
      if (!close(a, b)) add('char', key, `ascension ${k} phase ${ph}`, a, b)
    }
  }
  // talents: every param the tables show, all levels
  const ytal = Object.values(y.talent)
  const active = ytal.filter((t) => t.type === 0 || t.type === 1)
  // Yatta lists auto, skill, (alt sprint), burst: burst is the type-1 entry, auto/skill the first two type-0
  const yt = { auto: active.filter((t) => t.type === 0)[0], skill: active.filter((t) => t.type === 0)[1], burst: active.find((t) => t.type === 1) }
  for (const [tk, t] of Object.entries(ours.talents)) {
    const yy = yt[tk]
    if (!yy) { add('char', key, `talent ${tk}`, 'present', 'missing'); continue }
    if (norm(t.name.en) !== norm(yy.name)) add('char', key, `talent ${tk} name`, t.name.en, yy.name, 'name only')
    const promote = yy.promote ?? {}
    for (const row of t.rows) {
      const raws = [...row.encoding.matchAll(/\{\{(\d+)/g)].map((m) => Number(m[1]))
      row.parts.forEach((part, pi) => {
        const raw = raws[pi]
        for (let L = 1; L <= 15; L++) {
          const theirs = promote[L]?.params?.[raw]
          const mine = part.values?.[L - 1]
          if (theirs === undefined) continue
          if (mine == null || !close(mine, theirs, 1e-5)) {
            add('char', key, `${tk} "${row.label.en}" Lv${L}`, mine, theirs)
            break // one line per row is enough
          }
        }
      })
    }
  }
  // passives and constellations: numbers written in the texts
  const passOrder = ytal.filter((t) => t.type === 2)
  const ourPass = ['passive1', 'passive2', 'passive3', 'passive'].map((k) => [k, ours.passives[k]]).filter(([, v]) => v?.description?.en)
  for (const [k, p] of ourPass) {
    const yy = passOrder.find((t) => norm(t.name) === norm(p.name.en))
    if (!yy) { add('char', key, `${k} "${p.name.en}"`, 'present', 'no Yatta passive with this name'); continue }
    cmpText(key, k, p.description.en, yy.description)
  }
  const ycons = Object.values(y.constellation ?? {})
  for (let i = 1; i <= 6; i++) {
    const p = ours.passives[`constellation${i}`]
    const yy = ycons[i - 1]
    if (!p?.description?.en || !yy) { if (yy) add('char', key, `C${i}`, 'missing', yy.name); continue }
    if (norm(p.name.en) !== norm(yy.name)) add('char', key, `C${i} name`, p.name.en, yy.name, 'name only')
    cmpText(key, `C${i}`, p.description.en, yy.description)
  }
  // the engine's passive/constellation params must be written somewhere in the game text
  const texts = {}
  for (const t of passOrder) texts[norm(t.name)] = numbers(t.description)
  const pIdx = { passive1: 0, passive2: 1, passive3: 2, passive: 3 }
  for (const [k, arr] of Object.entries(ours.skillParam ?? {})) {
    let ynums
    if (k.startsWith('constellation')) ynums = numbers(ycons[Number(k.slice(-1)) - 1]?.description)
    else if (k in pIdx) { const p = ours.passives[k]; ynums = p?.name?.en ? texts[norm(p.name.en)] : undefined }
    else continue
    if (!ynums) continue
    for (const v of arr.flat(2)) {
      if (typeof v !== 'number' || v === 0 || v === 1) continue
      if (![...ynums].some((n) => close(n, v, 1e-3) || close(n, v * 100, 1e-3) || close(n, v * 1000, 1e-3))) add('char', key, `skillParam ${k}`, v, [...ynums].join(' '), 'value not in game text (check by hand)')
    }
  }
}
function cmpText(key, what, ourText, yText) {
  const a = numbers(ourText), b = numbers(yText)
  const onlyOurs = diffSets(a, b), onlyTheirs = diffSets(b, a)
  if (onlyOurs.length || onlyTheirs.length) add('char', key, `${what} text numbers`, onlyOurs.join(' '), onlyTheirs.join(' '))
}

// ---------- weapons ----------
async function auditWeapons() {
  const list = (await get('en/weapon')).data.items
  // skins share the weapon's name (Exaiphanes Blade): only real weapons
  const byName = new Map(Object.entries(list).filter(([, v]) => !v.isWeaponSkin).map(([id, v]) => [norm(v.name), id]))
  const ours = data('weapons.json')
  const gear = data('gear.json').weapons
  const res = await pool(Object.values(ours), 6, async (w) => {
    const id = byName.get(norm(w.name.en))
    if (!id) { add('weapon', w.key, 'not found in Yatta', w.name.en, null); return }
    return [w, (await get(`en/weapon/${id}`))?.data]
  })
  for (const [w, y] of res.filter(Boolean)) {
    if (!y?.upgrade) { add('weapon', w.key, 'no Yatta detail', y ? Object.keys(y).join(',') : null, null); continue }
    const up = y.upgrade
    for (const p of up.prop) {
      if (!p.propType) continue
      const k = PROP[p.propType]
      const lc = w.lvlCurves.find((x) => x.key === k)
      if (!lc) { add('weapon', w.key, `lvlCurve ${k}`, w.lvlCurves.map((x) => x.key).join(','), p.propType); continue }
      if (lc.curve !== p.type) add('weapon', w.key, `curve type ${k}`, lc.curve, p.type)
      if (!close(lc.base, p.initValue, 1e-6)) add('weapon', w.key, `base ${k} (Lv1)`, lc.base, p.initValue)
    }
    for (const lc of w.lvlCurves) if (!up.prop.some((p) => PROP[p.propType] === lc.key)) add('weapon', w.key, `lvlCurve ${lc.key}`, lc.base, 'not in game data')
    const asc = {}
    for (const ph of up.promote) for (const [p, v] of Object.entries(ph.addProps ?? {})) (asc[PROP[p] ?? p] ??= [])[ph.promoteLevel] = v
    for (const k of new Set([...Object.keys(asc), ...Object.keys(w.ascensionBonus)])) {
      const n = Math.max(asc[k]?.length ?? 0, w.ascensionBonus[k]?.length ?? 0)
      for (let ph = 0; ph < n; ph++) {
        const a = w.ascensionBonus[k]?.[ph] ?? 0, b = asc[k]?.[ph] ?? 0
        if (!close(a, b)) add('weapon', w.key, `ascension ${k} phase ${ph}`, a, b)
      }
    }
    // refinement texts
    const affix = Object.values(y.affix ?? {})[0]
    const ytexts = affix ? Object.values(affix.upgrade) : []
    if (w.rarity >= 3) {
      if (!ytexts.length && w.passive?.en?.some(Boolean)) add('weapon', w.key, 'passive', 'present', 'no affix in Yatta')
      ytexts.forEach((t, r) => {
        const mine = w.passive?.en?.[r]
        if (!mine) { add('weapon', w.key, `R${r + 1} text`, 'missing', 'present'); return }
        const a = numbers(mine), b = numbers(t)
        const oa = diffSets(a, b), ob = diffSets(b, a)
        if (oa.length || ob.length) add('weapon', w.key, `R${r + 1} text numbers`, oa.join(' '), ob.join(' '))
      })
    }
    // engine refinement arrays vs the texts
    const g = gear[w.key]
    if (g && ytexts.length) {
      const nums = ytexts.map(numbers)
      for (const l of refLists(g)) {
        for (let r = 1; r <= 5; r++) {
          const v = l[r]
          if (typeof v !== 'number' || v === 0) continue
          if (![...nums[r - 1]].some((n) => close(n, v, 1e-3) || close(n, v * 100, 1e-3))) {
            add('weapon', w.key, `engine R${r} value`, v, [...nums[r - 1]].join(' '), 'value not in game text (check by hand)')
            break
          }
        }
      }
    }
  }
}
// the per-refinement lists in a gear.json expression: subscript(read weapon.refinement) -> l:[-1, r1..r5]
function refLists(node, out = []) {
  if (Array.isArray(node)) { node.forEach((n) => refLists(n, out)); return out }
  if (node && typeof node === 'object') {
    if (node.op === 'subscript' && Array.isArray(node.l) && JSON.stringify(node.o).includes('refinement')) out.push(node.l)
    for (const v of Object.values(node)) refLists(v, out)
  }
  return out
}

// ---------- artifact sets ----------
async function auditSets() {
  const list = (await get('en/reliquary')).data.items
  const byName = new Map(Object.entries(list).map(([id, v]) => [norm(v.name), id]))
  const ours = data('artifactSets.json')
  const gear = data('gear.json').sets
  for (const [key, s] of Object.entries(ours)) {
    const id = byName.get(norm(s.name.en))
    if (!id) { add('set', key, 'not found in Yatta', s.name.en, null); continue }
    const y = (await get(`en/reliquary/${id}`))?.data
    const yAff = Object.values(y?.affixList ?? {})
    const ourEff = s.effects?.en ?? {}
    const pieces = Object.keys(ourEff).sort()
    pieces.forEach((pc, i) => {
      const t = yAff[i]
      if (!t) { add('set', key, `${pc}-piece`, 'present', 'missing'); return }
      const a = numbers(ourEff[pc]), b = numbers(t)
      const oa = diffSets(a, b), ob = diffSets(b, a)
      if (oa.length || ob.length) add('set', key, `${pc}-piece text numbers`, oa.join(' '), ob.join(' '))
    })
    const g = gear[key]
    if (g) {
      const nums = new Set(yAff.flatMap((t) => [...numbers(t)]))
      for (const v of consts(g)) {
        if (v === 0 || v === 1 || v === 2 || v === 4 || v === -1) continue
        if (![...nums].some((n) => close(n, v, 1e-3) || close(n, v * 100, 1e-3))) add('set', key, 'engine constant', v, [...nums].join(' '), 'value not in game text (check by hand)')
      }
    }
  }
}
function consts(node, out = new Set()) {
  if (Array.isArray(node)) { node.forEach((n) => consts(n, out)); return out }
  if (node && typeof node === 'object') {
    if (node.op === 'const' && typeof node.v === 'number') out.add(node.v)
    for (const v of Object.values(node)) consts(v, out)
  }
  return out
}

const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7)
const steps = { curves: auditCurves, chars: auditChars, weapons: auditWeapons, sets: auditSets }
for (const [k, fn] of Object.entries(steps)) if (!only || only.split(',').includes(k)) { process.stderr.write(`${k}...\n`); await fn() }

const reportFile = join(CACHE, '..', 'data-audit-report.json')
writeFileSync(reportFile, JSON.stringify(issues, null, 1))
console.log(`report: ${reportFile}`)
const count = {}
for (const i of issues) count[`${i.kind}${i.note ? ' (' + i.note + ')' : ''}`] = (count[`${i.kind}${i.note ? ' (' + i.note + ')' : ''}`] ?? 0) + 1
console.log(count)
