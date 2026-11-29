// Whole-rotation check against a gcsim sample with buff timing: every gcsim hit is evaluated by this engine with the
// same on-field character, the same amplifying reaction and the conditions that gcsim's status log shows at that frame
// (status keys mapped to this engine's conditions per team below). Transformative reactions are compared too.
// Fixtures: verify/fixtures/gcsim-<name>.json, exported from gcsim.app's sample log (see the fixture's note).
import { expect, it } from 'vitest'
import { buffCtx, computeTeamStats, type TeamStats } from '../engine/aggregate'
import { evalHit, transformativeHit, type AmpOrCatalyze, type Transformative } from '../engine/damage'
import { getKit } from '../engine/registry'
import type { Conds, TeamCtx } from '../engine/types'
import { hitTalentLevel } from '../kits/util'
import hydro from './fixtures/gcsim-hydro.json'
import national from './fixtures/gcsim-national.json'
import { teamHydro, teamNational } from './gcsimTeams'

interface Fixture {
  /** mv: gcsim talent multiplier; HP-scaling hits have mv 0 and their scaled part in fl (flat), with the hitter's hp */
  hits: { f: number; c: number; a: number; e: number; mv: number; avg: number; amp: string; abil: string; fl?: number; hp?: number }[]
  trans: { f: number; c: number; r: string; ele: string; avg: number }[]
  actions: { f: number; c: number; a: string }[]
  status: { f: number; c: number; k: string; x: number }[]
  /** numeric timelines: k 'h' = HP %, 'F' = Furina's Fanfare */
  counters: { f: number; c: number; k: string; v: number }[]
}
type RawFixture = Omit<Fixture, 'status' | 'counters'> & { status: unknown[]; counters?: unknown[] }
/** status and counters may be stored as arrays [f, c, key, x|v] to keep fixtures small */
const load = (raw: unknown): Fixture => {
  const r = raw as RawFixture
  const row = (x: unknown) => (Array.isArray(x) ? x : null)
  return {
    ...r,
    status: r.status.map((x) => { const a = row(x); return a ? { f: a[0], c: a[1], k: a[2], x: a[3] } : x as Fixture['status'][number] }),
    counters: (r.counters ?? []).map((x) => { const a = row(x); return a ? { f: a[0], c: a[1], k: a[2], v: a[3] } : x as Fixture['counters'][number] }),
  }
}
/** What a timeline's `timed` function can ask about gcsim's state just before frame f */
interface Query {
  f: number
  hitter: number
  active: number
  /** status `key` up on character c (or on anyone with c = -1 / undefined) */
  up: (key: string, c?: number) => boolean
  /** distinct status keys matching re up on character c */
  count: (re: RegExp, c: number) => number
  /** seconds since status `key` (on c, or anyone) started, if it is up */
  since: (key: string, c?: number) => number | undefined
  /** last value of counter k for character c */
  counter: (k: string, c: number) => number | undefined
}
interface StatusCond {
  /** gcsim status key */
  key: string
  /** this engine's condition key (as in team.conds) and its value while the status is up / down */
  cond: string
  on: boolean | number
  off: boolean | number
  /** 'hitter': the status must be on the character dealing the hit; 'any': on anyone (or the enemy) */
  who: 'hitter' | 'any'
}
/** Abilities that snapshot buffs: their hits read the conditions at the snapshot frame, not at the hit */
interface Snapshot {
  abil: RegExp
  /** 'first': the first hit of the ability after the caster's last `action`; 'cast': the frame of that action */
  at: 'first' | 'cast'
  c: number
  action: 'skill' | 'burst'
}
interface Timeline {
  fixture: Fixture
  team: () => TeamCtx
  conds: Conds
  status: StatusCond[]
  /** conditions computed from gcsim's state at the hit (numeric timelines) */
  timed?: (q: Query) => Conds
  snapshot?: Snapshot[]
  tolerance: number
  /** gcsim hits this engine cannot pair up, with the reason (kept out of both sums) */
  knownUnmatched?: string[]
}

