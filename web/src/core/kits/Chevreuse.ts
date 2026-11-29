// Port of GO libs/gi/sheets/src/Characters/Chevreuse/index.tsx.
import data from '../../data/characters/Chevreuse.json'
import type { BuffCtx, Kit } from '../engine/types'
import { getCharacter } from '../engine/registry'
import { ascensionFor } from '../stats'
import { extendGeneric, num, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO: Coordinated Tactics needs a party of only Pyro and Electro (at least one Electro). passive1: Pyro/Electro RES −40% after
// an Overloaded; passive2: Pyro/Electro members ATK +1% per 1000 of Chevreuse's Max HP (max 40%) after the Overcharged Ball;
// C2 extra 120% ATK Pyro hits; C6 Pyro/Electro DMG +20% per stack (3)
const onlyPyroElectro = (c: BuffCtx) => {
  const e = c.tally.element
  const total = Object.values(e).reduce((a, b) => a + b, 0)
  return (e.electro ?? 0) >= 1 && (e.electro ?? 0) + (e.pyro ?? 0) === total
}
const pyroElectro = (c: BuffCtx) => ['pyro', 'electro'].includes(getCharacter(c.team.members[c.target].key)?.element ?? '')

export const Chevreuse: Kit = extendGeneric(data, {
  hits: [
    { id: 'c2', label: t('C2: Sniper Induced Explosion (120% ATK, each)', 'C2: взрыв от снайпера (120% атаки, каждый)'), talent: 'skill', element: 'pyro', move: 'skill',
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'constellation2', 0) * (stats.atk ?? 0) }, enabled: (c) => c.member(c.owner).constellation >= 2 },
  ],
  buffs: [
    { id: 'a1', label: t('A1: Pyro/Electro RES −40% after Overloaded', 'A1: пиро/электро сопротивление −40% после перегрузки'), target: 'team', minAsc: 1,
      cond: { id: 'a1AfterOverload', label: t('After an Overloaded (6s)', 'После перегрузки (6 с)'), kind: 'toggle', default: true },
      value: (c) => (onlyPyroElectro(c) ? { pyro_enemyRes_: -scalar(sp, 'passive1', 0), electro_enemyRes_: -scalar(sp, 'passive1', 0) } : {}) },
    { id: 'a4', label: t('A4: Pyro/Electro ATK +1% per 1000 Max HP (max 40%)', 'A4: атака пиро/электро +1% за 1000 HP (макс. 40%)'), target: 'team', minAsc: 4,
      cond: { id: 'a4AfterBall', label: t('After the Overcharged Ball (30s)', 'После заряженного шара (30 с)'), kind: 'toggle', default: true },
      value: (c) => (pyroElectro(c) && ascensionFor(c.member(c.owner).level) >= 4
        ? { atk_: Math.min(scalar(sp, 'passive2', 2), scalar(sp, 'passive2', 0) * (c.premod[c.owner].hp ?? 0) / 1000) } : {}) },
    { id: 'c6', label: t('C6: Pyro/Electro DMG +20% per stack', 'C6: пиро/электро урон +20% за стак'), target: 'team', minConst: 6,
      cond: { id: 'c6AfterHealStacks', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 3, default: 3 },
      value: (c) => { const v = Math.min(3, num(c.cond('c6AfterHealStacks'))) * scalar(sp, 'constellation6', 2); return { pyro_dmg_: v, electro_dmg_: v } } },
  ],
})
