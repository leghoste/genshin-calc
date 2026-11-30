// Import of a player's own characters from a GOOD file (Genshin Open Object Description: the export format of Genshin
// Optimizer, Inventory Kamera, Irminsul and other scanners). Each character comes with its weapon and its equipped
// artifacts: their sets, and the sum of their real main and sub stats (in place of the KQMS standard).
import type { MemberInput } from '../core/engine/types'
import { ascensionFor } from '../core/stats'
import artifactStats from '../data/artifactStats.json'
import weaponsJson from '../data/weapons.json'
import setsJson from '../data/artifactSets.json'
import charIndex from '../data/characterIndex.json'
import { defaultMember } from './state'

const MAIN = (artifactStats as unknown as { main: Record<string, Record<string, number[]>> }).main
const WEAPONS = weaponsJson as unknown as Record<string, unknown>
const SETS = setsJson as unknown as Record<string, unknown>
const CHARS = new Set((charIndex as { key: string }[]).map((c) => c.key))
const ELE: Record<string, string> = { anemo: 'Anemo', geo: 'Geo', electro: 'Electro', dendro: 'Dendro', hydro: 'Hydro', pyro: 'Pyro', cryo: 'Cryo' }

interface GoodChar { key: string; level: number; constellation: number; ascension?: number; talent: { auto: number; skill: number; burst: number }; element?: string }
interface GoodWeapon { key: string; level: number; ascension?: number; refinement: number; location: string }
interface GoodArtifact { setKey: string; slotKey: string; level: number; rarity: number; mainStatKey: string; location: string; substats: { key: string; value: number }[] }
interface Good { format?: string; characters?: GoodChar[]; weapons?: GoodWeapon[]; artifacts?: GoodArtifact[] }

export interface ImportedChar { member: MemberInput; pieces: number; note?: string }

/** this site's character key for a GOOD one (GOOD has one "Traveler" whose element is a field) */
const charKey = (c: GoodChar) => (c.key === 'Traveler' ? `Traveler${ELE[(c.element ?? '').toLowerCase()] ?? 'Anemo'}` : c.key)

export function parseGood(text: string): { chars: ImportedChar[]; skipped: string[] } {
  const g = JSON.parse(text) as Good
  if (g.format && g.format !== 'GOOD') throw new Error(`not a GOOD file (format ${g.format})`)
  if (!Array.isArray(g.characters)) throw new Error('no characters in the file')
  const chars: ImportedChar[] = []
  const skipped: string[] = []
  for (const c of g.characters) {
    const key = charKey(c)
    if (!CHARS.has(key)) { skipped.push(c.key); continue }
    // GOOD locations are the character key (the Traveler: "Traveler")
    const loc = c.key
    const w = (g.weapons ?? []).find((x) => x.location === loc && WEAPONS[x.key])
    const arts = (g.artifacts ?? []).filter((a) => a.location === loc)
    const sets: Record<string, number> = {}
    const real: Record<string, number> = {}
    const mains: Record<string, string> = {}
    for (const a of arts) {
      if (SETS[a.setKey]) sets[a.setKey] = (sets[a.setKey] ?? 0) + 1
      const main = MAIN[String(a.rarity)]?.[a.mainStatKey]?.[a.level]
      if (main !== undefined) real[a.mainStatKey] = (real[a.mainStatKey] ?? 0) + main
      if (a.slotKey === 'sands' || a.slotKey === 'goblet' || a.slotKey === 'circlet') mains[a.slotKey] = a.mainStatKey
      // GOOD gives percentage substats in percent (CRIT Rate 3.9), this site in fractions
      for (const s of a.substats ?? []) if (s.key) real[s.key] = (real[s.key] ?? 0) + (s.key.endsWith('_') ? s.value / 100 : s.value)
    }
    const setBonus: Record<string, number> = {}
    for (const [k, n] of Object.entries(sets)) if (n >= 2) setBonus[k] = n >= 4 ? 4 : 2
    const member: MemberInput = {
      key,
      level: c.level,
      // at a cap level (80) GOOD's ascension tells 80/80 from 80/90
      ...(c.ascension !== undefined && c.ascension < ascensionFor(c.level) ? { ascended: false } : {}),
      constellation: c.constellation ?? 0,
      // GOOD talent levels are without the C3/C5 boosts, as this site's are
      talents: { auto: c.talent?.auto ?? 1, skill: c.talent?.skill ?? 1, burst: c.talent?.burst ?? 1 },
      weapon: w ? { key: w.key, level: w.level, refinement: w.refinement, ...(w.ascension !== undefined && w.ascension < ascensionFor(w.level) ? { ascended: false } : {}) } : defaultMember(key).weapon,
      // (no artifacts in the file: the KQMS standard with the guide's build, as for a new character)
      artifacts: !arts.length ? defaultMember(key).artifacts : {
        sets: setBonus,
        sands: mains.sands ?? 'atk_', goblet: mains.goblet ?? 'atk_', circlet: mains.circlet ?? 'critRate_',
        liquid: {},
        real,
      },
    }
    chars.push({ member, pieces: arts.length, note: w ? undefined : 'no weapon' })
  }
  return { chars, skipped }
}
