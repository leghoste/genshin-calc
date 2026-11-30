// A Mine slot against its library build (spec §4.3): the library is the source of truth, the calculator a sandbox.
// What the slot changed (level, constellation, talents, weapon) can be saved into the build or as a new build; a
// build changed in the library since the slot took it can be pulled again.
import type { MemberInput } from '../engine/types'
import { ascensionFor } from '../stats'
import { buildToMember } from './build'
import { newId, type Build, type Library } from './types'

export type SlotChange = 'level' | 'constellation' | 'talents' | 'weapon'

/** what the slot changed relative to its build ([] when nothing, or the build is gone) */
export function slotChanges(m: MemberInput, b: Build, lib: Library): SlotChange[] {
  const s = buildToMember(b, lib, m.weapon)
  if (!s) return []
  const o = s.member
  const out: SlotChange[] = []
  if (o.level !== m.level || (o.ascended === false) !== (m.ascended === false)) out.push('level')
  if (o.constellation !== m.constellation) out.push('constellation')
  if (o.talents.auto !== m.talents.auto || o.talents.skill !== m.talents.skill || o.talents.burst !== m.talents.burst) out.push('talents')
  // (a build without a weapon stands in the slot's own: no change there)
  if (o.weapon.key !== m.weapon.key || o.weapon.refinement !== m.weapon.refinement || o.weapon.level !== m.weapon.level) out.push('weapon')
  return out
}

/** the slot's character and weapon written into the library: into its build, or as a new build (asNew). The
 * character is shared by its builds, so its level and talents change for all of them. A weapon the library lacks is
 * added (src manual). */
export function saveSlot(lib: Library, b: Build, m: MemberInput, asNew: { name: string } | null, now = Date.now()): { lib: Library; build: Build } {
  const next: Library = { ...lib, chars: [...lib.chars], weapons: [...lib.weapons], builds: [...lib.builds] }
  const ci = next.chars.findIndex((c) => c.id === b.charId)
  if (ci >= 0) {
    const c = next.chars[ci]
    next.chars[ci] = { ...c, level: m.level, ascension: m.ascended === false ? ascensionFor(m.level, false) : ascensionFor(m.level), constellation: m.constellation, talent: { ...m.talents }, updatedAt: now }
  }
  const asc = m.weapon.ascended === false ? ascensionFor(m.weapon.level, false) : ascensionFor(m.weapon.level)
  let w = next.weapons.find((x) => !x.gone && x.key === m.weapon.key && x.refinement === m.weapon.refinement && x.level === m.weapon.level)
  if (!w) {
    w = { id: newId(), key: m.weapon.key, level: m.weapon.level, ascension: asc, refinement: m.weapon.refinement, src: 'manual', updatedAt: now }
    next.weapons.push(w)
  }
  let build: Build
  if (asNew) {
    build = { id: newId(), name: asNew.name, charId: b.charId, charKey: b.charKey, weaponId: w.id, arts: { ...b.arts }, rev: 1, updatedAt: now }
    next.builds.push(build)
  } else {
    build = { ...b, weaponId: w.id, rev: b.rev + 1, updatedAt: now }
    next.builds[next.builds.findIndex((x) => x.id === b.id)] = build
  }
  return { lib: next, build }
}
