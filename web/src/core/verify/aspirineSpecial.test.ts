// Special cases read off genshin.aspirine.su (v3.1.3) through its own interface on 2026-12-02: level 90 characters,
// talents 10, its default level-20 weapon, effects switched on one by one. Each figure below is the ratio of two of
// its damage rows, so the weapon and the base values drop out and only the mechanic is compared.
import { describe, expect, it, vi } from 'vitest'

vi.mock('../engine/kqms', async (orig) => ({ ...(await orig<typeof import('../engine/kqms')>()), artifactStatsOf: () => ({}) }))

const { computeTeamStats, condDefaults, buffCtx } = await import('../engine/aggregate')
const { evalHit } = await import('../engine/damage')
const { getKit } = await import('../engine/registry')
const { hitTalentLevel } = await import('../kits/util')

const member = (key: string, weapon: string, constellation = 0) => ({ key, level: 90, constellation, talents: { auto: 10, skill: 10, burst: 10 },
  weapon: { key: weapon, level: 90, refinement: 1 }, artifacts: { sets: {}, sands: '', goblet: '', circlet: '', liquid: {} } })

/** hits of the first member with only the named conditions on ("<member index>.<cond id>" or a value) */
function run(members: ReturnType<typeof member>[], on: Record<string, number | boolean>, enemyLevel = 100) {
  const enemy = { level: enemyLevel, res: 0.1 }
  const t0 = { members, active: 0, conds: {}, enemy }
  const defs = condDefaults(t0)
  const conds: Record<string, number | boolean | string | undefined> = Object.fromEntries(Object.keys(defs).map((k) => [k, false]))
  for (const [id, v] of Object.entries(on)) {
    const k = Object.keys(defs).find((x) => x === id || x.endsWith(id))
    if (!k) throw new Error(`no condition ${id} among ${Object.keys(defs).join(' ')}`)
    conds[k] = v
  }
  const ctx = { ...t0, conds }
  const ts = computeTeamStats(ctx)
  const s = ts.total[0]
  const kit = getKit(members[0].key)!
  const bc = buffCtx(ctx, ts, 0)
  const out: Record<string, { avg: number; hit: number }> = {}
  for (const h of kit.hits) {
    if (h.enabled && !h.enabled(bc)) continue
    const r = evalHit(h, s, h.extra?.(bc), hitTalentLevel(members[0], kit, h.talent, s), enemy, 90, h.special?.(bc) ?? 1)
    out[h.id] = { avg: r.avg, hit: r.base }
  }
  if (process.env.ASP_DBG) console.log(Object.keys(defs).join(' '), '\n', Object.entries(out).map(([k, v]) => `${k}=${v.avg.toFixed(1)}/${v.hit.toFixed(1)}`).join(' '))
  return out
}

const near = (ours: number, theirs: number, tol = 0.005) => expect(Math.abs(ours / theirs - 1), `${ours} vs ${theirs}`).toBeLessThan(tol)
const ganyu = () => member('Ganyu', 'RecurveBow')

