// Port of GO libs/gi/sheets/src/Characters/Navia/index.tsx.
import data from '../../data/characters/Navia.json'
import type { BuffCtx, Element, HitDef, Kit, Move } from '../engine/types'
import { ascOf } from '../stats'
import { extendGeneric, num, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const A = sp.auto
const S = sp.skill
const B = sp.burst
// GO dm: auto 0..3 N1..N4 (N3 ×3), 4 charged cyclic, 5 charged final, 8..10 plunge; skill 0 Rosula Shardshot base,
// 1 +15% per Crystal Shrapnel over 3, 4 Surging Blade; burst 0 skill DMG, 1 Cannon Fire Support.
// passive1: Geo infusion and Normal/Charged/Plunging DMG +40% after the Skill; passive2: ATK +20% per
// Pyro/Electro/Cryo/Hydro teammate (max 2); C2 shot CRIT Rate +12% per shrapnel (max 3); C4 Geo RES −20%;
// C6 shot CRIT DMG +45% per shrapnel over 3
const shards = (c: BuffCtx) => Math.min(6, Math.max(0, num(c.cond('skillCharges'))))
const fired = (n: number) => (n >= 3 ? 11 : n === 2 ? 9 : n === 1 ? 7 : 5)
// GO: total Shardshot DMG multiplier by pellets hit (marked "TODO: verify" in GO; gcsim agrees for 7 and 11 pellets:
// 1 shrapnel / 7 hits = 140%, 5 shrapnel / 11 hits = 200% of the base, presets/fixtures/gcsim-navia.json)
const HIT_MULT = [0, 0, 0.05, 0.1, 0.15, 0.2, 0.36, 0.4, 0.6, 0.66, 0.9, 1]
// what the Crystal Shrapnel a firing consumes adds to that firing: DMG +15% per stack over 3, C2 CRIT Rate +12% per stack
// (max 3), C6 CRIT DMG +45% per stack over 3
function shrapnelBonus(c: BuffCtx): Record<string, number> {
  const m = c.member(c.owner)
  const n = shards(c)
  const out: Record<string, number> = {}
  if (n > 3) out.skill_dmg_ = (n - 3) * scalar(sp, 'skill', 1)
  if (m.constellation >= 2) out.skill_critRate_ = Math.min(n, 3) * scalar(sp, 'constellation2', 0)
  if (m.constellation >= 6 && n > 3) out.skill_critDMG_ = (n - 3) * scalar(sp, 'constellation6', 0)
  return out
}
const infused = (c: BuffCtx) => ascOf(c.member(c.owner)) >= 1 && !!num(c.cond('a1AfterSkill'))

function auto(id: string, en: string, ru: string, i: number, move: Move, geo: boolean): HitDef {
  const ele: Element = geo ? 'geo' : 'physical'
  return {
    id: `${id}${geo ? 'Geo' : ''}`, label: t(`${en}${geo ? ' (Geo)' : ''}`, `${ru}${geo ? ' (гео)' : ''}`),
    talent: 'auto', element: ele, move, kind: { type: 'talent', scaling: { atk: A[i] } },
    enabled: (c) => infused(c) === geo,
  }
}
const autos = (geo: boolean): HitDef[] => [
  auto('N1', 'N1', 'Обычная 1', 0, 'normal', geo),
  auto('N2', 'N2', 'Обычная 2', 1, 'normal', geo),
  auto('N3', 'N3 (each)', 'Обычная 3 (каждый)', 2, 'normal', geo),
  auto('N4', 'N4', 'Обычная 4', 3, 'normal', geo),
  auto('CAcyclic', 'Charged: cyclic', 'Заряженная: цикл', 4, 'charged', geo),
  auto('CAfinal', 'Charged: final', 'Заряженная: финал', 5, 'charged', geo),
  auto('plunge', 'Plunge DMG', 'Урон в падении', 8, 'plunging', geo),
  auto('low', 'Low Plunge', 'Низкий удар', 9, 'plunging', geo),
  auto('high', 'High Plunge', 'Высокий удар', 10, 'plunging', geo),
]

export const Navia: Kit = extendGeneric(data, {
  dropTalents: ['auto', 'skill', 'burst'],
  hits: [
    ...autos(false),
    ...autos(true),
    {
      id: 'shardshot', label: t('Skill: Rosula Shardshot', 'Навык: выстрел Розулы'), talent: 'skill', element: 'geo', move: 'skill',
      kind: { type: 'talent', scaling: { atk: S[0] } },
      special: (c) => 1 + HIT_MULT[Math.min(fired(shards(c)), Math.max(0, Math.min(11, num(c.cond('shotsHit')))))],
      extra: shrapnelBonus,
    },
    // the Blade a firing summons takes that firing's Shrapnel bonuses too (DMG: Fandom gameplay note, gcsim, GO; C2/C6
    // name the whole Ceremonial Crystalshot, gcsim applies them to the Blade)
    { id: 'blade', label: t('Skill: Surging Blade', 'Навык: Клинок бурных вод'), talent: 'skill', element: 'geo', move: 'skill', kind: { type: 'talent', scaling: { atk: S[4] } },
      extra: shrapnelBonus },
    { id: 'burst', label: t('Burst: skill DMG', 'Взрыв: урон навыка'), talent: 'burst', element: 'geo', move: 'burst', kind: { type: 'talent', scaling: { atk: B[0] } } },
    { id: 'cannon', label: t('Burst: Cannon Fire Support', 'Взрыв: огневая поддержка'), talent: 'burst', element: 'geo', move: 'burst', kind: { type: 'talent', scaling: { atk: B[1] } } },
  ],
  buffs: [
    { id: 'shards', label: t('Crystal Shrapnel and pellets hit', 'Кристальная шрапнель и попавшие осколки'), target: 'self',
      cond: { id: 'skillCharges', label: t('Crystal Shrapnel', 'Кристальная шрапнель'), kind: 'stacks', max: 6, default: 3 }, value: () => ({}) },
    { id: 'pellets', label: t('Shardshot pellets that hit', 'Попавшие осколки выстрела'), target: 'self',
      cond: { id: 'shotsHit', label: t('Pellets hit', 'Попавших осколков'), kind: 'stacks', max: 11, default: 11 }, value: () => ({}) },
    { id: 'a1', label: t('A1: Geo infusion, Normal/Charged/Plunging DMG +40%', 'A1: гео наделение, урон обычных/заряженных/в падении +40%'), target: 'self', minAsc: 1,
      cond: { id: 'a1AfterSkill', label: t('After the Skill (4s)', 'После навыка (4 с)'), kind: 'toggle', default: true },
      value: () => { const v = scalar(sp, 'passive1', 0); return { normal_dmg_: v, charged_dmg_: v, plunging_dmg_: v } } },
    { id: 'a4', label: t('A4: ATK +20% per Pyro/Electro/Cryo/Hydro teammate', 'A4: атака +20% за пиро/электро/крио/гидро союзника'), target: 'self', minAsc: 4,
      value: (c) => {
        const n = (['pyro', 'electro', 'cryo', 'hydro'] as const).reduce((a, e) => a + (c.tally.element[e] ?? 0), 0)
        return { atk_: Math.min(2, n) * scalar(sp, 'passive2', 0) }
      } },
    { id: 'c4', label: t('C4: Geo RES −20%', 'C4: гео сопротивление −20%'), target: 'team', minConst: 4,
      cond: { id: 'c4AfterBurstHit', label: t('Enemy hit by the Burst', 'Враг поражён взрывом'), kind: 'toggle', default: true },
      value: () => ({ geo_enemyRes_: -scalar(sp, 'constellation4', 0) }) },
  ],
})
