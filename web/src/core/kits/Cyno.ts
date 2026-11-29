// Port of GO libs/gi/sheets/src/Characters/Cyno/index.tsx (incl. the Revelation / Radiance: Stellar-Conduct bolts).
import data from '../../data/characters/Cyno.json'
import type { BuffCtx, HitDef, Kit, Move } from '../engine/types'
import { ascensionFor } from '../stats'
import { extendGeneric, num, ownerTotal, RADIANCE_SC_TOGGLE, radianceScOn, REVELATION_TOGGLE, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const B = sp.burst
// GO dm.burst (Pactsworn Pathclearer, counted as Normal/Charged/Plunging, Electro): 0..3 N1..N4 (N4 ×2), 5 N5, 6 charged,
// 8..10 plunge, 11 EM +100. dm.skill: 0 Skill, 1 Mortuary Rite. passive1: Skill DMG +35% in Judication, Duststalker Bolt 100% ATK;
// passive2: Pathclearer Normal +150% EM, bolts +250% EM; C2 Electro DMG +10% per stack (5)
const a4 = (c: BuffCtx, i: number) => (ascensionFor(c.member(c.owner).level) >= 4 ? scalar(sp, 'passive2', i) * ownerTotal(c, 'eleMas') : 0)
const judication = (c: BuffCtx) => (ascensionFor(c.member(c.owner).level) >= 1 && num(c.cond('a1Judication')) ? { skill_dmg_: scalar(sp, 'passive1', 0) } : {})
const path = (id: string, en: string, ru: string, i: number, move: Move): HitDef => ({
  id, label: t(`Pathclearer ${en}`, `Путь: ${ru}`), talent: 'burst', element: 'electro', move, kind: { type: 'talent', scaling: { atk: B[i] } },
  extra: move === 'normal' ? (c) => ({ normal_dmgInc: a4(c, 0) }) : undefined,
})

export const Cyno: Kit = extendGeneric(data, {
  dropTalents: ['skill', 'burst'],
  hits: [
    path('N1', 'N1', 'обычная 1', 0, 'normal'), path('N2', 'N2', 'обычная 2', 1, 'normal'), path('N3', 'N3', 'обычная 3', 2, 'normal'),
    path('N4', 'N4 (each)', 'обычная 4 (каждый)', 3, 'normal'), path('N5', 'N5', 'обычная 5', 5, 'normal'),
    path('CA', 'Charged Attack', 'заряженная атака', 6, 'charged'),
    path('plunge', 'Plunge DMG', 'урон в падении', 8, 'plunging'), path('low', 'Low Plunge', 'низкий удар', 9, 'plunging'), path('high', 'High Plunge', 'высокий удар', 10, 'plunging'),
    { id: 'skill', label: t('Skill DMG', 'Урон навыка'), talent: 'skill', element: 'electro', move: 'skill', kind: { type: 'talent', scaling: { atk: S[0] } }, extra: judication },
    { id: 'rite', label: t('Mortuary Rite', 'Погребальный обряд'), talent: 'skill', element: 'electro', move: 'skill', kind: { type: 'talent', scaling: { atk: S[1] } }, extra: judication },
    { id: 'bolt', label: t('A1: Duststalker Bolt (each)', 'A1: стрела пыльного охотника (каждая)'), talent: 'skill', element: 'electro', move: 'skill',
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'passive1', 1) * (stats.atk ?? 0) },
      extra: (c) => ({ skill_dmgInc: a4(c, 1) }), enabled: (c) => ascensionFor(c.member(c.owner).level) >= 1 && !radianceScOn(c) },
    // Revelation, Radiance: Stellar-Conduct: Duststalker Bolts - Starsame, 200% ATK + 600% EM (A4), Stellar-Conduct DMG
    { id: 'boltStarsame', label: t('A1: Duststalker Bolt - Starsame (each)', 'A1: звёздная стрела пыльного охотника (каждая)'), talent: 'skill', element: 'electro', move: 'other',
      kind: { type: 'stellarDirect', stellar: 'stellarconduct', resist: 'electro', scaling: ({ stats }) => scalar(sp, 'passive1', 2) * (stats.atk ?? 0) },
      extra: (c) => ({ stellarconduct_dmgInc: a4(c, 2) }), enabled: (c) => ascensionFor(c.member(c.owner).level) >= 1 && radianceScOn(c) },
  ],
  buffs: [
    REVELATION_TOGGLE,
    RADIANCE_SC_TOGGLE,
    { id: 'burst', label: t('Pactsworn Pathclearer: EM +100', 'Путь: МС +100'), target: 'self',
      cond: { id: 'afterBurst', label: t('In Pactsworn Pathclearer', 'В Пути'), kind: 'toggle', default: true },
      value: () => ({ eleMas: scalar(sp, 'burst', 11) }) },
    { id: 'a1', label: t('A1: Endseer stance (Skill DMG +35%)', 'A1: Судилище (урон навыка +35%)'), target: 'self',
      cond: { id: 'a1Judication', label: t('Judication active', 'Судилище активно'), kind: 'toggle', default: true }, value: () => ({}) },
    { id: 'c2', label: t('C2: Electro DMG +10% per stack', 'C2: электро урон +10% за стак'), target: 'self', minConst: 2,
      cond: { id: 'c2NormHitStacks', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 5, default: 5 },
      value: (c) => ({ electro_dmg_: Math.min(5, num(c.cond('c2NormHitStacks'))) * scalar(sp, 'constellation2', 0) }) },
  ],
})
