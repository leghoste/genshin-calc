// Port of GO libs/gi/sheets/src/Characters/Lyney/index.tsx.
import data from '../../data/characters/Lyney.json'
import type { BuffCtx, HitDef, Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { at, extendGeneric, hitTalentLevel, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const A = sp.auto
const S = sp.skill
const B = sp.burst
const boosts = { c3: 'auto', c5: 'burst' } as const
// GO dm.charged: auto 9 fully-charged (level 1), 10 Prop Arrow, 14 Pyrotechnic Strike, 15 Spiritbreath Thorn;
// skill 0 DMG, 1 bonus per Prop Surplus stack (×ATK); burst 0 skill DMG, 1 Explosive Firework.
// passive1: Pyrotechnic Strike +80% ATK after Prop Arrow drains HP; passive2: DMG +60% vs Pyro-affected enemies, +20% per other
// Pyro member (max 2); C2 CRIT DMG +20% per stack (3); C4 Pyro RES −20%; C6 extra Pyrotechnic Strike at 80%
const props = (c: BuffCtx) => Math.min(5, Math.max(0, num(c.cond('propStacks'))))
const pyroHit = (id: string, en: string, ru: string, mv: number[], special?: (c: BuffCtx) => number, enabled?: HitDef['enabled']): HitDef => ({
  id, label: t(en, ru), talent: 'auto', element: 'pyro', move: 'charged', kind: { type: 'talent', scaling: { atk: mv } },
  special, enabled,
})
// A1's +80% ATK and the Prop Surplus bonus are extra ATK multipliers on the hit (gcsim adds them to the talent %),
// expressed as `special` so a hit's total multiplier matches gcsim's: same damage as a flat dmgInc of the same size
const drained = (c: BuffCtx) => ascensionFor(c.member(c.owner).level) >= 1 && !!num(c.cond('a1DrainHp'))
const hatSpecial = (c: BuffCtx) => (drained(c) ? 1 + scalar(sp, 'passive1', 1) / at(A[14], hitTalentLevel(c.member(c.owner), boosts, 'auto', c.total[c.owner])) : 1)

export const Lyney: Kit = extendGeneric(data, {
  drop: ['auto7', 'auto8', 'auto12', 'auto13'],
  dropTalents: ['skill', 'burst'],
  hits: [
    pyroHit('charge1', 'Aimed Shot Charge Level 1', 'Прицельный выстрел, 1 ур. заряда', A[9]),
    pyroHit('prop', 'Prop Arrow', 'Стрела реквизита', A[10]),
    pyroHit('pyrotechnic', 'Pyrotechnic Strike', 'Пиротехнический удар', A[14], hatSpecial),
    pyroHit('c6', 'C6: extra Pyrotechnic Strike (80%)', 'C6: доп. пиротехнический удар (80%)', A[14], (c) => scalar(sp, 'constellation6', 0) * hatSpecial(c),
      (c) => c.member(c.owner).constellation >= 6),
    pyroHit('thorn', 'Spiritbreath Thorn', 'Шип дыхания духа', A[15]),
    { id: 'skill', label: t('Skill DMG', 'Урон навыка'), talent: 'skill', element: 'pyro', move: 'skill', kind: { type: 'talent', scaling: { atk: S[0] } },
      special: (c) => { const lv = hitTalentLevel(c.member(c.owner), boosts, 'skill', c.total[c.owner]); return 1 + props(c) * at(S[1], lv) / at(S[0], lv) } },
    { id: 'burst', label: t('Burst: skill DMG', 'Взрыв: урон навыка'), talent: 'burst', element: 'pyro', move: 'burst', kind: { type: 'talent', scaling: { atk: B[0] } } },
    { id: 'firework', label: t('Burst: Explosive Firework', 'Взрыв: взрывной фейерверк'), talent: 'burst', element: 'pyro', move: 'burst', kind: { type: 'talent', scaling: { atk: B[1] } } },
  ],
  buffs: [
    { id: 'props', label: t('Prop Surplus stacks (Skill DMG)', 'Стаки избытка реквизита (урон навыка)'), target: 'self',
      cond: { id: 'propStacks', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 5, default: 5 }, value: () => ({}) },
    { id: 'a1', label: t('A1: Pyrotechnic Strike +80% ATK', 'A1: пиротехнический удар +80% атаки'), target: 'self',
      cond: { id: 'a1DrainHp', label: t('Prop Arrow drained HP', 'Стрела реквизита забрала HP'), kind: 'toggle', default: true }, value: () => ({}) },
    { id: 'a4', label: t('A4: DMG vs Pyro-affected enemies', 'A4: урон по врагам под пиро'), target: 'self', minAsc: 4,
      cond: { id: 'a4AffectedByPyro', label: t('Enemy affected by Pyro', 'Враг под пиро'), kind: 'toggle', default: true },
      value: (c) => ({ dmg_: scalar(sp, 'passive2', 0) + scalar(sp, 'passive2', 1) * Math.max(0, Math.min(2, (c.tally.element.pyro ?? 0) - 1)) }) },
    { id: 'c2', label: t('C2: CRIT DMG +20% per stack', 'C2: крит. урон +20% за стак'), target: 'self', minConst: 2,
      cond: { id: 'c2Stacks', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 3, default: 3 },
      value: (c) => ({ critDMG_: Math.min(3, num(c.cond('c2Stacks'))) * scalar(sp, 'constellation2', 0) }) },
    { id: 'c4', label: t('C4: Pyro RES −20%', 'C4: пиро сопротивление −20%'), target: 'team', minConst: 4,
      cond: { id: 'c4Hit', label: t('Enemy hit by a Charged Attack', 'Враг поражён заряженной атакой'), kind: 'toggle', default: true },
      value: () => ({ pyro_enemyRes_: -scalar(sp, 'constellation4', 0) }) },
  ],
})