describe('aspirine.su special cases', () => {
  // its rows: Frostflake 543/1024/567 and Bloom 924/1740/964 (hit/crit/average); with A1 the averages are 663 and 1128
  it('Ganyu A1: +20% CRIT Rate on Frostflake Arrow and its Bloom only', () => {
    const off = run([ganyu()], {}), on = run([ganyu()], { 'Ganyu.A1': true })
    near(on.frostflake.avg / off.frostflake.avg, 663 / 567)
    near(on.bloom.avg / off.bloom.avg, 1128 / 964)
    for (const id of ['auto0', 'auto5', 'auto7', 'skill1', 'burst0']) expect(on[id].avg).toBeCloseTo(off[id].avg, 6)
  })
  // with A4: charged aimed shot 526 → 632, Frostflake 543 → 652, Bloom 924 → 1108, Skill 311 → 374, Burst 166 → 199; Normals stay
  it('Ganyu A4: +20% Cryo DMG, physical hits untouched', () => {
    const off = run([ganyu()], {}), on = run([ganyu()], { 'Ganyu.A4': true })
    near(on.bloom.avg / off.bloom.avg, 1108 / 924)
    near(on.frostflake.avg / off.frostflake.avg, 652 / 543)
    near(on.skill1.avg / off.skill1.avg, 374 / 311)
    expect(on.auto0.avg).toBeCloseTo(off.auto0.avg, 6)
  })
  // Bloom average with A1 and A4: 1353; + Hu Tao C4: 1471; + her A1 as well: 1588 (the two 12% stand together)
  it('CRIT Rate from teammates adds up: Hu Tao A1 and C4 on top of Ganyu A1', () => {
    const team = () => [ganyu(), member('HuTao', 'BlackTassel', 4)]
    const base = run(team(), { 'Ganyu.A1': true, 'Ganyu.A4': true })
    const c4 = run(team(), { 'Ganyu.A1': true, 'Ganyu.A4': true, GardenOfEternalRest: true })
    const both = run(team(), { 'Ganyu.A1': true, 'Ganyu.A4': true, GardenOfEternalRest: true, FlutterBy: true })
    near(c4.bloom.avg / base.bloom.avg, 1471 / 1353)
    near(both.bloom.avg / base.bloom.avg, 1588 / 1353)
    near(both.auto0.avg / base.auto0.avg, 186 / 154, 0.01)
  })
  // there Rosaria's CRIT Rate is typed in: at 60% her A4 gave 9% (Bloom average 1588 → 1677). Here it is read off her
  // own stats: 5% + Deathmatch 36.8% = 41.8%, so 6.27%
  it("Rosaria A4 shares 15% of her own CRIT Rate", () => {
    const team = () => [ganyu(), member('Rosaria', 'Deathmatch')]
    const off = run(team(), {}), on = run(team(), { RosariaA4: true })
    const cd = 0.5 + 0.384
    near(on.auto0.avg / off.auto0.avg, (1 + (0.05 + 0.15 * 0.418) * cd) / (1 + 0.05 * cd), 0.001)
    expect((1 + 0.49 * cd + 0.09 * cd) / (1 + 0.49 * cd)).toBeCloseTo(1677 / 1588, 2)
  })
  // enemy level 1: Frostflake 652 → 688 with Lisa's A4; enemy level 100: 190/(190+200·0.85)
  it('Lisa A4: enemy DEF −15% for the whole team', () => {
    const team = () => [ganyu(), member('Lisa', 'PrototypeAmber')]
    near(run(team(), { a4DefShred: true }, 1).frostflake.avg / run(team(), {}, 1).frostflake.avg, 688 / 652)
    near(run(team(), { a4DefShred: true }).frostflake.avg / run(team(), {}).frostflake.avg, (190 + 200) / (190 + 170), 0.0005)
  })
  // Musou no Hitotachi against a level 100 enemy under Lisa's A4: 1467 at C0, 2048 at C2. The two multiply:
  // 190/(190+200·0.85·0.4) over 190/(190+200·0.85) = 1.3953 (added up it would be 1.5)
  it('Raiden C2 ignores 60% of the DEF left after Lisa has cut it', () => {
    const c0 = run([member('RaidenShogun', 'BlackTassel', 0), member('Lisa', 'PrototypeAmber')], { a4DefShred: true })
    const c2 = run([member('RaidenShogun', 'BlackTassel', 2), member('Lisa', 'PrototypeAmber')], { a4DefShred: true, InBurst: true })
    near(c2.shinsetsu.avg / c0.shinsetsu.avg, 2048 / 1467, 0.002)
    near(c2.isshinN1.avg / c0.isshinN1.avg, 2048 / 1467, 0.002)
    expect(c2.skill.avg).toBeCloseTo(c0.skill.avg, 6)
  })
  // its reaction rows for a level 90 character with no EM, enemy RES 10%
  it('transformative reactions at level 90', async () => {
    const { transformativeHit } = await import('../engine/damage')
    const enemy = { level: 100, res: 0.1 }
    const rows: [Parameters<typeof transformativeHit>[1], number][] = [['superconduct', 1953], ['electrocharged', 2604], ['overloaded', 3581], ['hyperbloom', 3907], ['shattered', 3907]]
    for (const [r, v] of rows) near(transformativeHit({}, r, 90, enemy), v, 0.0005)
  })
})
