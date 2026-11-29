// Port of GO libs/gi/sheets/src/Characters/ShikanoinHeizou/index.tsx (other talent hits from the generic table).
import data from '../../data/characters/ShikanoinHeizou.json'
import type { BuffCtx, HitDef, Kit } from '../engine/types'
import { at, extendGeneric, hitTalentLevel, num, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const B = sp.burst
const boosts = { c3: 'skill', c5: 'burst' } as const
const RU: Record<string, string> = { pyro: 'пиро', hydro: 'гидро', electro: 'электро', cryo: 'крио' }
// GO dmgFormulas.skill.dmg: (skill[0] + Declension stacks × skill[1] + Conviction (4 stacks) skill[2]) × ATK, Anemo;
// burst[1] Windmuster Iris in each absorbed element; passive2: teammates EM +80 after the Skill hits; C6 Skill CRIT Rate
// +4% per stack, CRIT DMG +32% at 4 stacks
const stacks = (c: BuffCtx) => Math.min(4, Math.max(0, num(c.cond('declensionStacks'))))
const skillLv = (c: BuffCtx) => hitTalentLevel(c.member(c.owner), boosts, 'skill', c.total[c.owner])
const iris = (e: 'pyro' | 'hydro' | 'electro' | 'cryo'): HitDef => ({
  id: `iris_${e}`, label: t(`Burst: Windmuster Iris (${e})`, `Взрыв: ирис ветров (${RU[e]})`), talent: 'burst', element: e, move: 'burst',
  kind: { type: 'talent', scaling: { atk: B[1] } },
  enabled: (c) => (c.tally.element[e] ?? 0) > 0,
})

export const ShikanoinHeizou: Kit = extendGeneric(data, {
  drop: ['skill0', 'burst1'],
  hits: [
    { id: 'skill', label: t('Heartstopper Strike (with Declension stacks)', 'Удар в сердце (со стаками склонения)'), talent: 'skill', element: 'anemo', move: 'skill',
      kind: { type: 'talent', scaling: { atk: S[0] } },
      special: (c) => { const lv = skillLv(c); const n = stacks(c); return (at(S[0], lv) + n * at(S[1], lv) + (n >= 4 ? at(S[2], lv) : 0)) / at(S[0], lv) },
      extra: (c) => (c.member(c.owner).constellation >= 6 ? { skill_critRate_: stacks(c) * scalar(sp, 'constellation6', 0), ...(stacks(c) >= 4 ? { skill_critDMG_: scalar(sp, 'constellation6', 1) } : {}) } : {}) },
    iris('pyro'), iris('hydro'), iris('electro'), iris('cryo'),
  ],
  buffs: [
    { id: 'stacks', label: t('Declension stacks (4 = Conviction)', 'Стаки склонения (4 = убеждённость)'), target: 'self',
      cond: { id: 'declensionStacks', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 4, default: 4 }, value: () => ({}) },
    { id: 'a4', label: t('A4: teammates EM +80 after the Skill hits', 'A4: МС союзников +80 после попадания навыка'), target: 'others', minAsc: 4,
      cond: { id: 'skillHit', label: t('After the Skill hits (10s)', 'После попадания навыка (10 с)'), kind: 'toggle', default: true },
      value: () => ({ eleMas: scalar(sp, 'passive2', 1) }) },
  ],
})
