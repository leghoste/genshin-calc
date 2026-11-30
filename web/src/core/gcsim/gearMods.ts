// Weapon and set effects per hit from a gcsim run: gcsim lists, on every damage event, the modifiers active on that hit
// ("athousandblazingsuns-buff", "nob-4pc", "scroll-4pc-nightsoul-pyro", "vvhydro"...). Each is matched to the holder's
// weapon or set (key, or gcsim's short names) and to the condition of that item it stands for, so the hit gets the effect
// exactly when gcsim gave it. Stack conditions are set to their maximum when the effect is on (gcsim logs the value, not
// the count).
import type { Conds, TeamCtx } from '../engine/types'
import { goCondId, goSet, goWeapon } from '../gear/goGear'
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
  return (q) => {
    const out: Conds = {}
    if (!q.hit?.mods) return out
    for (const it of items) for (const c of it.conds) out[`${team.members[it.owner].key}.${goCondId(it.key, c.id)}`] = false
    for (const mod of q.hit.mods) {
      const it = itemOf(mod, items)
      if (!it) continue
      for (const c of condsFor(mod, it)) out[`${team.members[it.owner].key}.${goCondId(it.key, c.id)}`] = c.states.length === 1 ? true : c.states.length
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
