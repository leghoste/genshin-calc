// Port of GO libs/gi/sheets/src/Characters/Baizhu/index.tsx (talent hits from the generic table).
import data from '../../data/characters/Baizhu.json'
import type { BuffCtx, Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { extendGeneric, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO passive1 (A1): Dendro DMG +25% while his HP is above 50%; passive2 (A4): after his heal, party Burning/Bloom/
// Hyperbloom/Burgeon DMG +2%, Aggravate/Spread +0.8%, Lunar-Bloom +0.7% per 1000 of his Max HP (up to 50000);
// C2 extra 250% ATK Dendro Skill hit; C4 party EM +80 after the Burst; C6 Spiritvein DMG + 8% Max HP
const perK = (c: BuffCtx, i: number) => Math.min(scalar(sp, 'passive2', 3), ownerTotal(c, 'hp')) / 1000 * scalar(sp, 'passive2', i)

export const Baizhu: Kit = extendGeneric(data, {
  hits: [
    { id: 'c2', label: t('C2: Gossamer Sprite: Splice (250% ATK)', 'C2: призрачный дух: сплайс (250% атаки)'), talent: 'skill', element: 'dendro', move: 'skill',
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'constellation2', 1) * (stats.atk ?? 0) }, enabled: (c) => c.member(c.owner).constellation >= 2 },
  ],
  buffs: [
    { id: 'a1', label: t('A1: Dendro DMG +25% while HP is above 50%', 'A1: дендро урон +25% при HP выше 50%'), target: 'self', minAsc: 1,
      cond: { id: 'a1HpStatus', label: t('HP above 50%', 'HP выше 50%'), kind: 'toggle', default: true }, value: () => ({ dendro_dmg_: scalar(sp, 'passive1', 2) }) },
    { id: 'a4', label: t('A4: party reaction DMG from his Max HP after his heal', 'A4: урон реакций отряда от его макс. HP после лечения'), target: 'team', minAsc: 4,
      cond: { id: 'a4AfterHeal', label: t('Healed by Baizhu (6s)', 'Вылечен Бай Чжу (6 с)'), kind: 'toggle', default: true },
      value: (c) => {
        if (ascensionFor(c.member(c.owner).level) < 4 || !num(c.cond('a4AfterHeal'))) return {}
        const tf = perK(c, 1), cat = perK(c, 2)
        return { burning_dmg_: tf, bloom_dmg_: tf, hyperbloom_dmg_: tf, burgeon_dmg_: tf, aggravate_dmg_: cat, spread_dmg_: cat, lunarbloom_dmg_: perK(c, 4) }
      } },
    { id: 'c4', label: t('C4: party EM +80 after the Burst', 'C4: МС отряда +80 после взрыва'), target: 'team', minConst: 4,
      cond: { id: 'c4AfterBurst', label: t('After the Burst (15s)', 'После взрыва (15 с)'), kind: 'toggle', default: true }, value: () => ({ eleMas: scalar(sp, 'constellation4', 0) }) },
    { id: 'c6', label: t('C6: Spiritvein DMG + 8% Max HP', 'C6: урон жилы духа + 8% макс. HP'), target: 'self', minConst: 6,
      value: (c) => ({ burst_dmgInc: scalar(sp, 'constellation6', 1) * ownerTotal(c, 'hp') }) },
  ],
})
