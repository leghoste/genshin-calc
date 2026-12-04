// The build optimizer's side of the page: what the calculator's team becomes as an optimizer job (the scenario frozen as
// the calculator simulates it, the pool from the library with the player's filters), and what a found build means
// against the member's current one.
import type { Lang, MemberInput, TeamCtx } from '../core/engine/types'
import type { Rotation } from '../core/engine/rotation'
import { isFlat, isReaction, isTrans, simulate } from '../core/engine/rotation'
import { memberBase } from '../core/engine/aggregate'
import { recFor } from '../core/recs'
import { SLOTS, type Build, type LibArt, type Library } from '../core/library/types'
import { artifactsOf } from '../core/library/build'
import { filterPool } from '../core/optimizer/pieces'
import type { Job } from '../core/optimizer/job'
import { rotationOf, toCtx } from './calc'
import type { TeamState } from './state'

export type Goal = 'team' | 'own'

export interface OptSettings {
  goal: Goal
  /** Energy Recharge the build must reach, %: 'auto' takes the KQM guide's, 'off' none */
  er: 'auto' | 'off' | number
  /** a 4-piece set the build must have ('' = any) */
  four: string
  /** sets whose pieces stay out */
  noSets: string[]
  mains: Partial<Record<'sands' | 'goblet' | 'circlet', string[]>>
  minLevel: number
  minRarity: 4 | 5
  tagsAny: string[]
  tagsNone: string[]
  lockedOnly: boolean
  /** only pieces no other character wears in the game */
  notInGame: boolean
  /** leave the pieces of the teammates' builds alone */
  keepTeam: boolean
  /** seconds before the search stops with what it has */
  budget: number
}

export const defaultSettings = (): OptSettings => ({
  goal: 'team', er: 'auto', four: '', noSets: [], mains: {}, minLevel: 0, minRarity: 5, tagsAny: [], tagsNone: [],
  lockedOnly: false, notInGame: false, keepTeam: true, budget: 30,
})

