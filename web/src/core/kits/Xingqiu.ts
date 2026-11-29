// Port of GO libs/gi/sheets/src/Characters/Xingqiu/index.tsx (constants hardcoded in GO's dm as well).
import data from '../../data/characters/Xingqiu.json'
import type { Kit } from '../engine/types'
import { extendGeneric, num, t } from './util'

export const Xingqiu: Kit = extendGeneric(data, {
  buffs: [
    { id: 'a4', label: t('A4: Hydro DMG +20%', 'A4: гидро урон +20%'), target: 'self', minAsc: 4, value: () => ({ hydro_dmg_: 0.2 }) },
    { id: 'c2', label: t('C2: Hydro RES −15%', 'C2: гидро-сопротивление −15%'), target: 'team', minConst: 2,
      cond: { id: 'c2', label: t('Hit by Rain Swords', 'Под дождевыми мечами'), kind: 'toggle', default: true }, value: () => ({ hydro_enemyRes_: -0.15 }) },
    {
      // C4: Skill DMG ×1.5 during the Burst (GO: special multiplier on Skill hits)
      id: 'c4', label: t('C4: Skill DMG ×1.5 during Burst', 'C4: урон навыка ×1,5 во время взрыва'), target: 'self', minConst: 4,
      cond: { id: 'skill', label: t('Burst active', 'Взрыв активен'), kind: 'toggle', default: true },
      value: (c) => (num(c.cond('skill')) ? { skill_dmg_mult: 0.5 } : {}),
    },
  ],
})
