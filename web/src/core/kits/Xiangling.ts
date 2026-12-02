// Port of GO libs/gi/sheets/src/Characters/Xiangling/index.tsx.
import data from '../../data/characters/Xiangling.json'
import type { Kit } from '../engine/types'
import { extendGeneric, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam

export const Xiangling: Kit = extendGeneric(data, {
  hits: [
    // C2: the last Normal Attack hit leaves an Implode that deals 75% ATK as Pyro 2s later (gcsim xiangling/cons.go:
    // no attack tag, so no talent bonus)
    { id: 'c2', label: t('C2: Oil Meets Fire (75% ATK)', 'C2: взрыв масла (75% атаки)'), talent: 'auto', element: 'pyro', move: 'other',
      kind: { type: 'talent', scaling: { atk: [0.75] } }, enabled: (c) => c.member(c.owner).constellation >= 2 },
  ],
  buffs: [
    { id: 'a4', label: t('A4: Chili Pepper ATK +10%', 'A4: перчик чили, атака +10%'), target: 'active', minAsc: 4,
      cond: { id: 'a4', label: t('Picked up the pepper', 'Подобран перчик'), kind: 'toggle', default: false },
      value: () => ({ atk_: scalar(sp, 'passive2', 0) }) },
    { id: 'c1', label: t('C1: Pyro RES −15%', 'C1: пиро-сопротивление −15%'), target: 'team', minConst: 1,
      cond: { id: 'c1', label: t('Hit by Guoba', 'Под ударами Губы'), kind: 'toggle', default: true },
      value: () => ({ pyro_enemyRes_: -scalar(sp, 'constellation1', 0) }) },
    { id: 'c6', label: t('C6: party Pyro DMG +15% during Pyronado', 'C6: пиро урон отряда +15% во время Пиронадо'), target: 'team', minConst: 6,
      cond: { id: 'c6', label: t('Pyronado active', 'Пиронадо активно'), kind: 'toggle', default: true },
      value: () => ({ pyro_dmg_: scalar(sp, 'constellation6', 0) }) },
  ],
})
