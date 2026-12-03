// Audit of every numeric condition (kind 'stacks') of kits, weapons and sets: does each step of its dropdown change
// anything (stats of any member or any damage number), at each constellation / refinement. Run by hand:
//   STACKS_AUDIT=1 [STACKS_OUT=f.json] [STACKS_ONLY=Key,..] npx vitest run src/core/engine/stacksAudit.test.ts
import { writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import weaponsJson from '../../data/weapons.json'
import setsJson from '../../data/artifactSets.json'
import { buffCtx, cappedCond, computeTeamStats, condKey, teamBuffs } from './aggregate'
import { evalHit, lunarReactionPart, REACTIONS_FOR, talentHit, TRANSFORMATIVE, transformativeHit, type Transformative } from './damage'
import { getCharacter, getKit, getWeapon } from './registry'
import { rowCtx, rowLevel, rowsOf } from './rows'
import type { CondDef, Element, MemberInput, Stats, TeamCtx } from './types'
import { goProcs } from '../gear/goGear'
import { KITS } from '../kits'
import { LUNARS } from '../kits/util'
import { defaultMember } from '../../app/state'

const RUN = !!process.env.STACKS_AUDIT
const ONLY = process.env.STACKS_ONLY?.split(',')
const ENEMY = { level: 100, res: 0.1 }

type Print = { stats: Stats[]; dmg: Record<string, number> }
function print(ctx: TeamCtx): Print {
  const ts = computeTeamStats(ctx)
  const dmg: Record<string, number> = {}
  ctx.members.forEach((m, i) => {
    if (m.ghost) return
    const bc = buffCtx(ctx, ts, i)
    const ele = getCharacter(m.key).element as Element
    for (const p of goProcs(bc, (k) => getWeapon(k).name as { en: string; ru: string }))
      dmg[`${i}:proc:${p.id}`] = talentHit(ts.total[i], (p.ele ?? ele) as Element, 'other', p.base, ctx.enemy, m.level).avg
    for (const row of rowsOf(ctx, i)) {
      const h = row.hit, hc = rowCtx(ctx, ts, i, row, bc)
      if (h.enabled && !h.enabled(hc)) { dmg[`${i}:${h.id}`] = -1; continue }
      const lv = rowLevel(ctx, ts, row)
      for (const rx of [undefined, ...(REACTIONS_FOR[h.element] ?? [])])
        dmg[`${i}:${h.id}:${rx ?? ''}`] = evalHit(h, ts.total[i], h.extra?.(hc), lv, ctx.enemy, m.level, h.special?.(hc) ?? 1, rx).avg
    }
    for (const r of Object.keys(TRANSFORMATIVE) as Transformative[]) {
      if (r === 'swirl') for (const x of ['pyro', 'hydro', 'electro', 'cryo'] as Element[]) dmg[`${i}:swirl${x}`] = transformativeHit(ts.total[i], r, m.level, ctx.enemy, x)
      else dmg[`${i}:${r}`] = transformativeHit(ts.total[i], r, m.level, ctx.enemy)
    }
    for (const l of LUNARS) { const p = lunarReactionPart(ts.total[i], l, m.level, ctx.enemy); dmg[`${i}:${l}`] = p.plain * (1 + p.cr * p.cd) }
  })
  return { stats: ts.total, dmg }
}

const differs = (a = 0, b = 0) => Math.abs(a - b) > 1e-9 * Math.max(1, Math.abs(a), Math.abs(b))
function diff(a: Print, b: Print) {
  const stats = new Set<string>()
  a.stats.forEach((s, i) => { for (const k of new Set([...Object.keys(s), ...Object.keys(b.stats[i])])) if (differs(s[k], b.stats[i][k])) stats.add(k) })
  let dmg = 0
  for (const k of new Set([...Object.keys(a.dmg), ...Object.keys(b.dmg)])) if (differs(a.dmg[k], b.dmg[k])) dmg++
  return { stats: [...stats], dmg }
}

/** the step from v-1 to v changes nothing in any of these parties */
function deadSteps(parties: TeamCtx[], key: string, max: number): { dead: number[]; statOnly: Record<number, string[]> } {
  const alive = new Set<number>(), statOnly: Record<number, string[]> = {}
  // long ranges (Fanfare 0..400): sampled
  const vs = max <= 20 ? Array.from({ length: max }, (_, i) => i + 1) : [...new Set([1, 2, 3, ...Array.from({ length: 21 }, (_, i) => Math.round((i * max) / 20)), max])].filter((v) => v > 0).sort((a, b) => a - b)
  for (const p of parties) {
    let prev = print({ ...p, conds: { ...p.conds, [key]: 0 } })
    for (const v of vs) {
      const cur = print({ ...p, conds: { ...p.conds, [key]: v } })
      const d = diff(prev, cur)
      if (d.dmg) alive.add(v)
      else if (d.stats.length) statOnly[v] = [...new Set([...(statOnly[v] ?? []), ...d.stats])]
      prev = cur
    }
  }
  const dead = vs.filter((v) => !alive.has(v))
  for (const v of Object.keys(statOnly)) if (alive.has(+v)) delete statOnly[+v]
  return { dead, statOnly }
}

const member = (key: string, cons = 0, patch: Partial<MemberInput> = {}): MemberInput => ({ ...defaultMember(key), mode: 'kqm', constellation: cons, ...patch })
const ELE_FILL: Record<string, string> = { pyro: 'Bennett', hydro: 'Xingqiu', electro: 'Fischl', dendro: 'Nahida', cryo: 'Kaeya', anemo: 'Sucrose', geo: 'Zhongli' }
const MONO: Record<string, string[]> = {
  pyro: ['Bennett', 'Xiangling', 'Thoma', 'Amber'], hydro: ['Xingqiu', 'Barbara', 'Mona', 'Candace'], electro: ['Fischl', 'Lisa', 'Beidou', 'Dori'],
  dendro: ['Nahida', 'Collei', 'Yaoyao', 'Kirara'], cryo: ['Kaeya', 'Diona', 'Chongyun', 'Rosaria'], anemo: ['Sucrose', 'Sayu', 'Faruzan', 'Lynette'],
  geo: ['Zhongli', 'Noelle', 'Ningguang', 'YunJin'],
}
/** solo (Moonsign and Hexerei counts by hand, as Alchemy), with three teammates of other elements, mono-element */
function parties(m: MemberInput): TeamCtx[] {
  const ele = getCharacter(m.key).element
  const base = { active: 0, conds: {}, enemy: ENEMY, counts: { moonsign: 2, hexerei: 2 } }
  const mixed = ['pyro', 'hydro', 'electro', 'dendro', 'cryo'].filter((e) => e !== ele).slice(0, 3).map((e) => ELE_FILL[e]).filter((k) => k !== m.key)
  const mono = MONO[ele]?.filter((k) => k !== m.key).slice(0, 3) ?? []
  return [
    { ...base, members: [m] },
    { ...base, members: [m, ...mixed.map((k) => member(k))] },
    { ...base, members: [m, ...mono.map((k) => member(k))] },
  ]
}

interface At { dead: number[]; statOnly: Record<number, string[]>; cap?: number }
interface Entry { source: string; owner: string; id: string; label: string; max: number; options?: boolean; at: Record<string, At> }
const stackConds = (ctx: TeamCtx, ownerIdx: number, filter: (b: { id: string }) => boolean) => {
  const out = new Map<string, CondDef & { buffLabel: string; cap?: number }>()
  for (const { owner, buff } of teamBuffs(ctx)) {
    if (owner !== ownerIdx || !filter(buff)) continue
    for (const c of [buff.cond, ...(buff.conds ?? [])])
      if (c?.kind === 'stacks') out.set(condKey(ctx, owner, c.id), { ...c, buffLabel: buff.label.en, cap: c.maxFor ? cappedCond(c, ctx, owner).max : undefined })
  }
  return out
}

/** the parties with the owner's other conditions moved: as they default, the other counts at 0 (a shared cap, as
 * Tulaytullah's 48%), every toggle on (a count gated by a state, as Cyno's C2 in Radiance) */
function variants(ps: TeamCtx[], key: string, filter: (b: { id: string }) => boolean): TeamCtx[] {
  const others: Record<string, number> = {}, toggles: Record<string, boolean> = {}
  for (const { owner, buff } of teamBuffs(ps[1])) {
    if (owner !== 0 || !filter(buff)) continue
    for (const c of [buff.cond, ...(buff.conds ?? [])]) {
      if (!c) continue
      const k = condKey(ps[1], 0, c.id)
      if (k === key) continue
      if (c.kind === 'stacks') others[k] = 0
      else toggles[k] = true
    }
  }
  return ps.flatMap((p) => [p, { ...p, conds: { ...p.conds, ...others } }, { ...p, conds: { ...p.conds, ...toggles } }])
}

describe.runIf(RUN)('stacks audit', () => {
  const out: Entry[] = []
  it('character kits at C0..C6', () => {
    for (const key of Object.keys(KITS)) {
      if (ONLY && !ONLY.includes(key)) continue
      const entries = new Map<string, Entry>()
      for (let cons = 0; cons <= 6; cons++) {
        const m = member(key, cons)
        const ps = parties(m)
        const kitIds = new Set((getKit(key)?.buffs ?? []).map((b) => b.id))
        for (const [k, c] of stackConds(ps[1], 0, (b) => kitIds.has(b.id))) {
          const e = entries.get(k) ?? { source: 'kit', owner: key, id: k, label: `${c.buffLabel}: ${c.label.en}`, max: c.max ?? 1, options: !!c.options, at: {} }
          e.at[`C${cons}`] = { ...deadSteps(variants(ps, k, (b) => kitIds.has(b.id)), k, c.max ?? 1), cap: c.cap }
          entries.set(k, e)
        }
      }
      out.push(...entries.values())
    }
  }, 3_600_000)

  const HOLDERS: Record<string, string[]> = {
    sword: ['Kaeya', 'Bennett'], claymore: ['Beidou', 'Xinyan'], polearm: ['Xiangling', 'Shenhe'],
    bow: ['Fischl', 'Amber'], catalyst: ['Lisa', 'Barbara'],
  }
  it('weapons at R1..R5', () => {
    const weapons = weaponsJson as unknown as Record<string, { weaponType: string }>
    for (const [wk, w] of Object.entries(weapons)) {
      if (ONLY && !ONLY.includes(wk)) continue
      const entries = new Map<string, Entry>()
      for (let r = 1; r <= 5; r++)
        for (const h of HOLDERS[w.weaponType] ?? []) {
          const base = member(h, 0)
          const m = { ...base, weapon: { key: wk, level: 90, refinement: r }, artifacts: { ...base.artifacts, sets: {} } }
          const ps = parties(m)
          const kitIds = new Set((getKit(h)?.buffs ?? []).map((b) => b.id))
          for (const [k, c] of stackConds(ps[1], 0, (b) => !kitIds.has(b.id))) {
            if (k.startsWith('team.')) continue
            const id = k.slice(h.length + 1)
            const e = entries.get(id) ?? { source: 'weapon', owner: wk, id, label: `${c.buffLabel}: ${c.label.en}`, max: c.max ?? 1, options: !!c.options, at: {} }
            const prev = e.at[`R${r}`]
            const d = deadSteps(variants(ps, k, (b) => !kitIds.has(b.id)), k, c.max ?? 1)
            // dead only where dead for every holder
            e.at[`R${r}`] = prev ? { dead: prev.dead.filter((v) => d.dead.includes(v)), statOnly: { ...prev.statOnly, ...d.statOnly } } : d
            entries.set(id, e)
          }
        }
      out.push(...entries.values())
    }
  }, 3_600_000)

  it('artifact sets', () => {
    const sets = setsJson as unknown as Record<string, unknown>
    const holders = ['Kaeya', 'Bennett', 'Fischl', 'Xingqiu']
    for (const sk of Object.keys(sets)) {
      if (ONLY && !ONLY.includes(sk)) continue
      const entries = new Map<string, Entry>()
      for (const h of holders) {
        const base = member(h, 0)
        const m = { ...base, weapon: { key: 'DullBlade', level: 1, refinement: 1 }, artifacts: { ...base.artifacts, sets: { [sk]: 4 } } }
        if (getCharacter(h).weaponType !== 'sword') m.weapon = { key: { claymore: 'WasterGreatsword', polearm: 'BeginnersProtector', bow: 'HuntersBow', catalyst: 'ApprenticesNotes' }[getCharacter(h).weaponType as 'bow']!, level: 1, refinement: 1 }
        const ps = parties(m)
        const kitIds = new Set((getKit(h)?.buffs ?? []).map((b) => b.id))
        for (const [k, c] of stackConds(ps[1], 0, (b) => !kitIds.has(b.id))) {
          if (k.startsWith('team.')) continue
          const id = k.slice(h.length + 1)
          const e = entries.get(id) ?? { source: 'set', owner: sk, id, label: `${c.buffLabel}: ${c.label.en}`, max: c.max ?? 1, options: !!c.options, at: {} }
          const prev = e.at['4pc']
          const d = deadSteps(variants(ps, k, (b) => !kitIds.has(b.id)), k, c.max ?? 1)
          e.at['4pc'] = prev ? { dead: prev.dead.filter((v) => d.dead.includes(v)), statOnly: { ...prev.statOnly, ...d.statOnly } } : d
          entries.set(id, e)
        }
      }
      out.push(...entries.values())
    }
  }, 3_600_000)

  it('write', () => {
    if (process.env.STACKS_OUT) writeFileSync(process.env.STACKS_OUT, JSON.stringify(out, null, 1))
    const bad = out.filter((e) => Object.values(e.at).some((x) => x.dead.length))
    console.log(`${out.length} numeric conditions, ${bad.length} with a step that changes nothing somewhere`)
  })
})

// Which of the owner's rows each numeric condition reaches (0 against its top), at C0 and C6: a row the game's text
// covers but the kit leaves out shows here. STACKS_ROWS=1 [STACKS_ONLY=..] [STACKS_ROWS_OUT=f.json]
describe.runIf(!!process.env.STACKS_ROWS)('stacks rows', () => {
  it('rows each condition changes', () => {
    const out: { owner: string; id: string; cons: number; stats: string[]; changed: string[]; same: string[] }[] = []
    for (const key of Object.keys(KITS)) {
      if (ONLY && !ONLY.includes(key)) continue
      for (const cons of [0, 6]) {
        const m = member(key, cons)
        const p = parties(m)[1]
        const kitIds = new Set((getKit(key)?.buffs ?? []).map((b) => b.id))
        for (const [k, c] of stackConds(p, 0, (b) => kitIds.has(b.id))) {
          const top = c.cap ?? c.max ?? 1
          const a = print({ ...p, conds: { ...p.conds, [k]: 0 } }), b = print({ ...p, conds: { ...p.conds, [k]: top } })
          const changed: string[] = [], same: string[] = []
          for (const r of Object.keys(a.dmg)) {
            if (!r.startsWith('0:') || !r.endsWith(':')) continue
            ;(differs(a.dmg[r], b.dmg[r]) ? changed : same).push(r.slice(2, -1))
          }
          out.push({ owner: key, id: c.id, cons, stats: diff(a, b).stats, changed, same })
        }
      }
    }
    if (process.env.STACKS_ROWS_OUT) writeFileSync(process.env.STACKS_ROWS_OUT, JSON.stringify(out, null, 1))
  }, 3_600_000)
})

// Regression check (runs with the suite): a count's picker never offers a top value that changes nothing. For every
// kit's count at C0 and C6, the step up to its cap (maxFor, else max) must change some stat or damage number, and a cap
// below the fixed max must be clamped by the buff (the step above it changes nothing).
/** tops that change nothing for a reason of the game, not of the picker */
const TOP_PLATEAU: Record<string, string> = {
  'Clorinde.a4BondChanges@6': 'CRIT Rate already at 100% with C6 in the test build',
  'Mitya.a4Stacks@0': 'CRIT Rate already at 100% in the test build', 'Mitya.a4Stacks@6': 'same',
  'Cyno.c2TwrStacks@6': 'needs a Polestar Field (Cryo and Electro in the party), not in the test party',
  'Iansan.burstNs@0': "the Burst's ATK bonus reaches its talent-level limit at 41 points with the test build's ATK",
}
describe('stack pickers', () => {
  it('every count of a kit changes something at its top, and stops at its cap', () => {
    const bad: string[] = []
    for (const key of Object.keys(KITS)) {
      for (const cons of [0, 6]) {
        const m = member(key, cons)
        const ps = parties(m)
        const kitIds = new Set((getKit(key)?.buffs ?? []).map((b) => b.id))
        for (const [k, c] of stackConds(ps[1], 0, (b) => kitIds.has(b.id))) {
          if (c.options) continue
          const top = c.cap ?? c.max ?? 1
          if (top <= 0 || TOP_PLATEAU[`${k}@${cons}`]) continue
          const vs = variants(ps, k, (b) => kitIds.has(b.id))
          const at = (p: TeamCtx, v: number) => print({ ...p, conds: { ...p.conds, [k]: v } })
          const moves = (a: number, b: number) => vs.some((p) => { const d = diff(at(p, a), at(p, b)); return d.dmg > 0 || d.stats.length > 0 })
          if (!moves(top - 1, top)) bad.push(`${k} C${cons}: ${top - 1} -> ${top} changes nothing`)
          if (c.cap !== undefined && c.cap < (c.max ?? 1) && moves(c.cap, c.cap + 1)) bad.push(`${k} C${cons}: above the cap ${c.cap} still counts`)
        }
      }
    }
    expect(bad).toEqual([])
  }, 120_000)
})
