// Port of GO libs/gi/sheets/src/Characters/YumemizukiMizuki/index.tsx (incl. the Revelation continuous-attack bonus; Stellar Swirl upgrades not yet).
import data from '../../data/characters/YumemizukiMizuki.json'
import type { Kit } from '../engine/types'
import { at, extendGeneric, hitTalentLevel, num, ownerTotal, REVELATION_TOGGLE, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const boosts = { c3: 'skill', c5: 'burst' } as const
// GO dm.skill[1] / 100: Swirl DMG bonus per EM while Mizuki is in Dreamdrifter (her own Swirls); passive2: EM +100 after a
// Pyro/Hydro/Electro/Cryo hit on an enemy; C1 Swirl +1100% EM; C2 party P/H/E/C DMG +0.04% per EM in Dreamdrifter
export const YumemizukiMizuki: Kit = extendGeneric(data, {
  drop: ['skill1'],
  hits: [
    // Continuous Attack; Revelation adds 1000% EM to it (GO lockedPassive.skillContDmgInc; gcsim applies it: flat = 10 × EM)
    { id: 'continuous', label: t('Dreamdrifter Continuous Attack', 'Периодическая атака Странницы снов'), talent: 'skill', element: 'anemo', move: 'skill',
      kind: { type: 'talent', scaling: { atk: S[0] } },
      extra: (c) => (num(c.cond('lockRevelation')) ? { skill_dmgInc: scalar(sp, 'lockedPassive', 0) * ownerTotal(c, 'eleMas') } : {}) },
  ],
  buffs: [
    REVELATION_TOGGLE,
    { id: 'dream', label: t('Dreamdrifter: Swirl DMG bonus from EM', 'Странница снов: бонус рассеивания от МС'), target: 'self',
      cond: { id: 'skillDream', label: t('In Dreamdrifter', 'В Страннице снов'), kind: 'toggle', default: true },
      value: (c) => ({ swirl_dmg_: at(S[1], hitTalentLevel(c.member(c.owner), boosts, 'skill', c.total[c.owner])) / 100 * ownerTotal(c, 'eleMas') }) },
    { id: 'a4', label: t('A4: EM +100', 'A4: МС +100'), target: 'self', minAsc: 4,
      cond: { id: 'a4Phec', label: t('After a P/H/E/C hit (4s)', 'После пиро/гидро/электро/крио удара (4 с)'), kind: 'toggle', default: true },
      value: () => ({ eleMas: scalar(sp, 'passive2', 0) }) },
    { id: 'c1', label: t('C1: Swirl + 1100% EM', 'C1: рассеивание + 1100% МС'), target: 'self', minConst: 1,
      cond: { id: 'c1Awaiting', label: t('Twenty-Three Nights Awaiting', 'Двадцать три ночи ожидания'), kind: 'toggle', default: true },
      value: (c) => ({ swirl_dmgInc: scalar(sp, 'constellation1', 0) * ownerTotal(c, 'eleMas') }) },
    { id: 'c2', label: t('C2: party Pyro/Hydro/Electro/Cryo DMG from EM', 'C2: пиро/гидро/электро/крио урон отряда от МС'), target: 'team', minConst: 2,
      value: (c) => { if (!num(c.cond('skillDream'))) return {}; const v = scalar(sp, 'constellation2', 0) * ownerTotal(c, 'eleMas'); return { pyro_dmg_: v, hydro_dmg_: v, electro_dmg_: v, cryo_dmg_: v } } },
  ],
})
