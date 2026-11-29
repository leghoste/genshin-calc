// Port of GO libs/gi/sheets/src/Characters/Faruzan/index.tsx.
import data from '../../data/characters/Faruzan.json'
import type { BuffCtx, Kit } from '../engine/types'
import { at, extendGeneric, hitTalentLevel, num, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const B = sp.burst
const boosts = { c3: 'skill', c5: 'burst' } as const
// GO dm.burst: 1 Prayerful Wind's Benefit Anemo DMG bonus, 3 Anemo RES −30%; passive2 (Hurricane Guard): Anemo hits of
// characters with the Benefit deal +32% of Faruzan's base ATK; C6 Anemo CRIT DMG +40% with the Benefit
const benefit = (c: BuffCtx) => !!num(c.cond('burstBenefit'))

export const Faruzan: Kit = extendGeneric(data, {
  buffs: [
    { id: 'benefit', label: t("Prayerful Wind's Benefit: Anemo DMG bonus", 'Благословение ветра: бонус анемо урона'), target: 'team',
      cond: { id: 'burstBenefit', label: t('Party has the Benefit', 'У отряда благословение'), kind: 'toggle', default: true },
      value: (c) => {
        const out: Record<string, number> = { anemo_dmg_: at(B[1], hitTalentLevel(c.member(c.owner), boosts, 'burst', c.total[c.owner])) }
        if (c.member(c.owner).constellation >= 6) out.anemo_critDMG_ = scalar(sp, 'constellation6', 0)
        return out
      } },
    { id: 'bale', label: t("Perfidious Wind's Bale: Anemo RES −30%", 'Проклятие ветра: анемо сопротивление −30%'), target: 'team',
      cond: { id: 'burstHit', label: t('Enemy has the Bale', 'На враге проклятие'), kind: 'toggle', default: true },
      value: () => ({ anemo_enemyRes_: -scalar(sp, 'burst', 3) }) },
    { id: 'a4', label: t("A4: Anemo hits + 32% of Faruzan's base ATK", 'A4: анемо удары + 32% базовой атаки Фарузан'), target: 'team', minAsc: 4,
      cond: { id: 'a4Active', label: t('Hurricane Guard active', 'Защита урагана активна'), kind: 'toggle', default: true },
      value: (c) => (benefit(c) ? { anemo_dmgInc: scalar(sp, 'passive2', 0) * c.base[c.owner].atk } : {}) },
  ],
})
