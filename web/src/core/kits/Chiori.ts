// Port of GO libs/gi/sheets/src/Characters/Chiori/index.tsx.
import data from '../../data/characters/Chiori.json'
import type { HitDef, Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { extendGeneric, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const B = sp.burst
// GO dm.skill: 0/1 Tamoto DMG (ATK/DEF), 4/5 Upward Sweep (ATK/DEF); dm.burst: 0/1 (ATK/DEF).
// passive1: Tailoring doll = Upward Sweep ×100%; C2: Kinu doll = Tamoto ×170%; passive2: Geo DMG +20% after a Geo construct;
// C6: Normal Attack DMG +235% DEF
const split = (atk: number[], def: number[]) => ({ atk, def })
const skillHit = (id: string, en: string, ru: string, mv: { atk: number[]; def: number[] }, special?: number, enabled?: HitDef['enabled']): HitDef => ({
  id, label: t(en, ru), talent: 'skill', element: 'geo', move: 'skill', kind: { type: 'talent', scaling: mv },
  special: special === undefined ? undefined : () => special, enabled,
})

export const Chiori: Kit = extendGeneric(data, {
  dropTalents: ['skill', 'burst'],
  hits: [
    skillHit('turret', 'Skill: Tamoto', 'Навык: Тамото', split(S[0], S[1])),
    skillHit('sweep', 'Skill: Upward Sweep', 'Навык: восходящий взмах', split(S[4], S[5])),
    skillHit('doll', 'A1: Tailoring doll (Upward Sweep)', 'A1: кукла (восходящий взмах)', split(S[4], S[5]), scalar(sp, 'passive1', 0),
      (c) => ascensionFor(c.member(c.owner).level) >= 1),
    skillHit('c2doll', 'C2: Kinu (Tamoto ×170%)', 'C2: Кину (Тамото ×170%)', split(S[0], S[1]), scalar(sp, 'passive1', 0) * scalar(sp, 'constellation2', 2),
      (c) => c.member(c.owner).constellation >= 2),
    { id: 'burst', label: t('Burst DMG', 'Урон взрыва'), talent: 'burst', element: 'geo', move: 'burst', kind: { type: 'talent', scaling: split(B[0], B[1]) } },
  ],
  buffs: [
    { id: 'a4', label: t('A4: Geo DMG +20% after a Geo construct', 'A4: гео урон +20% после гео конструкта'), target: 'self', minAsc: 4,
      cond: { id: 'a4Construct', label: t('Geo construct created nearby', 'Создан гео конструкт'), kind: 'toggle', default: true },
      value: (c) => (num(c.cond('a4Construct')) ? { geo_dmg_: scalar(sp, 'passive2', 0) } : {}) },
    { id: 'c6', label: t('C6: Normal Attack DMG +235% DEF', 'C6: урон обычных атак +235% защиты'), target: 'self', minConst: 6,
      value: (c) => ({ normal_dmgInc: scalar(sp, 'constellation6', 1) * ownerTotal(c, 'def') }) },
  ],
})
