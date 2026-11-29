// Port of GO libs/gi/sheets/src/Characters/KamisatoAyaka/index.tsx.
import data from '../../data/characters/KamisatoAyaka.json'
import type { Kit } from '../engine/types'
import { extendGeneric, num, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const B = sp.burst
// GO dm.burst: 0 Cutting, 1 Bloom; passive1: Normal/Charged DMG +30% after the Skill; passive2: Cryo DMG +18% after the
// sprint hits; C2: two extra snowflakes at 20% of Cutting/Bloom; C4 DEF −30%; C6 Charged DMG +298%
const c2 = (c: Parameters<NonNullable<Kit['hits'][number]['enabled']>>[0]) => c.member(c.owner).constellation >= 2

export const KamisatoAyaka: Kit = extendGeneric(data, {
  infusion: { element: 'cryo', when: (c) => !!num(c.cond('afterSprint')) },
  hits: [
    { id: 'c2cut', label: t('C2: small snowflake Cutting (20%)', 'C2: малая снежинка, рез (20%)'), talent: 'burst', element: 'cryo', move: 'burst',
      kind: { type: 'talent', scaling: { atk: B[0] } }, special: () => scalar(sp, 'constellation2', 0), enabled: c2 },
    { id: 'c2bloom', label: t('C2: small snowflake Bloom (20%)', 'C2: малая снежинка, цветение (20%)'), talent: 'burst', element: 'cryo', move: 'burst',
      kind: { type: 'talent', scaling: { atk: B[1] } }, special: () => scalar(sp, 'constellation2', 0), enabled: c2 },
  ],
  buffs: [
    { id: 'sprint', label: t('Alternate sprint: Cryo infusion', 'Альтернативный спринт: крио наделение'), target: 'self',
      cond: { id: 'afterSprint', label: t('After the sprint', 'После спринта'), kind: 'toggle', default: true }, value: () => ({}) },
    { id: 'a1', label: t('A1: Normal/Charged DMG +30% after the Skill', 'A1: урон обычных/заряженных +30% после навыка'), target: 'self', minAsc: 1,
      cond: { id: 'afterSkillA1', label: t('After the Skill (6s)', 'После навыка (6 с)'), kind: 'toggle', default: true },
      value: () => ({ normal_dmg_: scalar(sp, 'passive1', 0), charged_dmg_: scalar(sp, 'passive1', 0) }) },
    { id: 'a4', label: t('A4: Cryo DMG +18% after the sprint hits', 'A4: крио урон +18% после попадания спринтом'), target: 'self', minAsc: 4,
      cond: { id: 'afterApplySprint', label: t('Sprint hit an enemy (10s)', 'Спринт попал во врага (10 с)'), kind: 'toggle', default: true },
      value: () => ({ cryo_dmg_: scalar(sp, 'passive2', 1) }) },
    { id: 'c4', label: t('C4: enemy DEF −30% after the Burst', 'C4: защита врага −30% после взрыва'), target: 'team', minConst: 4,
      cond: { id: 'afterBurst', label: t('Hit by the Burst (6s)', 'Поражён взрывом (6 с)'), kind: 'toggle', default: true },
      value: () => ({ enemyDefRed_: scalar(sp, 'constellation4', 0) }) },
    { id: 'c6', label: t('C6: Charged DMG +298%', 'C6: урон заряженной +298%'), target: 'self', minConst: 6,
      cond: { id: 'C6', label: t('Usurahi Butou ready', 'Усурахи Буто готов'), kind: 'toggle', default: true },
      value: () => ({ charged_dmg_: scalar(sp, 'constellation6', 1) }) },
  ],
})
