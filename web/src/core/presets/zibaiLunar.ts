// Preset: Zibai / Linnea / Columbina / Illuga, 2 × 18s (Columbina Burst every other rotation).
// Timeline ported 1:1 from reference/model.py build_timeline() so the two can be compared.
// Timings are rounded from KQM descriptions, not frame data.
import type { MemberInput, TeamCtx } from '../engine/types'
import type { HitEvent, ReactionEvent, Rotation, RotationEvent } from '../engine/rotation'

export const ZIBAI = 0, LINNEA = 1, COLUMBINA = 2, ILLUGA = 3
const ROT = 18
export const CYCLE = 2 * ROT

type Kind = 'geo' | 'hydro' | 'lcrys' | 'cast'
interface Raw { t: number; who: number; kind: Kind; hit?: string; count?: number; active?: number }

function domainOn(t: number) {
  return (t >= 1.6 && t <= 21.6) || t >= 37.6
}

export function zibaiLunarRotation(): Rotation {
  const ev: Raw[] = []
  for (let r = 0; r < 2; r++) {
    const T = r * ROT
    ev.push({ t: T + 0.4, who: COLUMBINA, kind: 'hydro', hit: 'skill', active: COLUMBINA })
    ev.push({ t: T + 0.5, who: COLUMBINA, kind: 'lcrys', hit: 'giCrystallize', active: COLUMBINA })
    if (r === 0) ev.push({ t: T + 1.6, who: COLUMBINA, kind: 'hydro', hit: 'burst', active: COLUMBINA })
    ev.push({ t: T + 4.4, who: ILLUGA, kind: 'geo', hit: 'burst', active: ILLUGA })
    ev.push({ t: T + 5.2, who: ILLUGA, kind: 'geo', hit: 'press', active: ILLUGA })
    for (const k of [6.5, 12.5]) ev.push({ t: T + k, who: COLUMBINA, kind: 'lcrys', hit: 'giCrystallize' })
    for (let k = 1; k <= 8; k++) ev.push({ t: T + 2 * k, who: COLUMBINA, kind: 'hydro', hit: 'ripple' })
    ev.push({ t: T + 5.6, who: ZIBAI, kind: 'cast' })
    let s = T + 5.9
    const combo = (s: number): Raw[] => [
      { t: s + 0.3, who: ZIBAI, kind: 'geo', hit: 'shift1' },
      { t: s + 0.6, who: ZIBAI, kind: 'geo', hit: 'shift2' },
      { t: s + 0.95, who: ZIBAI, kind: 'geo', hit: 'shift3' },
      { t: s + 1.05, who: ZIBAI, kind: 'geo', hit: 'shift3' },
      { t: s + 1.4, who: ZIBAI, kind: 'geo', hit: 'shift4' },
      { t: s + 1.5, who: ZIBAI, kind: 'lcrys', hit: 'shift4Gleam' },
      { t: s + 1.9, who: ZIBAI, kind: 'geo', hit: 'stride1' },
      { t: s + 2.1, who: ZIBAI, kind: 'lcrys', hit: 'stride2' },
    ]
    ev.push(...combo(s)); s += 2.5
    ev.push(
      { t: s + 0.3, who: ZIBAI, kind: 'geo', hit: 'shift1' },
      { t: s + 1.0, who: ZIBAI, kind: 'geo', hit: 'burst1' },
      { t: s + 1.3, who: ZIBAI, kind: 'lcrys', hit: 'burst2' },
    )
    s += 1.6
    for (let i = 0; i < 3; i++) { ev.push(...combo(s)); s += 2.5 }
  }
  // Lumi stays on field (25s, recast every 18s)
  for (let k = 0; k < 18; k++) {
    const t = 1 + 2 * k
    ev.push({ t, who: LINNEA, kind: 'geo', hit: 'pummeler' }, { t: t + 0.15, who: LINNEA, kind: 'geo', hit: 'pummeler' })
  }
  for (let k = 0; k < 7; k++) ev.push({ t: 2.5 + 5 * k, who: LINNEA, kind: 'lcrys', hit: 'hammer' })
  ev.sort((a, b) => a.t - b.t)

  // Lunar-Crystallize triggers: each Hydro application is consumed by the next Geo hit.
  const geoTimes = ev.filter((e) => e.kind === 'geo').map((e) => e.t).sort((a, b) => a - b)
  const trig = new Set<number>()
  for (const h of ev.filter((e) => e.kind === 'hydro').map((e) => e.t).sort((a, b) => a - b)) {
    const next = geoTimes.find((g) => g > h)
    if (next !== undefined) trig.add(Math.round(next * 100) / 100)
  }
  const trigs = [...trig].sort((a, b) => a - b)
  // Moondrift Harmony after every 3rd trigger
  const harms: number[] = []
  for (let i = 2; i < trigs.length; i += 3) harms.push(trigs[i] + 0.2)

  // Illuga C2 Aedon: every 7 Nightingale's Song stacks consumed by Zibai (max 36 per Burst)
  for (let r = 0; r < 2; r++) {
    const T = r * ROT
    const zh = ev.filter((e) => e.who === ZIBAI && (e.kind === 'geo' || e.kind === 'lcrys') && e.t >= T && e.t < T + ROT).map((e) => e.t).slice(0, 36)
    for (let i = 6; i < zh.length; i += 7) ev.push({ t: zh[i] + 0.1, who: ILLUGA, kind: 'geo', hit: 'c2Aedon' })
  }

  const moonfallSrc = [...ev.filter((e) => e.kind === 'cast').map((e) => e.t), ...harms].sort((a, b) => a - b)
  const condsAt = (t: number) => ({
    'Columbina.burstDomain': domainOn(t),
    'Zibai.a1Moonfall': moonfallSrc.some((s) => t - s >= 0 && t - s <= 4),
  })

  const events: RotationEvent[] = []
  for (const e of ev) {
    if (e.kind === 'cast' || !e.hit) continue
    events.push({ t: e.t, member: e.who, hit: e.hit, conds: condsAt(e.t), ...(e.active !== undefined ? { active: e.active } : {}) } satisfies HitEvent)
  }
  for (const t of harms) {
    const dom = domainOn(t)
    events.push({
      t, reaction: 'lunarcrystallize', contributors: [ZIBAI, COLUMBINA, LINNEA],
      // model.py assumption: 3 Moondrifts per Harmony, ×1.33 inside the Lunar Domain (unverified)
      count: 3 * (dom ? 1.33 : 1), owner: ZIBAI, conds: condsAt(t),
    } satisfies ReactionEvent)
  }
  events.sort((a, b) => a.t - b.t)
  return { duration: CYCLE, rotations: 2, active: ZIBAI, events }
}

