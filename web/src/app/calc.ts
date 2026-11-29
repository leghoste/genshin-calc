// Glue between UI state and the core engine.
import { buffCtx, computeTeamStats, condKey, teamBuffs } from '../core/engine/aggregate'
import { evalHit, REACTIONS_FOR } from '../core/engine/damage'
import { getKit } from '../core/engine/registry'
import { simulate, type Rotation, type RotationResult } from '../core/engine/rotation'
import type { CondDef, Lang, Stats, TeamCtx } from '../core/engine/types'
import { talentLevelOf } from '../core/kits/util'
import { presetFor, type Preset } from '../core/presets'
import type { TeamState } from './state'

const REACTION_LABEL = {
  vaporize: { en: 'Vaporize', ru: 'пар' }, melt: { en: 'Melt', ru: 'таяние' },
  aggravate: { en: 'Aggravate', ru: 'обострение' }, spread: { en: 'Spread', ru: 'разрастание' },
} as const

export function toCtx(t: TeamState): TeamCtx {
  return { members: t.members, active: 0, conds: t.conds, enemy: t.enemy }
}

export interface HitRow {
  member: number
  id: string
  label: string
  avg: number
}

export interface CalcResult {
  preset?: Preset
  rotation?: Rotation
  sim?: RotationResult
  stats: Stats[]
  hits: HitRow[]
  /** cumulative series sampled every 0.25 s */
  series?: { t: number[]; dmg: number[]; base: number[]; dps: (number | null)[] }
}

export function calculate(t: TeamState, lang: Lang): CalcResult {
  const ctx = toCtx(t)
  const ts = computeTeamStats(ctx)
  const hits: HitRow[] = []
  ctx.members.forEach((m, i) => {
    const kit = getKit(m.key)
    if (!kit) return
    const bc = buffCtx(ctx, ts, i)
    for (const h of kit.hits) {
      if (h.enabled && !h.enabled(bc)) continue
      const lv = talentLevelOf(m, kit, h.talent)
      const r = evalHit(h, ts.total[i], h.extra?.(bc), lv, ctx.enemy, m.level, h.special?.(bc) ?? 1)
      hits.push({ member: i, id: h.id, label: h.label[lang], avg: r.avg })
      if (h.kind.type !== 'talent') continue
      for (const rx of REACTIONS_FOR[h.element] ?? []) {
        const rr = evalHit(h, ts.total[i], h.extra?.(bc), lv, ctx.enemy, m.level, h.special?.(bc) ?? 1, rx)
        hits.push({ member: i, id: `${h.id}:${rx}`, label: `${h.label[lang]} · ${REACTION_LABEL[rx][lang]}`, avg: rr.avg })
      }
    }
  })
  const preset = presetFor(t.members.map((m) => m.key))
  if (!preset) return { stats: ts.total, hits }
  const rotation = preset.rotation()
  const sim = simulate(ctx, rotation, lang)
  const step = 0.25
  const n = Math.floor(rotation.duration / step) + 1
  const ev = [...sim.events].sort((a, b) => a.t - b.t)
  const tArr: number[] = [], dmg: number[] = [], base: number[] = [], dps: (number | null)[] = []
  let j = 0, cd = 0, cb = 0
  for (let i = 0; i < n; i++) {
    const time = i * step
    while (j < ev.length && ev[j].t <= time) { cd += ev[j].dmg; cb += ev[j].base; j++ }
    tArr.push(time); dmg.push(cd); base.push(cb); dps.push(time >= 1 ? cd / time : null)
  }
  return { preset, rotation, sim, stats: ts.total, hits, series: { t: tArr, dmg, base, dps } }
}

export interface CondRow {
  key: string
  owner: number
  def: CondDef
  label: string
  /** set per event by the rotation preset, so the toggle has no effect there */
  byRotation: boolean
}

export function condRows(t: TeamState, lang: Lang, rotation?: Rotation): CondRow[] {
  const ctx = toCtx(t)
  const rotKeys = new Set<string>()
  for (const e of rotation?.events ?? []) for (const k of Object.keys(e.conds ?? {})) rotKeys.add(k)
  const seen = new Set<string>()
  const out: CondRow[] = []
  for (const { owner, buff } of teamBuffs(ctx)) {
    if (!buff.cond) continue
    const key = condKey(ctx, owner, buff.cond.id)
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ key, owner: key.startsWith('team.') ? -1 : owner, def: buff.cond, label: `${buff.label[lang]}: ${buff.cond.label[lang]}`, byRotation: rotKeys.has(key) })
  }
  return out
}

export function condValue(t: TeamState, row: CondRow) {
  return t.conds[row.key] ?? row.def.default ?? false
}
