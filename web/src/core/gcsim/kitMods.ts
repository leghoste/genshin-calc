// A character's own conditions that no rule maps to a gcsim status (a stack count, "after the Skill", "enemy affected
// by Pyro"...) keep their defaults in a rotation, which stand for the best case. gcsim lists the modifiers a hit had
// with their values under the character's name ("aloy-coil-stacks: dmg% 0.2"): a condition's state that gives exactly
// those values on the hitter is the state gcsim had, and a condition whose effect no listed modifier shows was off.
import { computeTeamStats } from '../engine/aggregate'
import { getKit } from '../engine/registry'
import type { CondDef, Conds, TeamCtx } from '../engine/types'
import { gcsimChar } from './config'
import { STAT_OF } from './gearMods'

/** states of the account, not of the fight (quest unlocks, the Traveler's resonances and rewards): gcsim has them in
 * the character's own stats, under no modifier */
const STANDING = /^(lock[A-Z]|bonusRewards$|traveler)/
/** modifiers whose amounts gearMods' charTimed reads into conditions of their own */
// (and the Polestar Field's bonuses, which are the team's: charSpecs reads them into team.polestarStacks)
const ELSEWHERE = new Set(['iansan-burst-buff', 'illuga-song', 'grace-of-kenosis', 'nicole-c2', 'xianyun-a1-buff', 'nahida-a1', 'rosaria-a4', 'dmc-a4', 'tighnari-a4', 'polestar-field-cryo', 'polestar-field-electro', 'polestar-field-phys-shred'])
type Hit = { mods?: string[]; modStats?: Record<string, Record<string, number>> }
const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-4, 0.02 * Math.abs(b))
/** gcsim's stat name against this engine's key ("dmg%" is any DMG bonus, "amount" an enemy RES or DEF change) */
const same = (g: string, k: string) => (STAT_OF[g]?.includes(k) ? true
  : g === 'dmg%' ? k.endsWith('dmg_') : g === 'cr' ? k.endsWith('critRate_') : g === 'cd' ? k.endsWith('critDMG_')
    : g === 'amount' ? /enemyRes_$/.test(k) : g === 'defAmount' ? k === 'enemyDefRed_' : false)

/** stats gcsim lists among a hit's modifiers; a bonus to one reaction's damage or crit never shows there */
const PLAIN = new Set([...Object.values(STAT_OF).flat(), 'dmg_', 'all_dmg_', 'normal_dmg_', 'charged_dmg_', 'plunging_dmg_', 'skill_dmg_', 'burst_dmg_'])
const listed = (k: string) => PLAIN.has(k) || /^[a-z]+_enemyRes_$|^enemyDefRed_$/.test(k)

/** For one gcsim hit: the states of the team's unmapped own conditions that its listed modifiers show.
 * `mapped`: condition keys a status rule already decides; `handled`: gcsim modifier names those rules read. */
