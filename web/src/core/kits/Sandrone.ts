// Port of GO libs/gi/sheets/src/Characters/Sandrone/index.tsx.
import data from '../../data/characters/Sandrone.json'
import type { BuffCtx, HitDef, Kit, Move, Stellar } from '../engine/types'
import { ascOf } from '../stats'
import { extendGeneric, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const A = sp.auto
const S = sp.skill
const B = sp.burst
// GO dm.charged: auto 3 Sweeping Fire, 4 Condensed Beam, 5 beam Stellar-Conduct, 10 beam Stellar Swirl, 6 Power Overdrive;
// dm.skill: 0 Prism Shot, 1 Prism Stellar-Conduct, 3 Prism Stellar Swirl; dm.burst: 0 Bombardment (×3), 1 Ray, 2 Ray
// Stellar-Conduct, 5 Ray Stellar Swirl. passive3 (A0): party Stellar-Conduct/Swirl base DMG +0.7% per 100 ATK (max 14%) and
// Radiance state (Stellar-Conduct in a Polestar Field, Stellar Swirl after a Stellar Swirl); passive1: 2nd Prism Shot ×4 with
// Decoding Power > 50, Ray ×(1 + 10% per Refined Tactics stack, max 10); passive2: EM + 8 per 100 ATK (max 160);
// C1 party Stellar DMG +30%; C2 beam CRIT DMG +40% (+20% per stack, 3); C6 Stellar DMG elevated 20%
const radiance = (c: BuffCtx): Stellar | undefined => {
  const v = num(c.cond('a0StellarRadiance'))
  return v === 1 ? 'stellarconduct' : v === 2 ? 'stellarswirl' : undefined
}
const decoding = (c: BuffCtx) => ascOf(c.member(c.owner)) >= 1 && !!num(c.cond('a1Decoding'))
const prismMult = (c: BuffCtx) => (decoding(c) ? 1 + scalar(sp, 'passive1', 0) : 1)
// (the Ray's bonus comes from the Refined Tactics stacks alone, whatever the Decoding Power at the Burst)
const rayMult = (c: BuffCtx) => (ascOf(c.member(c.owner)) >= 1 ? 1 + scalar(sp, 'passive1', 1) * Math.min(10, num(c.cond('a1Tactics'))) : 1)
// (C2 is a Radiance effect as a whole: no Radiance, no CRIT DMG; the beam that is fired already counts as a stack)
const beamCrit = (c: BuffCtx) => (c.member(c.owner).constellation >= 2 && radiance(c)
  ? { critDMG_: scalar(sp, 'constellation2', 0) + scalar(sp, 'constellation2', 1) * Math.min(3, num(c.cond('c2Stacks'))) } : {})

const cryo = (id: string, en: string, ru: string, talent: 'auto' | 'skill' | 'burst', move: Move, mv: number[], extra?: HitDef['extra'], special?: HitDef['special']): HitDef => ({
  id, label: t(en, ru), talent, element: 'cryo', move, kind: { type: 'talent', scaling: { atk: mv } }, extra, special,
})
const stellar = (id: string, en: string, ru: string, talent: 'auto' | 'skill' | 'burst', v: Stellar, mv: number[], special?: HitDef['special'], extra?: HitDef['extra']): HitDef => ({
  id, label: t(en, ru), talent, element: 'cryo', move: 'other', kind: { type: 'stellarDirect', stellar: v, resist: 'cryo', scaling: { atk: mv } },
  special, extra, enabled: (c) => radiance(c) === v,
})

const cons = (c: BuffCtx) => c.member(c.owner).constellation
/** a constellation's own Stellar hit at a fixed share of ATK */
const consStellar = (id: string, en: string, ru: string, v: Stellar, n: number, mv: number, extra?: HitDef['extra']): HitDef => ({
  id, label: t(en, ru), talent: 'auto', element: 'cryo', move: 'other', kind: { type: 'stellarDirect', stellar: v, resist: 'cryo', scaling: { atk: Array(15).fill(mv) } },
  extra, enabled: (c) => cons(c) >= n && radiance(c) === v,
})

export const Sandrone: Kit = extendGeneric(data, {
  drop: ['auto3', 'auto4', 'auto5', 'auto6', 'auto7'],
  dropTalents: ['skill', 'burst'],
  hits: [
    cryo('sweep', 'Charged: Sweeping Fire', 'Заряженная: сметающий огонь', 'auto', 'charged', A[3]),
    cryo('beam', 'Charged: Condensed Beam', 'Заряженная: сгущённый луч', 'auto', 'charged', A[4], beamCrit),
    stellar('beamSc', 'Condensed Beam: Stellar-Conduct', 'Сгущённый луч: звёздная проводимость', 'auto', 'stellarconduct', A[5], undefined, beamCrit),
    stellar('beamSs', 'Condensed Beam: Stellar Swirl', 'Сгущённый луч: звёздное рассеивание', 'auto', 'stellarswirl', A[10], undefined, beamCrit),
    cryo('overdrive', 'Power Overdrive DMG', 'Урон перегрузки мощности', 'auto', 'charged', A[6]),
    cryo('prism1', 'Skill: Prism Shot', 'Навык: призменный выстрел', 'skill', 'skill', S[0]),
    cryo('prism2', 'Skill: 2nd Prism Shot (A1 ×4)', 'Навык: 2-й призменный выстрел (A1 ×4)', 'skill', 'skill', S[0], undefined, prismMult),
    stellar('prismSc', 'Prism Shot: Stellar-Conduct', 'Призменный выстрел: звёздная проводимость', 'skill', 'stellarconduct', S[1], prismMult),
    stellar('prismSs', 'Prism Shot: Stellar Swirl', 'Призменный выстрел: звёздное рассеивание', 'skill', 'stellarswirl', S[3], prismMult),
    cryo('bombard', 'Burst: Bombardment (each of 3)', 'Взрыв: бомбардировка (каждый из 3)', 'burst', 'burst', B[0]),
    cryo('ray', 'Burst: Convective Inhibition Ray', 'Взрыв: луч конвективного подавления', 'burst', 'burst', B[1]),
    stellar('raySc', 'Ray: Stellar-Conduct', 'Луч: звёздная проводимость', 'burst', 'stellarconduct', B[2], rayMult),
    stellar('raySs', 'Ray: Stellar Swirl', 'Луч: звёздное рассеивание', 'burst', 'stellarswirl', B[5], rayMult),
    // C4: a coordinated shot once every 4s when she deals Stellar DMG; C6: the third beam of a Decoding period and the
    // ones after it fire 4 more hits each (a Condensed Cluster Beam, a beam for C2)
    consStellar('c4Sc', 'C4: Resonance Cannon (Stellar-Conduct)', 'C4: резонансная пушка (звёздная проводимость)', 'stellarconduct', 4, scalar(sp, 'constellation4', 0)),
    consStellar('c4Ss', 'C4: Resonance Cannon (Stellar Swirl)', 'C4: резонансная пушка (звёздное рассеивание)', 'stellarswirl', 4, scalar(sp, 'constellation4', 2)),
    { id: 'c6Beam', label: t('C6: Condensed Cluster Beam (each of 4)', 'C6: сгущённый кластерный луч (каждый из 4)'), talent: 'auto', element: 'cryo', move: 'other',
      kind: { type: 'talent', scaling: { atk: Array(15).fill(scalar(sp, 'constellation6', 0)) } }, enabled: (c) => cons(c) >= 6 && !radiance(c) },
    consStellar('c6BeamSc', 'C6: Cluster Beam (Stellar-Conduct, each of 4)', 'C6: кластерный луч (звёздная проводимость, каждый из 4)', 'stellarconduct', 6, scalar(sp, 'constellation6', 1), beamCrit),
    consStellar('c6BeamSs', 'C6: Cluster Beam (Stellar Swirl, each of 4)', 'C6: кластерный луч (звёздное рассеивание, каждый из 4)', 'stellarswirl', 6, scalar(sp, 'constellation6', 3), beamCrit),
  ],
  buffs: [
    { id: 'radiance', label: t('Radiance: 1 = Stellar-Conduct, 2 = Stellar Swirl', 'Сияние: 1 = звёздная проводимость, 2 = звёздное рассеивание'), target: 'self',
      cond: { id: 'a0StellarRadiance', label: t('Radiance state', 'Состояние сияния'), kind: 'stacks', max: 2, default: 1 }, value: () => ({}) },
    { id: 'a0', label: t('A0: party Stellar base DMG +0.7% per 100 ATK (max 14%)', 'A0: базовый звёздный урон отряда +0.7% за 100 атаки (макс. 14%)'), target: 'team',
      value: (c) => { const v = Math.min(scalar(sp, 'passive3', 1), scalar(sp, 'passive3', 0) * ownerTotal(c, 'atk') / 100); return { stellarconduct_baseDmg_: v, stellarswirl_baseDmg_: v } } },
    { id: 'a1', label: t('A1: Decoding Power above 50', 'A1: сила декодирования выше 50'), target: 'self',
      cond: { id: 'a1Decoding', label: t('Decoding Power > 50', 'Декодирование > 50'), kind: 'toggle', default: true }, value: () => ({}) },
    { id: 'a1tactics', label: t('A1: Refined Tactics stacks (Ray)', 'A1: стаки отточенной тактики (луч)'), target: 'self',
      cond: { id: 'a1Tactics', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 10, default: 10 }, value: () => ({}) },
    { id: 'a4', label: t('A4: EM + 8 per 100 ATK (max 160)', 'A4: МС + 8 за 100 атаки (макс. 160)'), target: 'self', minAsc: 4,
      value: (c) => ({ eleMas: Math.min(scalar(sp, 'passive2', 1), scalar(sp, 'passive2', 0) * (c.premod[c.owner].atk ?? 0)) }) },
    { id: 'c1', label: t('C1: party Stellar DMG +30%', 'C1: звёздный урон отряда +30%'), target: 'team', minConst: 1,
      cond: { id: 'c1Decoding', label: t('In Decoding mode', 'В режиме декодирования'), kind: 'toggle', default: true },
      value: () => ({ stellarconduct_dmg_: scalar(sp, 'constellation1', 0), stellarswirl_dmg_: scalar(sp, 'constellation1', 0) }) },
    { id: 'c2', label: t('C2: beam CRIT DMG stacks', 'C2: стаки крит. урона луча'), target: 'self', minConst: 2,
      cond: { id: 'c2Stacks', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 3, default: 3 }, value: () => ({}) },
    { id: 'c6', label: t('C6: Stellar DMG elevated 20%', 'C6: звёздный урон повышен на 20%'), target: 'self', minConst: 6,
      value: () => ({ stellarconduct_specialDmg_: scalar(sp, 'constellation6', 2), stellarswirl_specialDmg_: scalar(sp, 'constellation6', 2) }) },
  ],
})
