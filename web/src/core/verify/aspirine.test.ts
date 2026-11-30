// Independent cross-check against genshin.aspirine.su (its own data and damage engine, v3.1.3): the same builds,
// level 90, talents 10, C0, weapon level 90 R1, no artifacts, enemy level 100 with 10% RES, effects with a condition off.
// fixtures/aspirine-builds.json holds the crit-averaged damage its engine gave (taken 2026-11-30 from its app object in
// the browser); each of its damage values must match one of this engine's hits within 0.5%, Ineffa's Lunar-Charged
// contributions included. Also checked that day against aspirine's data: all 1566 talent tables of its 107 characters
// and the level-90 base stats of characters and weapons equal ours (GO's datamine).
import { describe, expect, it, vi } from 'vitest'
import asp from './fixtures/aspirine-builds.json'

vi.mock('../engine/kqms', async (orig) => ({ ...(await orig<typeof import('../engine/kqms')>()), artifactStatsOf: () => ({}) }))

const { computeTeamStats, condDefaults, buffCtx } = await import('../engine/aggregate')
const { evalHit } = await import('../engine/damage')
const { getKit, getCharacter } = await import('../engine/registry')
const { hitTalentLevel } = await import('../kits/util')
const { goProcs } = await import('../gear/goGear')
const { talentHit, lunarReactionHit } = await import('../engine/damage')

const BUILDS: [string, string, string][] = [
  ['Nahida', 'Nahida', 'PrototypeAmber'], ['Neuvillette', 'Neuvillette', 'PrototypeAmber'], ['Hutao', 'HuTao', 'BlackTassel'],
  ['Ineffa', 'Ineffa', 'BlackTassel'], ['Kazuha', 'KaedeharaKazuha', 'FilletBlade'], ['Ganyu', 'Ganyu', 'Messenger'],
  ['Mavuika', 'Mavuika', 'WhiteIronGreatsword'], ['Ifa', 'Ifa', 'PrototypeAmber'], ['Xiangling', 'Xiangling', 'BlackTassel'],
  // every other preset character aspirine has (2026-11-30; Zibai, Linnea, Columbina, Illuga are newer than its data)
  ['RaidenShogun', 'RaidenShogun', 'BlackTassel'], ['Xingqiu', 'Xingqiu', 'FilletBlade'], ['Bennet', 'Bennett', 'FilletBlade'], ['Furina', 'Furina', 'FilletBlade'], ['Yelan', 'Yelan', 'Messenger'], ['Citlali', 'Citlali', 'PrototypeAmber'], ['Xilonen', 'Xilonen', 'FilletBlade'], ['Zhongli', 'Zhongli', 'BlackTassel'], ['Skirk', 'Skirk', 'FilletBlade'], ['Escoffier', 'Escoffier', 'BlackTassel'], ['Chasca', 'Chasca', 'Messenger'], ['Arlecchino', 'Arlecchino', 'BlackTassel'], ['Chevreuse', 'Chevreuse', 'BlackTassel'], ['Fischl', 'Fischl', 'Messenger'], ['Alhaitham', 'Alhaitham', 'FilletBlade'], ['KukiShinobu', 'KukiShinobu', 'FilletBlade'], ['Nilou', 'Nilou', 'FilletBlade'], ['Kokomi', 'SangonomiyaKokomi', 'PrototypeAmber'], ['Collei', 'Collei', 'Messenger'], ['Ayaka', 'KamisatoAyaka', 'FilletBlade'], ['Shenhe', 'Shenhe', 'BlackTassel'], ['Clorinde', 'Clorinde', 'FilletBlade'], ['Navia', 'Navia', 'WhiteIronGreatsword'], ['Lyney', 'Lyney', 'Messenger'], ['Wanderer', 'Wanderer', 'PrototypeAmber'], ['Faruzan', 'Faruzan', 'Messenger'], ['Eula', 'Eula', 'WhiteIronGreatsword'], ['Rosaria', 'Rosaria', 'BlackTassel'], ['Yoimiya', 'Yoimiya', 'Messenger'], ['YunJin', 'YunJin', 'BlackTassel'],
]

