// Port of GO libs/gi/sheets/src/Characters/HuTao/index.tsx.
import data from '../../data/characters/HuTao.json'
import type { BuffCtx, Kit } from '../engine/types'
import { at, extendGeneric, hitTalentLevel, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const B = sp.burst
const boosts = { c3: 'skill', c5: 'burst' } as const
// GO dm.skill: 1 ATK increase (×Max HP, capped at 400% base ATK, skill[6]), 2 Blood Blossom; dm.burst: 0 DMG, 1 low-HP DMG.
// passive1: others CRIT Rate +12% after Paramita ends; passive2: Pyro DMG +33% at HP ≤ 50%; C2 Blood Blossom +10% Max HP;
// C4 others CRIT Rate +12%; C6 CRIT Rate +100%
const paramita = (c: BuffCtx) => !!num(c.cond('GuideToAfterlifeVoyage'))

export const HuTao: Kit = extendGeneric(data, {
  dropTalents: ['skill', 'burst'],
  infusion: { element: 'pyro', when: paramita },
  hits: [
    { id: 'blossom', label: t('Blood Blossom', 'Кровавый цветок'), talent: 'skill', element: 'pyro', move: 'skill', kind: { type: 'talent', scaling: { atk: S[2] } },
      extra: (c) => (c.member(c.owner).constellation >= 2 ? { skill_dmgInc: scalar(sp, 'constellation2', 0) * ownerTotal(c, 'hp') } : {}) },
    { id: 'burst', label: t('Burst DMG', 'Урон взрыва'), talent: 'burst', element: 'pyro', move: 'burst', kind: { type: 'talent', scaling: { atk: B[0] } } },
    { id: 'burstLow', label: t('Burst DMG (low HP)', 'Урон взрыва (мало HP)'), talent: 'burst', element: 'pyro', move: 'burst', kind: { type: 'talent', scaling: { atk: B[1] } } },
  ],
  buffs: [
    { id: 'paramita', label: t('Paramita Papilio: ATK from Max HP, Pyro infusion', 'Парамита: атака от макс. HP, пиро наделение'), target: 'self',
      cond: { id: 'GuideToAfterlifeVoyage', label: t('In Paramita Papilio', 'В Парамите'), kind: 'toggle', default: true },
      value: (c) => {
        const lv = hitTalentLevel(c.member(c.owner), boosts, 'skill', c.total[c.owner])
        return { atk: Math.min(at(S[1], lv) * ownerTotal(c, 'hp'), scalar(sp, 'skill', 6) * c.base[c.owner].atk) }
      } },
    { id: 'a1', label: t('A1: others CRIT Rate +12% after Paramita', 'A1: шанс крита союзникам +12% после Парамиты'), target: 'others', minAsc: 1,
      cond: { id: 'FlutterBy', label: t('Paramita just ended (8s)', 'Парамита закончилась (8 с)'), kind: 'toggle', default: false },
      value: () => ({ critRate_: scalar(sp, 'passive1', 0) }) },
    { id: 'a4', label: t('A4: Pyro DMG +33% at HP ≤ 50%', 'A4: пиро урон +33% при HP ≤ 50%'), target: 'self', minAsc: 4,
      cond: { id: 'SanguineRouge', label: t('HP ≤ 50%', 'HP ≤ 50%'), kind: 'toggle', default: true },
      value: () => ({ pyro_dmg_: scalar(sp, 'passive2', 1) }) },
    { id: 'c4', label: t('C4: others CRIT Rate +12%', 'C4: шанс крита союзникам +12%'), target: 'others', minConst: 4,
      cond: { id: 'GardenOfEternalRest', label: t('Enemy with Blood Blossom defeated', 'Побеждён враг с кровавым цветком'), kind: 'toggle', default: false },
      value: () => ({ critRate_: scalar(sp, 'constellation4', 0) }) },
    { id: 'c6', label: t('C6: CRIT Rate +100%', 'C6: шанс крита +100%'), target: 'self', minConst: 6,
      cond: { id: 'ButterflysEmbrace', label: t('HP below 25%', 'HP ниже 25%'), kind: 'toggle', default: false },
      value: () => ({ critRate_: scalar(sp, 'constellation6', 3) }) },
  ],
})
