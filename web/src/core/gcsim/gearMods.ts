// Weapon and set effects per hit from a gcsim run: gcsim lists, on every damage event, the modifiers active on that hit
// ("athousandblazingsuns-buff", "nob-4pc", "scroll-4pc-nightsoul-pyro", "vvhydro"...). Each is matched to the holder's
// weapon or set (key, or gcsim's short names) and to the condition of that item it stands for, so the hit gets the effect
// exactly when gcsim gave it. Stack conditions are set to their maximum when the effect is on (gcsim logs the value, not
// the count).
import type { Conds, TeamCtx } from '../engine/types'
import { goCondId, goSet, goWeapon } from '../gear/goGear'
import { computeTeamStats } from '../engine/aggregate'
import type { Query } from '../presets/gcsim'

const ALIAS: Record<string, string> = {
  nob: 'noblesseoblige', vv: 'viridescentvenerer', troupe: 'goldentroupe', mh: 'marechausseehunter', emblem: 'emblemofseveredfate',
  cw: 'crimsonwitchofflames', tom: 'tenacityofthemillelith', totm: 'tenacityofthemillelith', hod: 'heartofdepth', sr: 'shimenawasreminiscence',
  scroll: 'scrolloftheheroofcindercity', eternalflow: 'tomeoftheeternalflow', millennial: 'freedomsworn', freedom: 'freedomsworn',
  aquila: 'aquilafavonia', mistsplitter: 'mistsplitterreforged', vermillion: 'vermillionhereafter', echoes: 'echoesofanoffering',
}
const ELEMENTS = ['pyro', 'hydro', 'cryo', 'electro', 'anemo', 'geo', 'dendro']

interface Item { key: string; owner: number; conds: { id: string; states: string[] }[] }

/** the weapon/set items of the team that have conditions */
export function teamItems(team: TeamCtx): Item[] {
  const out: Item[] = []
  team.members.forEach((m, i) => {
    const w = goWeapon(m.weapon.key)
    if (w?.conds?.length) out.push({ key: m.weapon.key, owner: i, conds: w.conds })
    for (const [k, n] of Object.entries(m.artifacts.sets)) { const s = goSet(k); if (s?.conds?.length && n >= 2) out.push({ key: k, owner: i, conds: s.conds }) }
  })
  return out
}

/** item a gcsim modifier key belongs to, or undefined */
function itemOf(mod: string, items: Item[]): Item | undefined {
  const m = mod.toLowerCase()
  const head = m.split(/[-_ %]/)[0]
  const named = ALIAS[head] ?? (head.startsWith('vv') ? 'viridescentvenerer' : head)
  return items.find((it) => it.key.toLowerCase() === named) ?? items.find((it) => m.replace(/[^a-z]/g, '').startsWith(it.key.toLowerCase()))
}

/** conditions of `it` a modifier stands for: those naming its piece count or element, else all of them */
function condsFor(mod: string, it: Item): Item['conds'] {
  const m = mod.toLowerCase()
  const pc = m.match(/(\d)pc/)?.[1]
  const ele = ELEMENTS.find((e) => m.includes(e))
  let cs = it.conds
  if (pc) { const f = cs.filter((c) => c.id.toLowerCase().includes(pc) || c.id.toLowerCase().startsWith('set' + pc)); if (f.length) cs = f }
  if (ele) { const f = cs.filter((c) => c.id.toLowerCase().includes(ele)); if (f.length) cs = f }
  if (/nightsoul/.test(m)) { const f = cs.filter((c) => /nightsoul/i.test(c.id)); if (f.length) cs = f }
  else if (it.key === 'ScrollOfTheHeroOfCinderCity') cs = cs.filter((c) => !/nightsoul/i.test(c.id))
  return cs
}

/** A timeline `timed` part: every gear condition of the team, on for this hit when gcsim had its modifier on it. */
export function gearTimed(team: TeamCtx): (q: Query) => Conds {
  const items = teamItems(team)
  // a stack condition's count: gcsim logs the effect's value, so compare it with the value this item gives with only
  // that condition at full stacks; a modifier counts for the condition whose multiple it is
  const top = new Map<string, number>()
  const stackConds = items.flatMap((it) => it.conds.filter((c) => c.states.length > 1 && c.states.every((st, i) => st === String(i + 1))).map((c) => ({ it, c })))
  for (const { it, c } of stackConds) {
    const conds: Conds = { ...team.conds }
    for (const x of items) for (const d of x.conds) conds[`${team.members[x.owner].key}.${goCondId(x.key, d.id)}`] = false
    conds[`${team.members[it.owner].key}.${goCondId(it.key, c.id)}`] = c.states.length
    const base: Conds = { ...conds, [`${team.members[it.owner].key}.${goCondId(it.key, c.id)}`]: 0 }
    const val = (cs: Conds) => {
      const ts = computeTeamStats({ ...team, conds: cs })
      const out: Record<string, number> = {}
      for (const list of ts.applied) for (const a of list) if (a.owner === it.owner && (a.id === `go.${it.key}` || a.id === `go.${it.key}.team`)) for (const [k, v] of Object.entries(a.stats)) out[k] = Math.max(out[k] ?? 0, Math.abs(Number(v)) || 0)
      return out
    }
    const on = val(conds), off = val(base)
    // the stat this condition alone adds at full stacks
    const d = Math.max(0, ...Object.keys(on).map((k) => on[k] - (off[k] ?? 0)))
    if (d > 0) top.set(`${it.key}|${it.owner}|${c.id}`, d)
  }
  const countOf = (it: Item, c: Item['conds'][number], mod: string, q: Query): number | undefined => {
    const max = c.states.length
    const t = top.get(`${it.key}|${it.owner}|${c.id}`)
    const seen = Object.entries(q.hit?.modStats?.[mod] ?? {}).filter(([k]) => k !== 'expiry_frame').map(([, v]) => Math.abs(v))
    if (!t || !seen.length) return it.conds.length === 1 ? max : undefined
    for (const v of seen) {
      const n = Math.round(max * v / t)
      if (n >= 1 && n <= max && Math.abs(n * t / max - v) <= 0.02 * t) return n
    }
    return undefined
  }
  return (q) => {
    const out: Conds = {}
    if (!q.hit?.mods) return out
    for (const it of items) for (const c of it.conds) out[`${team.members[it.owner].key}.${goCondId(it.key, c.id)}`] = false
    for (const mod of q.hit.mods) {
      const it = itemOf(mod, items)
      if (!it) continue
      for (const c of condsFor(mod, it)) {
        const k = `${team.members[it.owner].key}.${goCondId(it.key, c.id)}`
        // several of the item's modifiers may stand for one stack condition (Tome's HP% and its DMG bonus): the most
        if (c.states.length === 1) { out[k] = true; continue }
        const n = countOf(it, c, mod, q)
        if (n !== undefined) out[k] = Math.max(typeof out[k] === 'number' ? (out[k] as number) : 0, n)
      }
    }
    return out
  }
}

/** Character effects a rotation fixes at a moment that gcsim logs with their value: Nahida's A1 (EM at Burst cast). */
export function charTimed(team: TeamCtx): (q: Query) => Conds {
  const nahida = team.members.findIndex((m) => m.key === 'Nahida')
  return (q) => {
    if (nahida < 0) return {}
    const em = q.hit?.modStats?.['nahida-a1']?.em
    return typeof em === 'number' ? { 'Nahida.a1EmAmount': em } : {}
  }
}
