// Port of GO libs/gi/sheets/src/Characters/Charlotte/index.tsx (talent hits from the generic table).
import data from '../../data/characters/Charlotte.json'
import type { Kit } from '../engine/types'
import { getCharacter } from '../engine/registry'
import { ascOf } from '../stats'
import { extendGeneric, num, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO passive2 (A4): Cryo DMG +5% per non-Fontainian party member (region from the game data; GO counts the party's region
// tally outside Fontaine); C2 ATK +10/20/30% for 1/2/3+ enemies hit by the Hold Skill; C4 Burst DMG +10% vs marked enemies
export const Charlotte: Kit = extendGeneric(data, {
  hits: [
    // C6: Monsieur Verite's coordinated attack on the active character's Normal/Charged hits at an enemy with Focused
    // Impression, once per 6s (Burst DMG)
    { id: 'c6', label: t('C6: A Summation of Interest', 'C6: сумма интересов'), talent: 'burst', element: 'cryo', move: 'burst',
      kind: { type: 'talent', scaling: { atk: Array(15).fill(scalar(sp, 'constellation6', 0)) } }, enabled: (c) => c.member(c.owner).constellation >= 6 },
  ],
  buffs: [
    { id: 'a4', label: t('A4: Cryo DMG +5% per non-Fontainian party member', 'A4: крио урон +5% за члена отряда не из Фонтейна'), target: 'self', minAsc: 4,
      value: (c) => {
        if (ascOf(c.member(c.owner)) < 4) return {}
        const n = c.team.members.filter((m) => { const r = getCharacter(m.key).region; return r && r !== 'fontaine' }).length
        return { cryo_dmg_: n * scalar(sp, 'passive2', 1) }
      } },
    { id: 'c2', label: t('C2: ATK +10/20/30% by enemies hit by the Hold Skill', 'C2: атака +10/20/30% по числу врагов, задетых удержанием'), target: 'self', minConst: 2,
      cond: { id: 'c2Hit', label: t('Enemies hit (3 = 3+)', 'Задето врагов (3 — три и больше)'), kind: 'stacks', max: 3, default: 1 },
      value: (c) => { const n = Math.min(3, num(c.cond('c2Hit'))); return n ? { atk_: scalar(sp, 'constellation2', n - 1) } : {} } },
    { id: 'c4', label: t('C4: Burst DMG +10% vs marked enemies', 'C4: урон взрыва +10% по отмеченным'), target: 'self', minConst: 4,
      cond: { id: 'c4Marked', label: t('Enemy marked', 'Враг отмечен'), kind: 'toggle', default: true }, value: () => ({ burst_dmg_: scalar(sp, 'constellation4', 0) }) },
  ],
})
