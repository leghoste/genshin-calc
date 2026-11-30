// Port of GO libs/gi/sheets/src/Characters/Clorinde/index.tsx.
import data from '../../data/characters/Clorinde.json'
import type { BuffCtx, HitDef, Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { extendGeneric, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const B = sp.burst
// GO dm.skill: 0 Swift Hunt (normal shot), 1 piercing shot, 3/4/6 Impale the Night at 0% / under 100% / 100%+ Bond (the last ×3), 9 Surging Blade;
// all but the blade count as Normal Attack DMG (Electro). dm.burst: 0 skill DMG.
// passive1: Normal/Burst DMG +20% ATK per stack (3), max 1800 (C2: 30%, max 2700); passive2: CRIT Rate +10% per stack (2);
// C1 extra hits 30% ATK ×2; C4 Burst DMG +2% per 1% Bond (max 200%); C6 CRIT +10%/+70%, extra hits 200% ATK
const a1Inc = (c: BuffCtx) => {
  const m = c.member(c.owner)
  if (ascensionFor(m.level) < 1) return 0
  const n = Math.min(3, Math.max(0, num(c.cond('a1Reactions'))))
  const c2 = m.constellation >= 2
  return Math.min(c2 ? scalar(sp, 'constellation2', 0) : scalar(sp, 'passive1', 1), n * (c2 ? scalar(sp, 'constellation2', 1) : scalar(sp, 'passive1', 2)) * ownerTotal(c, 'atk'))
}
const normalExtra = (c: BuffCtx) => ({ normal_dmgInc: a1Inc(c) })

const shot = (id: string, en: string, ru: string, mv: number[]): HitDef => ({
  id, label: t(en, ru), talent: 'skill', element: 'electro', move: 'normal', kind: { type: 'talent', scaling: { atk: mv } }, extra: normalExtra,
})
const flat = (id: string, en: string, ru: string, key: 'constellation1' | 'constellation6', i: number, minC: number): HitDef => ({
  id, label: t(en, ru), talent: 'skill', element: 'electro', move: 'normal',
  kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, key, i) * (stats.atk ?? 0) }, extra: normalExtra,
  enabled: (c) => c.member(c.owner).constellation >= minC,
})

export const Clorinde: Kit = extendGeneric(data, {
  dropTalents: ['skill', 'burst'],
  hits: [
    shot('swift', 'Skill: Swift Hunt shot', 'Навык: выстрел Быстрой охоты', S[0]),
    shot('pierce', 'Skill: Swift Hunt piercing shot', 'Навык: пронзающий выстрел', S[1]),
    shot('thrust1', 'Skill: Impale the Night (0% Bond)', 'Навык: Пронзить ночь (узы 0%)', S[3]),
    shot('thrust2', 'Skill: Impale the Night (Bond under 100%)', 'Навык: Пронзить ночь (узы <100%)', S[4]),
    shot('thrust3', 'Skill: Impale the Night (Bond 100%+, each of 3)', 'Навык: Пронзить ночь (узы ≥100%, каждый из 3)', S[6]),
    { id: 'blade', label: t('Skill: Surging Blade', 'Навык: волнующий клинок'), talent: 'skill', element: 'electro', move: 'skill', kind: { type: 'talent', scaling: { atk: S[9] } } },
    { id: 'burst', label: t('Burst DMG (each of 5)', 'Урон взрыва (каждый из 5)'), talent: 'burst', element: 'electro', move: 'burst', kind: { type: 'talent', scaling: { atk: B[0] } },
      extra: (c) => ({ burst_dmgInc: a1Inc(c) }) },
    flat('c1', 'C1: Nightwatch Shade (each)', 'C1: ночной страж (каждый)', 'constellation1', 1, 1),
    flat('c6', 'C6: Glimbright Shade', 'C6: сияющая тень', 'constellation6', 4, 6),
  ],
  buffs: [
    { id: 'a1', label: t('A1: Electro reactions nearby (Normal/Burst DMG by ATK)', 'A1: электро реакции рядом (урон обычных/взрыва от атаки)'), target: 'self',
      cond: { id: 'a1Reactions', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 3, default: 3 }, value: () => ({}) },
    { id: 'a4', label: t('A4: CRIT Rate +10% per Bond of Life change', 'A4: шанс крита +10% за изменение уз жизни'), target: 'self', minAsc: 4,
      cond: { id: 'a4BondChanges', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 2, default: 2 },
      value: (c) => ({ critRate_: Math.min(2, num(c.cond('a4BondChanges'))) * scalar(sp, 'passive2', 2) }) },
    { id: 'c4', label: t('C4: Burst DMG +2% per 1% Bond of Life', 'C4: урон взрыва +2% за 1% уз жизни'), target: 'self', minConst: 4,
      cond: { id: 'c4BondPercent', label: t('Bond of Life, %', 'Узы жизни, %'), kind: 'stacks', max: 100, default: 100 },
      value: (c) => ({ burst_dmg_: Math.min(scalar(sp, 'constellation4', 1), num(c.cond('c4BondPercent')) * scalar(sp, 'constellation4', 0)) }) },
    { id: 'c6', label: t('C6: CRIT +10%/+70% after the Skill', 'C6: крит +10%/+70% после навыка'), target: 'self', minConst: 6,
      cond: { id: 'c6AfterSkill', label: t('After the Skill (12s)', 'После навыка (12 с)'), kind: 'toggle', default: true },
      value: () => ({ critRate_: scalar(sp, 'constellation6', 0), critDMG_: scalar(sp, 'constellation6', 1) }) },
  ],
})
