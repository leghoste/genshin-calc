// Port of GO libs/gi/sheets/src/Characters/Qiqi/index.tsx: Revelation (Burst Stellar-Conduct hit, party reaction bonus), C2, C6
// (other talent hits from the generic table). Cross-checked with the in-game text on nanoka.cc.
import data from '../../data/characters/Qiqi.json'
import type { Kit } from '../engine/types'
import { extendGeneric, num, ownerTotal, RADIANCE_SC_TOGGLE, radianceScOn, REVELATION_TOGGLE, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO dm.burst[6]: Radiance: Stellar-Conduct extra Burst hit (Stellar-Conduct DMG, Cryo RES). lockedPassive[1]: with the Herald of
// Frost out, party Superconduct and Stellar-Conduct DMG +50% (Radiance: Stellar-Conduct); Cryo Swirl / Stellar Swirl +50% in
// Radiance: Stellar Swirl (not modelled: Qiqi only enters it after a Stellar Swirl). C2: Normal/Charged DMG +15% vs Cryo-affected
// enemies; Radiance: ATK +50%. C6 (Revelation): after the Burst, 4 Glimpse of Mystery stacks: the active character's (not Qiqi)
// Stellar-Conduct/Stellar Swirl DMG + 600% of Qiqi's ATK
export const Qiqi: Kit = extendGeneric(data, {
  drop: ['burst4'],
  hits: [
    { id: 'burstSc', label: t('Burst: Stellar-Conduct hit', 'Взрыв: удар звёздной проводимости'), talent: 'burst', element: 'cryo', move: 'other',
      kind: { type: 'stellarDirect', stellar: 'stellarconduct', resist: 'cryo', scaling: { atk: sp.burst[6] } }, enabled: radianceScOn },
  ],
  buffs: [
    REVELATION_TOGGLE,
    RADIANCE_SC_TOGGLE,
    { id: 'lk', label: t('Revelation: party Superconduct/Stellar-Conduct DMG +50% (Herald out)', 'Откровение: урон сверхпроводника/звёздной проводимости отряда +50% (вестник на поле)'), target: 'team',
      cond: { id: 'QiqiLk', label: t('Herald of Frost on the field', 'Вестник мороза на поле'), kind: 'toggle', default: true },
      value: (c) => (radianceScOn(c) && num(c.cond('QiqiLk')) ? { superconduct_dmg_: scalar(sp, 'lockedPassive', 1), stellarconduct_dmg_: scalar(sp, 'lockedPassive', 1) } : {}) },
    { id: 'c2', label: t('C2: Normal/Charged DMG +15% vs Cryo-affected', 'C2: урон обычных/заряженных +15% по врагам под крио'), target: 'self', minConst: 2,
      cond: { id: 'QiqiC2', label: t('Enemy affected by Cryo', 'Враг под крио'), kind: 'toggle', default: true },
      value: () => ({ normal_dmg_: 0.15, charged_dmg_: 0.15 }) },
    { id: 'c2Atk', label: t('C2 (Radiance): ATK +50%', 'C2 (сияние): атака +50%'), target: 'self', minConst: 2,
      value: (c) => (radianceScOn(c) ? { atk_: scalar(sp, 'constellation2', 0) } : {}) },
    { id: 'c6', label: t("C6: active character's Stellar-Conduct DMG + 600% of Qiqi's ATK", 'C6: урон звёздной проводимости активного + 600% атаки Ци Ци'), target: 'active', minConst: 6,
      cond: { id: 'QiqiC6', label: t('Glimpse of Mystery stacks left', 'Есть стаки Проблеска тайны'), kind: 'toggle', default: true },
      value: (c) => {
        if (!num(c.cond('lockRevelation')) || c.target === c.owner) return {}
        const v = scalar(sp, 'constellation6', 1) * ownerTotal(c, 'atk')
        return { stellarconduct_dmgInc: v, stellarswirl_dmgInc: v }
      } },
  ],
})
