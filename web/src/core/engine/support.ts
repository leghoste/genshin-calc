// Shields and healing from a character's talent tables: the rows the game's talent screen lists ("Shield DMG
// Absorption", "Healing", "Regeneration"), for the Alchemy page. Only the talent tables: shield and healing bonuses from
// passives and constellations that the kits do not carry as stats are not here.
//
// Shield (gcsim pkg/core/player/shield/template.go ShieldStrength): its HP is Σ % × stat + flat; it absorbs
//   HP × (1 + Shield Strength) of damage of another element, × 2.5 of its own element (an elemental shield), and a Geo
//   shield × 1.5 of every element.
// Healing (gcsim internal/template/character/heal.go CalcHealAmount): (Σ % × stat + flat) × (1 + Healing Bonus of the
//   healer + Incoming Healing Bonus of the one healed).
// Crystallize shield (GO wr/reaction/multi.ts crystallizeHit, keymap crystallizeLevelMultipliers = the game's
//   PlayerShieldLevelCo, the same table as gcsim's): an elemental shield of the crystallized element whose EM bonus
//   40/9 · EM / (EM + 1400) adds to Shield Strength.
import type { Element, Stats, Talent, Text } from './types'
import type { CharacterData } from './registry'

export type SupportStat = 'atk' | 'def' | 'hp' | 'eleMas'
export interface SupportRow {
  /** "<talent><row index>" in the character's talent table (merged rows: the first one's) */
  id: string
  label: Text
  talent: Talent
  kind: 'shield' | 'heal'
  /** % parts: multiplier per talent level × a stat */
  terms: { stat: SupportStat; values: number[] }[]
  /** flat part per talent level */
  flat: number[] | null
  /** the shield's element (the character's) */
  element: Element
  /** a factor the game puts on this form of it (Diona's Held Skill: ×1.75) */
  mult?: number
}

interface Row { label: Text; encoding: string; parts: { index: number; format: string; values: number[] | null }[] }

const STAT_OF = (tail: string): SupportStat | null =>
  /DEF/.test(tail) ? 'def' : /HP/.test(tail) ? 'hp' : /Elemental Mastery/.test(tail) ? 'eleMas' : /ATK/.test(tail) ? 'atk' : null

/** the row's parts by placeholder order: a % part needs a stat word after it ("% Max HP"), anything else is flat. A row
 *  with a % part of no stat (Lyney's "%/Stack", Clorinde's Bond of Life) is not a shield or a heal of this kind: null */
function partsOf(r: Row): Pick<SupportRow, 'terms' | 'flat'> | null {
  const terms: SupportRow['terms'] = []
  let flat: number[] | null = null
  const re = /\{\{(\d+)[^}]*\}\}(%?)([^{]*)/g
  let k = 0
  for (let m = re.exec(r.encoding); m; m = re.exec(r.encoding)) {
    const p = r.parts[k++]
    if (!p?.values?.length) return null
    if (m[2] === '%') {
      const stat = STAT_OF(m[3])
      if (!stat || /Bond of Life|Stack/i.test(m[3])) return null
      terms.push({ stat, values: p.values })
    } else {
      if (flat) return null
      flat = p.values
    }
  }
  return terms.length || flat ? { terms, flat } : null
}

const SHIELD = /absorption/i
const HEAL = /heal|regeneration/i
const NOT = /bonus|duration|energy|interval|\bcd\b|cooldown|limit|threshold|trigger|bond of life/i

const cache = new Map<string, SupportRow[]>()

export function supportRows(c: CharacterData): SupportRow[] {
  const hit = cache.get(c.key)
  if (hit) return hit
  const out: SupportRow[] = []
  for (const talent of ['auto', 'skill', 'burst'] as Talent[]) {
    const rows = (c.talents[talent]?.rows ?? []) as Row[]
    rows.forEach((r, i) => {
      const en = r.label.en ?? ''
      const kind = SHIELD.test(en) ? 'shield' : HEAL.test(en) ? 'heal' : null
      if (!kind || NOT.test(en)) return
      const parts = partsOf(r)
      if (!parts) return
      // Zhongli's Jade Shield is two rows: "Shield Base Absorption" (flat) and "Additional Shield Absorption" (% Max HP)
      const prev = out[out.length - 1]
      if (prev && prev.talent === talent && /base absorption/i.test(prev.label.en) && /additional .*absorption/i.test(en) && !prev.terms.length) {
        prev.terms.push(...parts.terms)
        prev.label = { en: 'Shield DMG Absorption', ru: 'Поглощение урона щитом' }
        return
      }
      out.push({ id: `${talent}${i}`, label: { en, ru: r.label.ru || en }, talent, kind, ...parts, element: c.element as Element })
      // Diona's Held Skill (five paws) makes the shield 75% stronger (game text "Hold"; gcsim diona/skill.go bonus 1.75;
      // KQM TCL Shields)
      if (c.key === 'Diona' && kind === 'shield')
        out.push({ ...out[out.length - 1], id: `${talent}${i}hold`, label: { en: `${en} (Hold, ×1.75)`, ru: `${r.label.ru || en} (удержание, ×1,75)` }, mult: 1.75 })
    })
  }
  cache.set(c.key, out)
  return out
}

