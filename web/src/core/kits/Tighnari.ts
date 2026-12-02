// Port of GO libs/gi/sheets/src/Characters/Tighnari/index.tsx.
import data from '../../data/characters/Tighnari.json'
import type { BuffCtx, HitDef, Kit } from '../engine/types'
import { extendGeneric, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const A = sp.auto
// GO dm.charged: auto 6 Wreath Arrow, 7 Clusterbloom Arrow (Dendro, Charged). passive1: EM +50 after a Wreath Arrow;
// passive2: Charged/Burst DMG +0.06% per EM, max 60%; C1 Charged CRIT Rate +15%; C2 Dendro DMG +20%; C4 party EM +60
// (+120 after a reaction); C6 extra Clusterbloom arrow 150% ATK
const arrow = (id: string, en: string, ru: string, i: number): HitDef => ({
  id, label: t(en, ru), talent: 'auto', element: 'dendro', move: 'charged', kind: { type: 'talent', scaling: { atk: A[i] } },
})
// (gcsim takes the EM as the hit lands, with the A1 the arrow itself set off: a rotation gives its amount as a4Amount)
const a4 = (c: BuffCtx) => { const amt = c.cond('a4Amount'); return typeof amt === 'number' ? amt : Math.min(scalar(sp, 'passive2', 1), scalar(sp, 'passive2', 0) * ownerTotal(c, 'eleMas')) }

export const Tighnari: Kit = extendGeneric(data, {
  drop: ['auto6', 'auto7'],
  hits: [
    arrow('wreath', 'Wreath Arrow', 'Стрела-венок', 6),
    arrow('cluster', 'Clusterbloom Arrow', 'Стрела-соцветие', 7),
    { id: 'c6', label: t('C6: extra Clusterbloom arrow (150% ATK)', 'C6: доп. стрела-соцветие (150% атаки)'), talent: 'auto', element: 'dendro', move: 'charged',
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'constellation6', 1) * (stats.atk ?? 0) }, enabled: (c) => c.member(c.owner).constellation >= 6 },
  ],
  buffs: [
    { id: 'a1', label: t('A1: EM +50 after a Wreath Arrow', 'A1: МС +50 после стрелы-венка'), target: 'self', minAsc: 1,
      cond: { id: 'p1AfterWreath', label: t('After a Wreath Arrow (4s)', 'После стрелы-венка (4 с)'), kind: 'toggle', default: true },
      value: () => ({ eleMas: scalar(sp, 'passive1', 0) }) },
    { id: 'a4', label: t('A4: Charged/Burst DMG +0.06% per EM', 'A4: урон заряженных/взрыва +0.06% за МС'), target: 'self', minAsc: 4,
      value: (c) => ({ charged_dmg_: a4(c), burst_dmg_: a4(c) }) },
    { id: 'c1', label: t('C1: Charged CRIT Rate +15%', 'C1: шанс крита заряженных +15%'), target: 'self', minConst: 1,
      value: () => ({ charged_critRate_: scalar(sp, 'constellation1', 0) }) },
    { id: 'c2', label: t('C2: Dendro DMG +20%', 'C2: дендро урон +20%'), target: 'self', minConst: 2,
      cond: { id: 'c2EnemyField', label: t('Enemy in the Skill field', 'Враг в поле навыка'), kind: 'toggle', default: true },
      value: () => ({ dendro_dmg_: scalar(sp, 'constellation2', 0) }) },
    { id: 'c4', label: t('C4: party EM +60 (+120 after a reaction)', 'C4: МС отряду +60 (+120 после реакции)'), target: 'team', minConst: 4,
      cond: { id: 'c4', label: t('After a reaction', 'После реакции'), kind: 'toggle', default: true },
      value: (c) => ({ eleMas: scalar(sp, 'constellation4', 0) * (num(c.cond('c4')) ? 2 : 1) }) },
  ],
})