function ours(key: string, weapon: string) {
  const m = { key, level: 90, constellation: 0, talents: { auto: 10, skill: 10, burst: 10 }, weapon: { key: weapon, level: 90, refinement: 1 },
    artifacts: { sets: {}, sands: '', goblet: '', circlet: '', liquid: {} } }
  const enemy = { level: 100, res: 0.1 }
  const t0 = { members: [m], active: 0, conds: {}, enemy }
  const off = Object.fromEntries(Object.keys(condDefaults(t0)).map((k) => [k, false]))
  const ctx = { ...t0, conds: off }
  const ts = computeTeamStats(ctx)
  const s = ts.total[0]
  const kit = getKit(key)!
  const bc = buffCtx(ctx, ts, 0)
  const out: Record<string, number> = { hp: s.hp, atk: s.atk, def: s.def, eleMas: s.eleMas ?? 0 }
  for (const h of kit.hits) {
    if (h.enabled && !h.enabled(bc)) continue
    const r = evalHit(h, s, h.extra?.(bc), hitTalentLevel(m, kit, h.talent, s), enemy, 90, h.special?.(bc) ?? 1)
    out[h.id] = r.avg
  }
  for (const p of goProcs(bc, () => ({ en: '', ru: '' }))) out[`proc:${p.id}`] = talentHit(s, (p.ele ?? getCharacter(key).element) as never, 'other', p.base, enemy, 90).avg
  // Lunar-Charged: one contributor's reaction hit, at gcsim's weights (0.6 the first, 0.3 the second, 0.05 the rest)
  if (key === 'Ineffa') {
    const lc = lunarReactionHit(s, 'lunarcharged', 90, enemy)
    Object.assign(out, { lc1: lc * 0.6, lc2: lc * 0.3, lc3: lc * 0.05 })
  }
  return out
}

/** Rows where aspirine differs and the game text says this engine is right (checked 2026-11-30), or rows that are a
 * part of a hit this engine has whole, or not damage at all. */
const KNOWN: Record<string, string> = {
  // the game: "While in combat, Arlecchino gains a 40% Pyro DMG Bonus" (The Balemoon Alone May Know): aspirine leaves it off
  'Arlecchino:skill.arlecchino_blooddebt_dmg': 'in-combat Pyro +40% off there', 'Arlecchino:burst.burst_dmg': 'in-combat Pyro +40% off there',
  // the game: Frostfall Storm +90% EM during the Skill, Ice Storm +1200% EM during the Burst (Itzpapalotl's Star Garments)
  'Citlali:skill.citlali_frostfall_storm_dmg': 'A4 EM bonus off there',
  // aspirine reads Escoffier's Skill and Burst one talent level up (level 11 values at level 10: ×1.0556 on every row)
  'Escoffier:skill.skill_dmg': 'talent level 11 there', 'Escoffier:skill.surging_blade_dmg': 'talent level 11 there', 'Escoffier:burst.burst_dmg': 'talent level 11 there',
  // parts of one hit that this engine has whole (Xingqiu's Skill 1565.7 + 1781.9 = 3347.6; Zhongli's A4 HP part; Rosaria's parts)
  'Xingqiu:skill.xingqiu_skill_1_dmg': 'part', 'Xingqiu:skill.xingqiu_skill_2_dmg': 'part', 'Zhongli:burst.zhongli_additional_dmg': 'part',
  'Rosaria:skill.rosaria_slash_dmg': 'part', 'Rosaria:burst.rosaria_swing_dmg': 'part', 'Rosaria:burst.rosaria_burst_lance_dmg': 'part',
  // Wanderer's A4 wind arrows need the A4 state, a condition left off here
  'Wanderer:skill.wanderer_wind_arrow_dmg': 'condition',
}
const NOT_DAMAGE = /energy_recharge|dmg_reduction|dmg_bonus|hat_hp|crit_dmg_buff/

describe('aspirine.su cross-check', () => {
  for (const [ak, key, weapon] of BUILDS) {
    it(`${key} + ${weapon}`, () => {
      const a = (asp as Record<string, Record<string, number>>)[ak]
      const o = ours(key, weapon)
      const vals = Object.entries(o)
      const miss: string[] = []
      for (const [k, v] of Object.entries(a)) {
        if (!/^(attack|skill|burst|weapon|stats|reaction\.lunar)/.test(k) || !v || /heal|shield|hp_bonus|atk_bonus|lotus_hp|stamina/.test(k) || NOT_DAMAGE.test(k) || KNOWN[`${ak}:${k}`]) continue
        // (a hit of several equal parts is one row here and one per part there: Xiangling's N4 is 4 × 72.6)
        const hit = vals.find(([, x]) => [1, 2, 3, 4, 1 / 2, 1 / 3, 1 / 4].some((n) => Math.abs((x * n) / v - 1) < 0.005))
          // or the parts of one of this engine's hits add up to it (Hu Tao's N5: 125.2 + 132.5)
          || (/_\d$/.test(k) && vals.find(([, x]) => Object.entries(a).some(([k2, v2]) => k2 !== k && k2.replace(/_\d$/, '') === k.replace(/_\d$/, '') && Math.abs((v + v2) / x - 1) < 0.005)))
          // Kazuha's absorbed-element hits need an absorbed element, a condition left off here
          || (/kazuha_plunge_\w+|anemoskill_/.test(k) ? ['absorbed', 0] : undefined)
        if (!hit) miss.push(`${k}=${v}`)
      }
      console.log(key, '\n  ours:', vals.map(([k, v]) => `${k}=${v.toFixed(1)}`).join(' '), '\n  unmatched aspirine:', miss.join(' '))
      expect(miss).toEqual([])
    })
  }
})