const TIMELINES: Record<string, Timeline> = {
  national: {
    fixture: load(national),
    team: teamNational,
    // gcsim's Raiden gains 48 Resolve from this rotation's 220 Burst energy (Musou Shinsetsu talent 721.44% + 48 × 7%)
    conds: { 'RaidenShogun.burstResolve': 48 },
    status: [{ key: 'bennett-field', cond: 'Bennett.activeInArea', on: true, off: false, who: 'hitter' }],
    // gcsim (as in game) snapshots Pyronado when it starts spinning and Guoba when it is thrown
    snapshot: [{ abil: /^Pyronado$/, at: 'first', c: 2, action: 'burst' }, { abil: /^Guoba$/, at: 'cast', c: 2, action: 'skill' }],
    tolerance: 0.02,
  },
  hydro: {
    fixture: load(hydro),
    team: teamHydro,
    conds: { 'KaedeharaKazuha.swirl_pyro': false, 'KaedeharaKazuha.swirl_electro': false, 'KaedeharaKazuha.swirl_cryo': false },
    status: [{ key: 'kazuha-a4-hydro', cond: 'KaedeharaKazuha.swirl_hydro', on: true, off: false, who: 'hitter' }],
    timed: (q) => {
      const hp = (c: number) => q.counter('h', c) ?? 100
      const yelan = q.since('yelanburst', 3)
      return {
        // Neuvillette A1: one stack per kind of Hydro reaction seen (here only Hydro Swirl)
        'Neuvillette.a1Stacks': q.count(/^neuvillette-a1-/, 0),
        // Neuvillette A4: HP above 30%
        'Neuvillette.a4Hp': Math.max(0, Math.min(50, hp(0) - 30)),
        // Fanfare while Furina's Burst lasts
        'Furina.burstFanfare': q.up('furina-burst', 1) ? q.counter('F', 1) ?? 0 : 0,
        // Salon Members: +10% per party member above 50% HP (whose HP they consume)
        'Furina.skillHpConsumeStacks': [0, 1, 2, 3].filter((c) => hp(c) > 50).length,
        // Yelan A4: +3.5% per second since the Burst, for the on-field character
        'Yelan.a4Stacks': yelan === undefined ? 0 : Math.min(14, Math.floor(yelan)),
      }
    },
    tolerance: 0.01,
    // gcsim keeps a per-member count of party members whose HP each Salon Member consumed; the log does not say which
    // member a consumption belongs to, so the >50% HP rule above misses this one Crabaletta hit (gcsim 4 members, rule 3)
    knownUnmatched: ['Furina Salon Member: Mademoiselle Crabaletta (hydro 0.2089)'],
  },
}

const ELE: Record<number, string> = { 12: 'pyro', 13: 'hydro', 14: 'cryo', 15: 'electro', 16: 'anemo', 17: 'geo', 18: 'dendro', 19: 'physical' }
const TRANS: Record<string, Transformative> = { overload: 'overloaded', electrocharged: 'electrocharged', superconduct: 'superconduct', swirl: 'swirl', shatter: 'shattered', bloom: 'bloom', burgeon: 'burgeon', hyperbloom: 'hyperbloom', burning: 'burning' }