export interface ZibaiScenario {
  zibaiSig: boolean
  linneaSig: boolean
}

export function zibaiLunarTeam(sc: ZibaiScenario, liquids?: {
  zibai: { alloc: Partial<Record<string, number>>; circlet: string }
  linnea: { alloc: Partial<Record<string, number>>; circlet: string }
}): TeamCtx {
  const z = liquids?.zibai ?? { alloc: { critRate_: 5, critDMG_: 9 }, circlet: 'critRate_' }
  const l = liquids?.linnea ?? { alloc: { critRate_: 8, critDMG_: 6, def_: 6 }, circlet: 'critRate_' }
  const members: MemberInput[] = [
    {
      key: 'Zibai', level: 90, constellation: 0, talents: { auto: 10, skill: 10, burst: 10 },
      weapon: sc.zibaiSig ? { key: 'LightbearingMoonshard', level: 90, refinement: 1 } : { key: 'HarbingerOfDawn', level: 90, refinement: 5 },
      artifacts: { sets: { NightOfTheSkysUnveiling: 4 }, sands: 'def_', goblet: 'def_', circlet: z.circlet, liquid: { ...z.alloc, enerRech_: 6 } },
    },
    {
      key: 'Linnea', level: 90, constellation: 0, talents: { auto: 10, skill: 10, burst: 10 },
      weapon: sc.linneaSig ? { key: 'GoldenFrostboundOath', level: 90, refinement: 1 } : { key: 'Slingshot', level: 90, refinement: 5 },
      artifacts: { sets: { AubadeOfMorningstarAndMoon: 4 }, sands: 'def_', goblet: 'def_', circlet: l.circlet, liquid: l.alloc },
    },
    {
      key: 'Columbina', level: 90, constellation: 0, talents: { auto: 10, skill: 10, burst: 10 },
      weapon: { key: 'NocturnesCurtainCall', level: 90, refinement: 1 },
      artifacts: { sets: { AubadeOfMorningstarAndMoon: 4 }, sands: 'hp_', goblet: 'hp_', circlet: 'critRate_', liquid: { hp_: 6, critRate_: 6, critDMG_: 8 } },
    },
    {
      key: 'Illuga', level: 90, constellation: 6, talents: { auto: 10, skill: 10, burst: 10 },
      weapon: { key: 'DragonsBane', level: 90, refinement: 5 },
      artifacts: { sets: { SilkenMoonsSerenade: 4 }, sands: 'eleMas', goblet: 'eleMas', circlet: 'eleMas', liquid: { critRate_: 10, critDMG_: 4, eleMas: 4, enerRech_: 2 } },
    },
  ]
  return {
    members, active: ZIBAI, enemy: { level: 100, res: 0.1 },
    conds: { 'Columbina.a1Stacks': 2 },
  }
}
