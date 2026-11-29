// Port of GO libs/gi/sheets/src/Characters/Sigewinne/index.tsx (talent hits from the generic table).
import data from '../../data/characters/Sigewinne.json'
import type { Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { extendGeneric, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO passive1 (A1): her Hydro DMG +8% (Bedrest); Convalescence: other members' Skill DMG + 80 per 1000 of her Max HP above
// 30000 (max 2800; C1: 100 / 3500); C2 enemy Hydro RES −35% after a hit; C6 Burst CRIT Rate +0.4% / CRIT DMG +2.2% per
// 1000 Max HP (max 20% / 110%)
export const Sigewinne: Kit = extendGeneric(data, {
  buffs: [
    { id: 'a1self', label: t('A1: Hydro DMG +8%', 'A1: гидро урон +8%'), target: 'self', minAsc: 1,
      cond: { id: 'a1Bedrest', label: t('Bedrest', 'Постельный режим'), kind: 'toggle', default: true }, value: () => ({ hydro_dmg_: scalar(sp, 'passive1', 3) }) },
    { id: 'a1team', label: t('A1: teammates Skill DMG from her Max HP above 30000', 'A1: урон навыка союзников от её макс. HP сверх 30000'), target: 'others', minAsc: 1,
      cond: { id: 'a1Conva', label: t('Convalescence', 'Выздоровление'), kind: 'toggle', default: true },
      value: (c) => {
        if (ascensionFor(c.member(c.owner).level) < 1) return {}
        const c1 = c.member(c.owner).constellation >= 1
        const over = Math.max(0, ownerTotal(c, 'hp') - scalar(sp, 'passive1', 5)) / 1000
        return { skill_dmgInc: Math.min(c1 ? 3500 : scalar(sp, 'passive1', 1), over * (c1 ? 100 : scalar(sp, 'passive1', 0))) }
      } },
    { id: 'c2', label: t('C2: enemy Hydro RES −35% after a hit', 'C2: гидро сопр. врага −35% после попадания'), target: 'team', minConst: 2,
      cond: { id: 'c2AfterHit', label: t('After a hit (8s)', 'После попадания (8 с)'), kind: 'toggle', default: true },
      value: (c) => (num(c.cond('c2AfterHit')) ? { hydro_enemyRes_: -scalar(sp, 'constellation2', 1) } : {}) },
    { id: 'c6', label: t('C6: Burst CRIT from Max HP', 'C6: крит взрыва от макс. HP'), target: 'self', minConst: 6,
      value: (c) => {
        const k = ownerTotal(c, 'hp') / 1000
        return { burst_critRate_: Math.min(scalar(sp, 'constellation6', 3), k * scalar(sp, 'constellation6', 0)), burst_critDMG_: Math.min(scalar(sp, 'constellation6', 4), k * scalar(sp, 'constellation6', 1)) }
      } },
  ],
})
