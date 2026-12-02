// Port of GO libs/gi/sheets/src/Characters/Columbina/index.tsx (C0–C6 team-relevant parts).
import data from '../../data/characters/Columbina.json'
import type { Kit } from '../engine/types'
import { autoRows, allLunar, at, num, ownerTotal, scalar, t, talentLevelOf, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const B = sp.burst
// GO dm.skill: 0 skill DMG, 1 Gravity Ripple, 2 GI Lunar-Charged, 3 GI Lunar-Bloom, 4 GI Lunar-Crystallize
// GO dm.burst: 0 skill DMG, 1 lunar_dmg_ in domain
const boosts = { c3: 'skill', c5: 'burst' } as const

export const Columbina: Kit = {
  key: 'Columbina',
  isMoonsign: true,
  ...boosts,
  hits: [
    ...autoRows(data),
    { id: 'skill', label: t('Skill DMG', 'Урон навыка'), talent: 'skill', element: 'hydro', move: 'skill', kind: { type: 'talent', scaling: { hp: S[0] } } },
    { id: 'ripple', label: t('Gravity Ripple', 'Гравитационная рябь'), talent: 'skill', element: 'hydro', move: 'skill', kind: { type: 'talent', scaling: { hp: S[1] } } },
    { id: 'giCharged', label: t('Gravity Interference: Lunar-Charged', 'Гравитационная помеха: лунный заряд'), talent: 'skill', element: 'hydro', move: 'skill', kind: { type: 'lunarDirect', lunar: 'lunarcharged', scaling: { hp: S[2] } } },
    { id: 'giBloom', label: t('Gravity Interference: Lunar-Bloom (each)', 'Гравитационная помеха: лунная бутонизация (каждый)'), talent: 'skill', element: 'hydro', move: 'skill', kind: { type: 'lunarDirect', lunar: 'lunarbloom', scaling: { hp: S[3] } } },
    { id: 'giCrystallize', label: t('Gravity Interference: Lunar-Crystallize', 'Гравитационная помеха: лунный кристалл'), talent: 'skill', element: 'hydro', move: 'skill', kind: { type: 'lunarDirect', lunar: 'lunarcrystallize', scaling: { hp: S[4] } } },
    { id: 'burst', label: t('Burst DMG', 'Урон взрыва'), talent: 'burst', element: 'hydro', move: 'burst', kind: { type: 'talent', scaling: { hp: B[0] } } },
  ],
  buffs: [
    {
      id: 'a0Base', label: t('Moonsign: Base DMG Bonus from HP', 'Лунное знамение: базовый бонус от HP'), target: 'team',
      value: (c) => allLunar('_baseDmg_', Math.min(scalar(sp, 'passive3', 0) * ownerTotal(c, 'hp') / 1000, scalar(sp, 'passive3', 1))),
    },
    {
      id: 'domain', label: t('Lunar Domain: Lunar Reaction DMG', 'Лунный домен: урон лунных реакций'), target: 'team',
      cond: { id: 'burstDomain', label: t('Inside Lunar Domain', 'В лунном домене'), kind: 'toggle', default: true },
      value: (c) => allLunar('_dmg_', at(B[1], talentLevelOf(c.member(c.owner), boosts, 'burst'))),
    },
    {
      id: 'a1', label: t('A1: CRIT Rate stacks', 'A1: стаки шанса крита'), target: 'self', minAsc: 1,
      cond: { id: 'a1Stacks', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 3, default: 3 },
      value: (c) => ({ critRate_: Math.min(num(c.cond('a1Stacks') ?? 3), 3) * scalar(sp, 'passive1', 0) }),
    },
    // Constellations: Elevation on all lunar reactions, one per constellation
    ...[1, 2, 3, 4, 5, 6].map((n) => ({
      id: `c${n}Elevation`, label: t(`C${n}: Lunar Elevation`, `C${n}: Возвышение лунных реакций`), target: 'team' as const, minConst: n,
      value: () => allLunar('_specialDmg_', scalar(sp, `constellation${n}`, n === 1 ? 6 : n === 2 ? 6 : n === 4 ? 5 : n === 6 ? 1 : 0)),
    })),
    {
      id: 'c2hp', label: t('C2: Max HP', 'C2: макс. HP'), target: 'self', minConst: 2,
      cond: { id: 'c2Brilliance', label: t('Lunar Brilliance', 'Лунное сияние'), kind: 'toggle', default: true },
      value: () => ({ hp_: scalar(sp, 'constellation2', 1) }),
    },
    {
      id: 'c2def', label: t('C2: active character DEF from HP (Lunar-Crystallize)', 'C2: защита активного от HP (кристаллизация)'), target: 'active', minConst: 2,
      cond: { id: 'c2Brilliance', label: t('Lunar Brilliance', 'Лунное сияние'), kind: 'toggle', default: true },
      value: (c) => (c.tally.moonsign >= 2 ? { def: scalar(sp, 'constellation2', 5) * ownerTotal(c, 'hp') } : {}),
    },
    {
      id: 'c6', label: t('C6: Geo CRIT DMG (Lunar-Crystallize)', 'C6: крит. урон гео (кристаллизация)'), target: 'team', minConst: 6,
      cond: { id: 'c6Lunarcrystallize', label: t('Lunar-Crystallize triggered', 'Кристаллизация сработала'), kind: 'toggle', default: true },
      value: () => ({ hydro_critDMG_: 0.8, geo_critDMG_: 0.8 }),
    },
  ],
}
