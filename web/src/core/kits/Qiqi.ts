// Port of GO libs/gi/sheets/src/Characters/Qiqi/index.tsx: Revelation locked passive and C2 (talent hits from the generic table).
import data from '../../data/characters/Qiqi.json'
import type { Kit } from '../engine/types'
import { extendGeneric, num, RADIANCE_SC_TOGGLE, radianceScOn, REVELATION_TOGGLE, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO lockedPassive[1]: with the Herald of Frost out, party Superconduct and Stellar-Conduct DMG +50% (Radiance: Stellar-Conduct);
// Cryo Swirl / Stellar Swirl +50% in Radiance: Stellar Swirl (not modelled: Qiqi only enters it after a Stellar Swirl);
// C2 (Radiance): ATK +50%
export const Qiqi: Kit = extendGeneric(data, {
  buffs: [
    REVELATION_TOGGLE,
    RADIANCE_SC_TOGGLE,
    { id: 'lk', label: t('Revelation: party Superconduct/Stellar-Conduct DMG +50% (Herald out)', 'Откровение: урон сверхпроводника/звёздной проводимости отряда +50% (вестник на поле)'), target: 'team',
      cond: { id: 'QiqiLk', label: t('Herald of Frost on the field', 'Вестник мороза на поле'), kind: 'toggle', default: true },
      value: (c) => (radianceScOn(c) && num(c.cond('QiqiLk')) ? { superconduct_dmg_: scalar(sp, 'lockedPassive', 1), stellarconduct_dmg_: scalar(sp, 'lockedPassive', 1) } : {}) },
    { id: 'c2', label: t('C2 (Radiance): ATK +50%', 'C2 (сияние): атака +50%'), target: 'self', minConst: 2,
      value: (c) => (radianceScOn(c) ? { atk_: scalar(sp, 'constellation2', 0) } : {}) },
  ],
})
