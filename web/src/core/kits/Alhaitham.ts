// Port of GO libs/gi/sheets/src/Characters/Alhaitham/index.tsx.
import data from '../../data/characters/Alhaitham.json'
import type { BuffCtx, HitDef, Kit } from '../engine/types'
import { ascOf } from '../stats'
import { extendGeneric, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const B = sp.burst
// GO dm.skill: 0/1 Rush (ATK/EM), 3/4 Mirror Projection (ATK/EM, per projection); dm.burst: 0/1 single instance (ATK/EM).
// passive2: Projection and Burst DMG +0.1% per EM, max 100%; C2 EM +50 per stack (4); C4 others EM +30 per mirror
// consumed, own Dendro DMG +10% per mirror generated; C6 CRIT +10%/+70%
// (worked out as the hit lands, from the EM of that moment: a projection sent while Nahida's A1 was up gets less if the
// A1 has ended on the way. A rotation gives the amount gcsim took as Alhaitham.a4Amount.)
const a4 = (c: BuffCtx) => {
  if (ascOf(c.member(c.owner)) < 4) return 0
  const amt = c.cond('a4Amount')
  return typeof amt === 'number' ? amt : Math.min(scalar(sp, 'passive2', 1), scalar(sp, 'passive2', 0) * ownerTotal(c, 'eleMas'))
}
const hit = (id: string, en: string, ru: string, talent: 'skill' | 'burst', atk: number[], em: number[], key?: 'skill_dmg_' | 'burst_dmg_'): HitDef => ({
  id, label: t(en, ru), talent, element: 'dendro', move: talent, kind: { type: 'talent', scaling: { atk, eleMas: em } },
  extra: key ? (c) => ({ [key]: a4(c) }) : undefined,
})
const consumed = (c: BuffCtx) => Math.min(3, Math.max(0, num(c.cond('mirrorsConsumed'))))

export const Alhaitham: Kit = extendGeneric(data, {
  dropTalents: ['skill', 'burst'],
  infusion: { element: 'dendro', when: (c) => !!num(c.cond('withMirrors')) },
  hits: [
    hit('rush', 'Skill: Rush Attack', 'Навык: рывок', 'skill', S[0], S[1]),
    hit('projection', 'Mirror Projection (each)', 'Проекция зеркала (каждая)', 'skill', S[3], S[4], 'skill_dmg_'),
    hit('burst', 'Burst: single instance', 'Взрыв: один удар', 'burst', B[0], B[1], 'burst_dmg_'),
  ],
  buffs: [
    { id: 'mirrors', label: t('Chisel-Light Mirrors: Dendro infusion', 'Зеркала: дендро наделение'), target: 'self',
      cond: { id: 'withMirrors', label: t('With Chisel-Light Mirrors', 'С зеркалами'), kind: 'toggle', default: true }, value: () => ({}) },
    { id: 'c2', label: t('C2: EM +50 per stack', 'C2: МС +50 за стак'), target: 'self', minConst: 2,
      cond: { id: 'debateStacks', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 4, default: 4 },
      value: (c) => ({ eleMas: Math.min(4, num(c.cond('debateStacks'))) * scalar(sp, 'constellation2', 0) }) },
    { id: 'c4', label: t('C4: mirrors consumed (others EM) / generated (Dendro DMG)', 'C4: зеркала поглощены (МС союзникам) / созданы (дендро урон)'), target: 'self', minConst: 4,
      // (the two parts run on their own 15s timers: the EM from the Burst's cast, the Dendro DMG from the Mirrors that
      // come back 2s later, 3 of them at C6 whatever was consumed)
      cond: { id: 'mirrorsGenerated', label: t('Mirrors generated', 'Создано зеркал'), kind: 'stacks', max: 3, defaultFor: (team, owner) => (team.members[owner].constellation >= 6 ? 3 : 0) },
      conds: [{ id: 'mirrorsConsumed', label: t('Mirrors consumed', 'Поглощено зеркал'), kind: 'stacks', max: 3, default: 3 }],
      value: (c) => ({ dendro_dmg_: Math.min(3, Math.max(0, num(c.cond('mirrorsGenerated')))) * scalar(sp, 'constellation4', 2) }) },
    { id: 'c4team', label: t('C4: others EM +30 per mirror consumed', 'C4: МС союзникам +30 за зеркало'), target: 'others', minConst: 4,
      value: (c) => ({ eleMas: consumed(c) * scalar(sp, 'constellation4', 0) }) },
    { id: 'c6', label: t('C6: CRIT +10%/+70%', 'C6: крит +10%/+70%'), target: 'self', minConst: 6,
      cond: { id: 'excessMirror', label: t('Excess mirror generated', 'Создано лишнее зеркало'), kind: 'toggle', default: true },
      value: () => ({ critRate_: scalar(sp, 'constellation6', 0), critDMG_: scalar(sp, 'constellation6', 1) }) },
  ],
})