const at = (values: number[], lv: number) => values[Math.min(Math.max(lv, 1), values.length) - 1]

/** the row's amount at a talent level before any bonus: Σ % × stat + flat, and its terms for the formula */
export function supportBase(row: SupportRow, s: Stats, lv: number) {
  const terms = row.terms.map((t) => ({ stat: t.stat, mv: at(t.values, lv), value: s[t.stat] ?? 0 }))
  const flat = row.flat ? at(row.flat, lv) : 0
  return { terms, flat, mult: row.mult ?? 1, base: (terms.reduce((a, t) => a + t.mv * t.value, 0) + flat) * (row.mult ?? 1) }
}

/** absorption against damage of each kind: its own element ×2.5 (elemental shields), everything ×1.5 (Geo shields) */
export function shieldAbsorb(element: Element): { same: number; other: number } {
  return element === 'geo' ? { same: 1.5, other: 1.5 } : { same: 2.5, other: 1 }
}

export interface ShieldResult { base: number; strength: number; hp: number; same: number; other: number }
/** a shield's HP and how much damage it absorbs, with the character's Shield Strength (shield_) */
export function shieldOf(base: number, s: Stats, element: Element): ShieldResult {
  const strength = 1 + (s.shield_ ?? 0)
  const a = shieldAbsorb(element)
  return { base, strength, hp: base, same: base * strength * a.same, other: base * strength * a.other }
}

export interface HealResult { base: number; bonus: number; amount: number }
/** a heal's amount with the healer's Healing Bonus and the healed one's Incoming Healing Bonus (here the same character) */
export function healOf(base: number, s: Stats, incoming = s.incHeal_ ?? 0): HealResult {
  const bonus = 1 + (s.heal_ ?? 0) + incoming
  return { base, bonus, amount: base * bonus }
}

/** Crystallize shield level base (GO keymap StatConstants crystallizeLevelMultipliers, the game's PlayerShieldLevelCo;
 * index = character level, 1..100) */
const CRYSTALLIZE = [
  -1, 91.1791, 98.707664, 106.23622, 113.76477, 121.29332, 128.82188, 136.35042, 143.87898, 151.40752,
  158.93608, 169.99149, 181.07625, 192.19037, 204.0482, 215.939, 227.86275, 247.68594, 267.5421, 287.4312,
  303.82642, 320.22522, 336.62762, 352.31927, 368.01093, 383.70255, 394.43237, 405.18146, 415.94992, 426.73764,
  437.5447, 450.6, 463.7003, 476.84558, 491.1275, 502.55457, 514.0121, 531.4096, 549.9796, 568.5849,
  584.9965, 605.67035, 626.3862, 646.0523, 665.7556, 685.4961, 700.8394, 723.3331, 745.8653, 768.4357,
  786.79193, 809.5388, 832.32904, 855.16266, 878.0396, 899.4848, 919.362, 946.0396, 974.7642, 1003.5786,
  1030.077, 1056.635, 1085.2463, 1113.9244, 1149.2587, 1178.0648, 1200.2238, 1227.6603, 1257.243, 1284.9174,
  1314.7529, 1342.6652, 1372.7524, 1396.321, 1427.3124, 1458.3745, 1482.3358, 1511.9109, 1541.5493, 1569.1537,
  1596.8143, 1622.4197, 1648.074, 1666.3761, 1684.6782, 1702.9803, 1726.1047, 1754.6715, 1785.8666, 1817.1375,
  1851.0603, 1885.0671, 1921.7493, 1958.5233, 2006.1941, 2041.569, 2054.4722, 2065.975, 2174.7227, 2186.7683,
  2198.814,
]
export const crystallizeBase = (level: number) => CRYSTALLIZE[Math.min(Math.max(Math.round(level), 1), CRYSTALLIZE.length - 1)]
/** a Crystallize shard's shield: level base; it absorbs base × (1 + 40/9 · EM/(EM + 1400) + Shield Strength) of
 *  damage, × 2.5 of its own element (gcsim internal/template/crystallize/shield.go: the EM bonus joins the Shield Strength
 *  bonus when the shield absorbs; GO keeps only base × (1 + EM bonus)) */
export function crystallizeShield(s: Stats, level: number): ShieldResult & { emBonus: number } {
  const em = s.eleMas ?? 0
  const emBonus = (40 / 9) * em / (em + 1400)
  const base = crystallizeBase(level)
  const strength = 1 + emBonus + (s.shield_ ?? 0)
  return { base, emBonus, strength, hp: base, same: base * strength * 2.5, other: base * strength }
}