for (const [name, tl] of Object.entries(TIMELINES)) it(`gcsim timeline ${name}`, () => {
  const base = tl.team()
  const fx = tl.fixture
  const on = (x: Fixture['status'][number], f: number) => x.f < f && (f <= x.x || x.x < 0)
  const live = (f: number, key: string, c?: number) => fx.status.filter((x) => x.k === key && on(x, f) && (c === undefined || c < 0 || x.c === c))
  const condsAt = (f: number, hitter: number, active = hitter): Conds => {
    const out: Conds = { ...base.conds, ...tl.conds }
    for (const s of tl.status) out[s.cond] = live(f, s.key, s.who === 'any' ? -1 : hitter).length ? s.on : s.off
    if (tl.timed) {
      const q: Query = {
        f, hitter, active,
        up: (key, c) => live(f, key, c).length > 0,
        count: (re, c) => new Set(fx.status.filter((x) => re.test(x.k) && x.c === c && on(x, f)).map((x) => x.k)).size,
        since: (key, c) => {
          if (!live(f, key, c).length) return undefined
          // start of the run of overlapping applications that is still up
          const all = fx.status.filter((x) => x.k === key && (c === undefined || c < 0 || x.c === c) && x.f < f).sort((a, b) => a.f - b.f)
          let start = all[all.length - 1].f
          for (let i = all.length - 2; i >= 0; i--) { if (all[i].x < 0 || all[i].x >= all[i + 1].f) start = all[i].f; else break }
          return (f - start) / 60
        },
        counter: (k, c) => { const v = fx.counters.filter((x) => x.k === k && x.c === c && x.f < f); return v.length ? v[v.length - 1].v : undefined },
      }
      Object.assign(out, tl.timed(q))
    }
    return out
  }
  const cache = new Map<string, TeamStats>()
  const stats = (team: TeamCtx) => {
    const k = `${team.active}|${JSON.stringify(team.conds)}`
    if (!cache.has(k)) cache.set(k, computeTeamStats(team))
    return cache.get(k)!
  }
  const near = (x: number, y: number) => Math.abs(x - y) <= 0.005 * y + 1e-6
  const per = base.members.map(() => ({ gc: 0, me: 0, st: 0 }))
  const byHit = new Map<string, { gc: number; me: number; n: number }>()
  const unmatched: string[] = []
  const evalAt = (team: TeamCtx, c: number, e: string, mv: number, amp?: AmpOrCatalyze, id?: string) => {
    const ts = stats(team)
    const m = team.members[c]
    const kit = getKit(m.key)!
    const bc = buffCtx(team, ts, c)
    const unit = { atk: 1, hp: 1, def: 1, eleMas: 1 }
    const list = kit.hits.filter((h) => h.element === e && (!h.enabled || h.enabled(bc))).map((h) => {
      const lv = hitTalentLevel(m, kit, h.talent, ts.total[c])
      const sc = h.kind.scaling
      const mv0 = typeof sc === 'function' ? sc({ stats: unit, talentLevel: lv }) : Object.values(sc).reduce((acc, arr) => acc + arr![Math.min(lv, arr!.length) - 1], 0)
      const sp = h.special?.(bc) ?? 1
      return { h, lv, sp, mv: mv0 * sp, mv0 }
    })
    const hit = id ? list.find((x) => x.h.id === id) : list.find((x) => near(x.mv, mv)) ?? list.find((x) => near(x.mv0, mv))
    if (!hit) return undefined
    return { id: hit.h.id, avg: evalHit(hit.h, ts.total[c], hit.h.extra?.(bc), hit.lv, team.enemy, m.level, hit.sp, amp).avg }
  }
  // frame and on-field character whose conditions a hit uses (snapshot rules)
  const when = (ev: Fixture['hits'][number]): { f: number; a: number } => {
    const snap = tl.snapshot?.find((s) => s.c === ev.c && s.abil.test(ev.abil))
    if (!snap) return { f: ev.f, a: ev.a }
    const cast = tl.fixture.actions.filter((x) => x.c === snap.c && x.a === snap.action && x.f <= ev.f).pop()
    if (!cast) return { f: ev.f, a: ev.a }
    if (snap.at === 'cast') return { f: cast.f + 1, a: snap.c }
    const first = tl.fixture.hits.find((h) => h.c === ev.c && h.abil === ev.abil && h.f >= cast.f)!
    return { f: first.f, a: first.a }
  }
  const record = (c: number, gcAvg: number, timed: { id: string; avg: number }, fixedAvg: number, amp?: string) => {
    per[c].gc += gcAvg; per[c].me += timed.avg; per[c].st += fixedAvg
    const key = `${base.members[c].key}.${timed.id}${amp ? `+${amp}` : ''}`
    const b = byHit.get(key) ?? { gc: 0, me: 0, n: 0 }
    b.gc += gcAvg; b.me += timed.avg; b.n++
    byHit.set(key, b)
  }
  // hits that only match as a group: gcsim splits multi-part rows ("Fatal Rainscreen 0", "... 1") that this engine shows as one total
  const pending = new Map<string, { mv: number; avg: number; f: number; a: number; c: number; e: number; amp: string; names: string[] }>()
  for (const ev of tl.fixture.hits) {
    const amp = (ev.amp || undefined) as AmpOrCatalyze | undefined
    const w = when(ev)
    const mv = ev.mv || (ev.fl && ev.hp ? ev.fl / ev.hp : 0)
    const timed = evalAt({ ...base, active: w.a, conds: condsAt(w.f, ev.c, w.a) }, ev.c, ELE[ev.e], mv, amp)
    const fixed = timed && evalAt({ ...base, active: ev.a, conds: { ...base.conds, ...tl.conds } }, ev.c, ELE[ev.e], mv, amp, timed.id)
    if (timed && fixed) { record(ev.c, ev.avg, timed, fixed.avg, amp); continue }
    const gk = `${ev.c}|${ev.abil.replace(/\s*\d+$/, '')}|${ev.amp}`
    const g = pending.get(gk) ?? { mv: 0, avg: 0, f: w.f, a: w.a, c: ev.c, e: ev.e, amp: ev.amp, names: [] }
    g.mv += mv; g.avg += ev.avg; g.names.push(ev.abil)
    const gt = evalAt({ ...base, active: g.a, conds: condsAt(g.f, g.c, g.a) }, g.c, ELE[g.e], g.mv, amp)
    const gf = gt && evalAt({ ...base, active: g.a, conds: { ...base.conds, ...tl.conds } }, g.c, ELE[g.e], g.mv, amp, gt.id)
    if (gt && gf) { record(g.c, g.avg, gt, gf.avg, amp); pending.delete(gk) } else pending.set(gk, g)
  }
  for (const g of pending.values()) unmatched.push(`${base.members[g.c].key} ${g.names.join(' + ')} (${ELE[g.e]} ${g.mv.toFixed(4)})`)
  for (const ev of tl.fixture.trans) {
    const r = TRANS[ev.r]
    if (!r) { unmatched.push(`reaction ${ev.r}`); continue }
    const team = { ...base, active: ev.c, conds: condsAt(ev.f, ev.c, ev.c) }
    const ts = stats(team)
    const me = transformativeHit(ts.total[ev.c], r, team.members[ev.c].level, team.enemy, r === 'swirl' ? (ev.ele as never) : undefined)
    per[ev.c].gc += ev.avg; per[ev.c].me += me; per[ev.c].st += me
    const key = `${base.members[ev.c].key}.${r}`
    const b = byHit.get(key) ?? { gc: 0, me: 0, n: 0 }
    b.gc += ev.avg; b.me += me; b.n++
    byHit.set(key, b)
  }
  const pct = (a: number, b: number) => `${((a / b - 1) * 100).toFixed(1)}%`
  const gc = per.reduce((a, p) => a + p.gc, 0), me = per.reduce((a, p) => a + p.me, 0), st = per.reduce((a, p) => a + p.st, 0)
  console.log([
    `TIMELINE ${name}`,
    ...base.members.map((m, i) => `${m.key}: gcsim ${Math.round(per[i].gc)} | timed ${Math.round(per[i].me)} (${pct(per[i].me, per[i].gc)}) | all-on ${Math.round(per[i].st)} (${pct(per[i].st, per[i].gc)})`),
    ...[...byHit.entries()].map(([k, b]) => `  ${k} x${b.n}: gcsim ${Math.round(b.gc)} timed ${Math.round(b.me)} (${pct(b.me, b.gc)})`),
    `unmatched: ${[...new Set(unmatched)].join('; ') || '-'}`,
    `TOTAL gcsim ${Math.round(gc)} | timed ${Math.round(me)} (${pct(me, gc)}) | all buffs on ${Math.round(st)} (${pct(st, gc)})`,
  ].join('\n'))
  expect([...new Set(unmatched)]).toEqual(tl.knownUnmatched ?? [])
  expect(Math.abs(me / gc - 1)).toBeLessThan(tl.tolerance)
})
