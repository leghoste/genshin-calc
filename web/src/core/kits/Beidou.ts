// Port of GO libs/gi/sheets/src/Characters/Beidou/index.tsx: C6 incl. its Radiance: Stellar-Conduct upgrade (talent hits from the generic table).
import data from '../../data/characters/Beidou.json'
import type { Kit } from '../engine/types'
import { extendGeneric, RADIANCE_SC_TOGGLE, radianceScOn, REVELATION_TOGGLE, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO dm.constellation6: 0 Electro RES −15% during the Burst; in Radiance: Stellar-Conduct also 1 Cryo RES −15% and 2 active character EM +200
export const Beidou: Kit = extendGeneric(data, {
  buffs: [
    REVELATION_TOGGLE,
    RADIANCE_SC_TOGGLE,
    { id: 'c6', label: t('C6: enemy Electro RES −15% (Burst)', 'C6: электро сопр. врага −15% (взрыв)'), target: 'team', minConst: 6,
      cond: { id: 'c6Burst', label: t('Stormbreaker active', 'Взрыв активен'), kind: 'toggle', default: true },
      value: (c) => (c.cond('c6Burst') ? { electro_enemyRes_: -scalar(sp, 'constellation6', 0), ...(radianceScOn(c) ? { cryo_enemyRes_: -scalar(sp, 'constellation6', 1) } : {}) } : {}) },
    { id: 'c6Em', label: t('C6 (Radiance): active character EM +200', 'C6 (сияние): МС активного +200'), target: 'active', minConst: 6,
      value: (c) => (c.cond('c6Burst') && radianceScOn(c) ? { eleMas: scalar(sp, 'constellation6', 2) } : {}) },
  ],
})
