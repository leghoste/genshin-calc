// Moonsign: Ascendant Gleam (two or more Moonsign characters in the party). Game text of the Moonsign Benediction
// passives; gcsim pkg/simulation/setup.go setupAscendantGleam: for 20s after a character who is not a Moonsign one uses
// the Skill or the Burst, every party member's Lunar Reaction DMG rises by that character's own stats (bonuses from
// other effects left out), 36% at most.
import { finalize, memberBase } from './aggregate'
import { getCharacter, getKit } from './registry'
import type { Buff, MemberInput, Tally } from './types'

const t = (en: string, ru: string) => ({ en, ru })
const LUNARS = ['lunarcharged', 'lunarbloom', 'lunarcrystallize']

/** what one character's Skill or Burst gives the party under Ascendant Gleam */
export function gleamOf(m: MemberInput): number {
  if (getKit(m.key)?.isMoonsign) return 0
  const b = memberBase(m)
  const s = finalize(b.base, b.flat)
  const el = getCharacter(m.key).element
  const v = el === 'pyro' || el === 'electro' || el === 'cryo' ? (s.atk ?? 0) * 0.009 / 100
    : el === 'hydro' ? (s.hp ?? 0) * 0.006 / 1000
      : el === 'dendro' || el === 'anemo' ? (s.eleMas ?? 0) * 0.0225 / 100
        : el === 'geo' ? (s.def ?? 0) * 0.01 / 100 : 0
  return Math.min(0.36, v)
}

export function moonsignBuffs(tally: Tally): Buff[] {
  const members = Object.values(tally.element).reduce((a, b) => a + b, 0)
  if (tally.moonsign < 2 || members <= tally.moonsign) return []
  return [{
    id: 'ascendantGleam',
    label: t('Ascendant Gleam: Lunar Reaction DMG from a non-Moonsign character\'s stats', 'Высшее сияние: урон лунных реакций от характеристик персонажа не из знамения'),
    target: 'team',
    cond: { id: 'team.gleam', label: t('A non-Moonsign character used the Skill or Burst (20s)', 'Персонаж не из знамения применил навык или взрыв (20 с)'), kind: 'toggle', default: true },
    value: (c) => {
      // (a rotation run by gcsim gives the amount it had: the character who used the Skill or Burst last decides)
      const amt = c.cond('team.gleamAmount')
      const v = typeof amt === 'number' ? amt : Math.max(0, ...c.team.members.map(gleamOf))
      return v > 0 ? Object.fromEntries(LUNARS.map((l) => [`${l}_dmg_`, v])) : {}
    },
  }]
}
