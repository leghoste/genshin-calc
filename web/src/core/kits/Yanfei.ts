// Port of GO libs/gi/sheets/src/Characters/Yanfei/index.tsx (talent hits from the generic table).
import data from '../../data/characters/Yanfei.json'
import type { BuffCtx, Kit } from '../engine/types'
import { ascOf } from '../stats'
import { at, extendGeneric, hitTalentLevel, ownerCap, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const B = sp.burst
const boosts = { c3: 'skill', c5: 'burst' } as const
// GO dm.burst[1]: Charged Attack DMG bonus during Done Deal; passive1: Pyro DMG +5% per Scarlet Seal consumed (3; C6: 4);
// passive2: Blazing Eye, an extra 80% ATK Pyro hit on Charged Attack crits (Charged Attack DMG; shown as one hit);
// C2: Charged Attack CRIT Rate +20% vs enemies below 50% HP
/** Scarlet Seals: 3, C6 raises them to 4 */
const sealCap = ownerCap((m) => (m.constellation >= 6 ? 4 : 3))
const seals = (c: BuffCtx) => sealCap.read(c, 'p1Seals')

export const Yanfei: Kit = extendGeneric(data, {
  hits: [
    { id: 'a4', label: t('A4: Blazing Eye (80% ATK, on Charged Attack CRIT)', 'A4: пылающее око (80% атаки, при крите заряженной)'), talent: 'auto', element: 'pyro', move: 'charged',
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'passive2', 0) * (stats.atk ?? 0) }, enabled: (c) => ascOf(c.member(c.owner)) >= 4 },
  ],
  buffs: [
    { id: 'burst', label: t('Done Deal: Charged Attack DMG bonus', 'Сделка заключена: бонус урона заряженных'), target: 'self',
      cond: { id: 'afterBurst', label: t('During Done Deal', 'Во время сделки'), kind: 'toggle', default: true },
      value: (c) => ({ charged_dmg_: at(B[1], hitTalentLevel(c.member(c.owner), boosts, 'burst', c.total[c.owner])) }) },
    { id: 'a1', label: t('A1: Pyro DMG +5% per Scarlet Seal consumed', 'A1: пиро урон +5% за поглощённую печать'), target: 'self', minAsc: 1,
      cond: { id: 'p1Seals', label: t('Scarlet Seals consumed', 'Поглощено печатей'), kind: 'stacks', max: 4, maxFor: sealCap.maxFor, defaultFor: sealCap.maxFor },
      value: (c) => ({ pyro_dmg_: seals(c) * scalar(sp, 'passive1', 0) }) },
    { id: 'c2', label: t('C2: Charged Attack CRIT Rate +20% vs enemies below 50% HP', 'C2: шанс крита заряженных +20% по врагам ниже 50% HP'), target: 'self', minConst: 2,
      cond: { id: 'c2EnemyHp', label: t('Enemy HP below 50%', 'HP врага ниже 50%'), kind: 'toggle', default: false }, value: () => ({ charged_critRate_: scalar(sp, 'constellation2', 1) }) },
  ],
})
