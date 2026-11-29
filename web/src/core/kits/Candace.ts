// Port of GO libs/gi/sheets/src/Characters/Candace/index.tsx.
import data from '../../data/characters/Candace.json'
import type { Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { extendGeneric, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO dm.burst[2]: party elemental Normal Attack DMG +20% (Prayer of the Crimson Crown; GO key normalEle_dmg_);
// passive2: +0.5% per 1000 of Candace's Max HP; C2 Max HP +20%; C6 extra wave 15% Max HP.
// The Hydro infusion for sword/claymore/polearm users is not modelled.
export const Candace: Kit = extendGeneric(data, {
  hits: [
    { id: 'c6', label: t('C6: extra wave (15% Max HP)', 'C6: доп. волна (15% макс. HP)'), talent: 'burst', element: 'hydro', move: 'burst',
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'constellation6', 0) * (stats.hp ?? 0) }, enabled: (c) => c.member(c.owner).constellation >= 6 },
  ],
  buffs: [
    { id: 'burst', label: t('Prayer of the Crimson Crown: elemental Normal Attack DMG', 'Молитва алого венца: урон стихийных обычных'), target: 'team',
      cond: { id: 'afterBurst', label: t('During the Burst', 'Во время взрыва'), kind: 'toggle', default: true },
      value: (c) => {
        if (!num(c.cond('afterBurst'))) return {}
        const a4 = ascensionFor(c.member(c.owner).level) >= 4 ? scalar(sp, 'passive2', 0) * ownerTotal(c, 'hp') / 1000 : 0
        return { normalEle_dmg_: scalar(sp, 'burst', 2) + a4 }
      } },
    { id: 'c2', label: t('C2: Max HP +20%', 'C2: макс. HP +20%'), target: 'self', minConst: 2,
      cond: { id: 'c2AfterSkillHit', label: t('After the Skill hits (15s)', 'После попадания навыка (15 с)'), kind: 'toggle', default: true },
      value: () => ({ hp_: scalar(sp, 'constellation2', 0) }) },
  ],
})