const KEY = 'optimizer.settings'
export function loadSettings(): OptSettings {
  try { return { ...defaultSettings(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch { return defaultSettings() }
}
export function saveSettings(s: OptSettings) { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* private mode */ } }

/** the rotation with only the member's own damage (hits, its reactions) */
export function ownOnly(rot: Rotation, i: number): Rotation {
  return { ...rot, events: rot.events.filter((e) => (isReaction(e) ? e.owner === i : isTrans(e) || isFlat(e) ? e.member === i : e.member === i)) }
}

/** the pieces each teammate's build uses (members in "Mine" mode that came from a library build) */
export function teammatePieces(members: MemberInput[], member: number, lib: Library): Map<string, number> {
  const out = new Map<string, number>()
  members.forEach((m, j) => {
    if (j === member || !m.buildId) return
    const b = lib.builds.find((x) => x.id === m.buildId)
    for (const s of SLOTS) if (b?.arts[s]) out.set(b.arts[s]!, j)
  })
  return out
}

/** pieces the game has on other characters ("as in the game" builds) */
function wornInGame(lib: Library, charKey: string): Set<string> {
  const out = new Set<string>()
  for (const b of lib.builds) if (b.ingame && b.charKey !== charKey) for (const s of SLOTS) if (b.arts[s]) out.add(b.arts[s]!)
  return out
}

export function poolOf(members: MemberInput[], member: number, lib: Library, s: OptSettings): LibArt[] {
  const exclude = new Set<string>()
  if (s.keepTeam) for (const id of teammatePieces(members, member, lib).keys()) exclude.add(id)
  if (s.notInGame) for (const id of wornInGame(lib, members[member].key)) exclude.add(id)
  return filterPool(lib.arts, { minLevel: s.minLevel, minRarity: s.minRarity, mains: s.mains, exclude, tagsAny: s.tagsAny, tagsNone: s.tagsNone, lockedOnly: s.lockedOnly })
    .filter((a) => !s.noSets.includes(a.setKey))
}

/** Energy Recharge outside the artifacts: character, weapon (the screen's, before set bonuses) */
export const erOutside = (m: MemberInput) => memberBase({ ...m, artifacts: { ...m.artifacts, real: {} } }).flat.enerRech_ ?? 1

export function erTarget(m: MemberInput, s: OptSettings): number | undefined {
  if (s.er === 'off') return undefined
  const pct = s.er === 'auto' ? recFor(m.key).er : s.er
  return pct ? pct / 100 : undefined
}

export interface Prepared {
  job: Job
  ctx: TeamCtx
  rotation: Rotation
  /** the member's damage now (the goal's), per the same rotation */
  current: number
  /** Energy Recharge the build must reach (fraction), and what the rest of the character gives */
  er?: number
  erBase: number
  pool: LibArt[]
}

export type PrepareError = 'noRotation' | 'noPieces'

/** a scenario the page already has (Alchemy's single hit) */
export interface Fixed { ctx: TeamCtx; rotation: Rotation }

export function prepareJob(t: TeamState | Fixed, member: number, lib: Library, s: OptSettings, lang: Lang): Prepared | PrepareError {
  let ctx: TeamCtx, base: Rotation, units: Job['units']
  if ('ctx' in t) { ctx = t.ctx; base = t.rotation }
  else {
    ctx = toCtx(t)
    const r = rotationOf(t, ctx, lang)
    if (!r) return 'noRotation'
    base = r.rotation; units = r.units
  }
  const rotation = s.goal === 'own' ? ownOnly(base, member) : base
  const pool = poolOf(ctx.members, member, lib, s)
  if (!SLOTS.every((slot) => pool.some((a) => a.slotKey === slot))) return 'noPieces'
  const m = ctx.members[member]
  const er = erTarget(m, s)
  const erBase = erOutside(m)
  const sim = simulate(ctx, rotation, lang)
  const job: Job = {
    team: ctx, rotation, member, units, arts: pool, top: 10, budgetMs: s.budget * 1000,
    minimums: er !== undefined ? { enerRech_: er - erBase } : undefined,
    sets4: s.four ? [s.four] : undefined, free: s.four ? false : undefined,
  }
  return { job, ctx, rotation, current: sim.total, er, erBase, pool }
}

/** the member wearing a found build (Mine mode, a draft: no library build behind it yet) */
export function memberWith(m: MemberInput, b: { ids: string[] }, lib: Library): MemberInput {
  const pieces = b.ids.map((id) => lib.arts.find((a) => a.id === id)).filter((a): a is LibArt => !!a)
  return { ...m, mode: 'mine', artifacts: artifactsOf(pieces), buildId: undefined, buildRev: undefined, screenLocked: undefined }
}

/** a library build of the found pieces: a new one, or the given one with its pieces replaced */
export function buildFrom(b: { ids: string[] }, m: MemberInput, lib: Library, name: string, replace?: Build): Build | null {
  const ch = lib.chars.find((c) => c.key === m.key || (m.key.startsWith('Traveler') && c.key === 'Traveler'))
  if (!ch && !replace) return null
  const arts: Build['arts'] = {}
  b.ids.forEach((id, i) => { if (id) arts[SLOTS[i]] = id })
  const weaponId = replace?.weaponId ?? lib.weapons.find((w) => w.key === m.weapon.key && w.refinement === m.weapon.refinement)?.id
  const now = Date.now()
  if (replace) return { ...replace, arts, rev: replace.rev + 1, updatedAt: now }
  return { id: globalThis.crypto?.randomUUID?.() ?? `${now.toString(36)}-${Math.random().toString(36).slice(2, 10)}`, name, charId: ch!.id, charKey: m.key, weaponId, arts, rev: 1, updatedAt: now }
}

/** the builds a piece is in (other than `but`) */
export function buildsWith(lib: Library, id: string, but?: string): Build[] {
  return lib.builds.filter((b) => b.id !== but && SLOTS.some((s) => b.arts[s] === id))
}
