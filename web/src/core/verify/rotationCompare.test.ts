// Whole-rotation spot check against a gcsim sample: every gcsim talent hit (calc log: char, element, MV, expected damage)
// is matched to this engine's hit with the same element and MV (incl. special multipliers), and both sides are summed.
// Run with ROT=<path to JSON from gcsim> TEAM=<team factory name>. The JSON is [{c: charIndex, e: gcsim element id, mv, avg, abil}].
import { it } from 'vitest'
import { buffCtx, computeTeamStats } from '../engine/aggregate'
import { evalHit } from '../engine/damage'
import { getKit } from '../engine/registry'
import { hitTalentLevel } from '../kits/util'
import * as teams from './gcsimTeams'

const ELE: Record<number, string> = { 12: 'pyro', 13: 'hydro', 14: 'cryo', 15: 'electro', 16: 'anemo', 17: 'geo', 18: 'dendro', 19: 'physical' }
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {}

it.skipIf(!env.ROT)('rotation compare', async () => {
  const fs = (await import('node:fs' as string)) as { readFileSync: (p: string, enc: string) => string }
  const events = JSON.parse(fs.readFileSync(env.ROT!, 'utf8')) as { c: number; a?: number; e: number; mv: number; avg: number; abil: string }[]
  const base = (teams as unknown as Record<string, () => Parameters<typeof computeTeamStats>[0]>)[env.TEAM!]()
  // hits of member i evaluated with member `a` active (gcsim's active character at the time of the hit; else i itself)
  const cache = new Map<string, { id: string; ele: string; mv: number; mv0: number; avg: number }[]>()
  const hitsOf = (i: number, a: number) => {
    const k = `${i}:${a}`
    if (cache.has(k)) return cache.get(k)!
    const team = { ...base, active: a }
    const ts = computeTeamStats(team)
    const m = team.members[i]
    const kit = getKit(m.key)!
    const bc = buffCtx(team, ts, i)
    const list = kit.hits.filter((h) => !h.enabled || h.enabled(bc)).map((h) => {
      const lv = hitTalentLevel(m, kit, h.talent, ts.total[i])
      const unit = { atk: 1, hp: 1, def: 1, eleMas: 1 }
      const sc = h.kind.scaling
      const mv0 = typeof sc === 'function' ? sc({ stats: unit, talentLevel: lv })
        : Object.values(sc).reduce((acc, arr) => acc + arr![Math.min(lv, arr!.length) - 1], 0)
      const sp = h.special?.(bc) ?? 1
      return { id: h.id, ele: h.element, mv: mv0 * sp, mv0, avg: evalHit(h, ts.total[i], h.extra?.(bc), lv, team.enemy, m.level, sp).avg }
    })
    cache.set(k, list)
    return list
  }
  const team = base
  const per = team.members.map(() => ({ gc: 0, me: 0, unmatched: [] as string[] }))
  const byHit = new Map<string, { gc: number; me: number; n: number }>()
  const near = (x: number, y: number) => Math.abs(x - y) <= 0.005 * y + 1e-6
  for (const ev of events) {
    const list = hitsOf(ev.c, ev.a ?? ev.c).filter((h) => h.ele === ELE[ev.e])
    const cand = list.filter((h) => near(h.mv, ev.mv)).concat(list.filter((h) => near(h.mv0, ev.mv)))
    if (!cand.length) { per[ev.c].unmatched.push(`${ev.abil} (${ELE[ev.e]} ${ev.mv.toFixed(4)})`); continue }
    per[ev.c].gc += ev.avg
    per[ev.c].me += cand[0].avg
    const key = `${team.members[ev.c].key}.${cand[0].id}`
    const b = byHit.get(key) ?? { gc: 0, me: 0, n: 0 }
    b.gc += ev.avg; b.me += cand[0].avg; b.n++
    byHit.set(key, b)
  }
  const hitLines = [...byHit.entries()].map(([k, b]) => `  ${k} x${b.n}: gcsim ${Math.round(b.gc)} mine ${Math.round(b.me)} (${((b.me / b.gc - 1) * 100).toFixed(1)}%)`)
  const lines = team.members.map((m, i) => `${m.key}: gcsim ${Math.round(per[i].gc)} | mine ${Math.round(per[i].me)} | ${per[i].gc ? ((per[i].me / per[i].gc - 1) * 100).toFixed(1) : '-'}% | unmatched ${[...new Set(per[i].unmatched)].join('; ') || '-'}`)
  const gc = per.reduce((a, p) => a + p.gc, 0), me = per.reduce((a, p) => a + p.me, 0)
  console.log(`ROTATION ${env.TEAM}\n${lines.join('\n')}\n${hitLines.join('\n')}\nTOTAL gcsim ${Math.round(gc)} mine ${Math.round(me)} ${((me / gc - 1) * 100).toFixed(1)}%`)
})