export function kitInfer(team: TeamCtx, mapped: Set<string>, handled: Set<string>): (hit: Hit | undefined, hitter: number, active: number) => Conds {
  const names = team.members.map((m) => [...new Set([gcsimChar(m.key), m.key.toLowerCase(), ...m.key.split(/(?=[A-Z])/).map((x) => x.toLowerCase())].filter((x): x is string => !!x && x.length > 2 && x !== 'traveler'))])
  const open = team.members.map((m) => {
    const seen = new Set<string>(), out: { key: string; states: (number | boolean)[]; ids: Set<string>; tag: string }[] = []
    for (const b of getKit(m.key)?.buffs ?? []) for (const c of [b.cond, ...(b.conds ?? [])] as (CondDef | undefined)[]) {
      const key = c ? `${m.key}.${c.id}` : ''
      if (c && seen.has(c.id)) out.find((x) => x.key === key)?.ids.add(b.id)
      if (!c || c.id.startsWith('team.') || c.options || seen.has(c.id) || STANDING.test(c.id)) continue
      seen.add(c.id)
      if (mapped.has(key)) continue
      // (the constellation or passive the buff belongs to: gcsim names its modifiers after it, "yelan-c4")
      const tag = b.minConst ? `c${b.minConst}` : b.minAsc ? `a${b.minAsc}` : ''
      if (c.kind === 'toggle') out.push({ key, states: [true], ids: new Set([b.id]), tag })
      else if ((c.max ?? 0) > 0 && c.max! <= 50) out.push({ key, states: Array.from({ length: c.max! }, (_, i) => i + 1), ids: new Set([b.id]), tag })
    }
    return out
  })
  if (!open.some((x) => x.length)) return () => ({})
  const tagOf = new Map(open.flat().map((c) => [c.key, c.tag]))
  const off: Conds = {}
  for (const l of open) for (const c of l) off[c.key] = c.states[0] === true ? false : 0
  type Delta = { key: string; v: number | boolean; vals: [string, number][] }
  type Info = { tops: Delta[]; at: (key: string, v: number | boolean) => Delta | undefined; states: Map<string, (number | boolean)[]> }
  const cache = new Map<string, Info>()
  // (the team's stats do not depend on who hits: one computation per on-field character and state)
  const memo = new Map<string, ReturnType<typeof computeTeamStats>['applied']>()
  const applied = (active: number, conds: Conds) => {
    const k = `${active}|${JSON.stringify(conds)}`
    let v = memo.get(k)
    if (!v) { v = computeTeamStats({ ...team, active, conds }).applied; memo.set(k, v) }
    return v
  }
  const own = (i: number, hitter: number, active: number, conds: Conds, ids?: Set<string>) => {
    const sum: Record<string, number> = {}
    for (const a of applied(active, conds)[hitter] ?? []) if (a.owner === i && !a.id.startsWith('go.') && (!ids || ids.has(a.id))) for (const [k, v] of Object.entries(a.stats)) sum[k] = (sum[k] ?? 0) + (Number(v) || 0)
    return sum
  }
  const diff = (s: Record<string, number>, z: Record<string, number>) => Object.keys({ ...z, ...s }).map((k) => [k, Math.abs((s[k] ?? 0) - (z[k] ?? 0))] as [string, number]).filter(([, x]) => x > 1e-9)
  const base: Conds = { ...team.conds, ...off }
  /** what member i's open conditions give the hitter: each one's effect at its top state, the lower states on demand */
  const deltas = (i: number, hitter: number, active: number): Info => {
    const ck = `${i}|${hitter}|${active}`
    const had = cache.get(ck)
    if (had) return had
    // (a condition that works only while another one is on, as Nicole's Guidance during her Grace: its effect is
    // taken with the member's other open conditions on)
    const full: Conds = { ...base }
    for (const c of open[i]) full[c.key] = c.states[c.states.length - 1]
    const one = new Map<string, Delta | undefined>()
    const at = (key: string, v: number | boolean) => {
      const k = `${key}|${v}`
      if (one.has(k)) return one.get(k)
      let vals = diff(own(i, hitter, active, { ...base, [key]: v }), own(i, hitter, active, base))
      if (!vals.length) vals = diff(own(i, hitter, active, { ...full, [key]: v }), own(i, hitter, active, { ...full, [key]: off[key] }))
      vals = vals.filter(([x]) => listed(x))
      const d = vals.length ? { key, v, vals } : undefined
      one.set(k, d)
      return d
    }
    const tops: Delta[] = [], states = new Map<string, (number | boolean)[]>()
    for (const c of open[i]) {
      const top = c.states[c.states.length - 1]
      // a condition whose own buffs give something outside those stats cannot be read from a hit's modifiers: it keeps
      // its state (what follows from its effect, as Gorou's flat DMG from the DEF his A1 gives, does not count)
      if (diff(own(i, hitter, active, { ...full, [c.key]: top }, c.ids), own(i, hitter, active, { ...full, [c.key]: off[c.key] }, c.ids)).some(([k]) => !listed(k))) continue
      const d = at(c.key, top)
      if (d) { tops.push(d); states.set(c.key, c.states) }
    }
    const info = { tops, at, states }
    cache.set(ck, info)
    return info
  }
  return (hit, hitter, active) => {
    const out: Conds = {}
    if (!hit?.mods) return out
    team.members.forEach((_, i) => {
      const info = deltas(i, hitter, active)
      if (!info.tops.length) return
      const valued = Object.entries(hit.modStats ?? {}).filter(([name]) => !handled.has(name) && !ELSEWHERE.has(name))
      const set: Conds = {}, blind = new Set<string>()
      for (const [name, rec] of valued) {
        // (an effect with a name of its own, as Nicole's "grace-of-kenosis", is tried too, yet decides nothing by not fitting)
        const mine = names[i].some((n) => name.startsWith(`${n}-`))
        if (!mine && names.some((l) => l.some((n) => name.startsWith(`${n}-`)))) continue
        // (an enemy modifier's "amount" is a DEF change when the hit lists it as "def:<name>", a RES change otherwise)
        const amt = hit.mods!.includes(`def:${name}`) ? 'defAmount' : 'amount'
        const seen = Object.entries(rec).filter(([k, v]) => k !== 'expiry_frame' && Math.abs(v) > 0).map(([k, v]) => [k === 'amount' ? amt : k, Math.abs(v)] as [string, number])
        if (!seen.length) continue
        // (only conditions that touch one of the modifier's stats can be it)
        // (a modifier named after a constellation or passive, "yelan-a1", is no other one's condition)
        const named = mine ? name.match(/-([ac]\d)(?:-|$)/)?.[1] : undefined
        const about = info.tops.filter((x) => (!named || !tagOf.get(x.key) || tagOf.get(x.key) === named) && seen.some(([g]) => x.vals.some(([k]) => same(g, k))))
        // (the nearest fit: Nicole's Guidance, 300 ATK, against her Grace's 306 from her ATK)
        let fit: Delta | undefined, err = Infinity
        for (const t of about) for (const v of info.states.get(t.key)!) {
          const x = info.at(t.key, v)
          if (!x || !seen.every(([g, y]) => x.vals.some(([k, z]) => same(g, k) && near(z, y)))) continue
          const e = Math.max(...seen.map(([g, y]) => Math.min(...x.vals.filter(([k]) => same(g, k)).map(([, z]) => Math.abs(z - y) / Math.max(Math.abs(y), 1e-9)))))
          if (e < err - 1e-12) { fit = x; err = e }
        }
        if (!fit) {
          // a valued modifier of this character on a stat one of its open conditions gives, at a value none of their
          // states gives: their states are not readable here
          if (mine) for (const x of about) blind.add(x.key)
          continue
        }
        if (typeof fit.v === 'boolean' || (typeof set[fit.key] === 'number' ? (set[fit.key] as number) : 0) < fit.v) set[fit.key] = fit.v
      }
      for (const t of info.tops) if (set[t.key] !== undefined || !blind.has(t.key)) out[t.key] = set[t.key] ?? off[t.key]
    })
    return out
  }
}
