// What a transfer to another device carries (core/library/transfer.ts moves it): the whole library with its ids,
// the calculator's saved teams, the tags, Alchemy's saved characters, the library's settings and the Traveler's
// look. Received, it either joins what this device has ("Merge", through the usual import wizard, so the player sees
// what comes in) or takes its place ("Replace": this device becomes a copy of the other).
import { loadMeta, saveMeta, type Meta } from '../core/library/store'
import { dropGone, toGood, type Good } from '../core/library/good'
import { TransferError, type Sent } from '../core/library/transfer'
import type { ArtTag, Library } from '../core/library/types'
import { allTeams, replaceTeams, type SavedTeam } from './savedTeams'
import { allChars, mergeChars, replaceChars, type SavedChar } from './savedChars'
import { replaceTags, tagsForFile } from './artTags'
import { setTravelerLook, travelerLook, type TravelerLook } from './icons'

export interface TransferPayload {
  format: 'nukvah-transfer'
  version: 1
  /** when it was sent (ms) */
  at: number
  library: Library
  teams: SavedTeam[]
  artTags: ArtTag[]
  alchemyChars: SavedChar[]
  settings: Meta['settings']
  traveler?: TravelerLook
}

export async function makePayload(lib: Library, now = Date.now()): Promise<TransferPayload> {
  const [teams, artTags, alchemyChars, meta] = await Promise.all([allTeams(), tagsForFile(), allChars(), loadMeta().catch(() => null)])
  return {
    format: 'nukvah-transfer', version: 1, at: now, library: lib, teams, artTags, alchemyChars, settings: meta?.settings ?? {},
    ...(typeof localStorage !== 'undefined' && localStorage.getItem('traveler') ? { traveler: travelerLook() } : {}),
  }
}

const items = (x: unknown): { id: string }[] => {
  if (!Array.isArray(x) || !x.every((y) => !!y && typeof y === 'object' && typeof (y as { id?: unknown }).id === 'string')) throw new TransferError('format')
  return x as { id: string }[]
}
const list = (x: unknown) => (Array.isArray(x) ? x : [])

/** what came out of the box, checked to be a transfer this site can take (the library's lists are written to the
 * database as they are in a replace, so every item there must have its id) */
export function readPayload(x: unknown): TransferPayload {
  const p = x as Partial<TransferPayload> | null
  if (!p || p.format !== 'nukvah-transfer' || !p.library) throw new TransferError('format')
  if (p.version !== 1) throw new TransferError('version')
  const l = p.library
  const library = { chars: items(l.chars), weapons: items(l.weapons), arts: items(l.arts), builds: items(l.builds) } as unknown as Library
  return {
    format: 'nukvah-transfer', version: 1, at: Number(p.at) || 0, library,
    teams: list(p.teams) as SavedTeam[], artTags: list(p.artTags) as ArtTag[], alchemyChars: list(p.alchemyChars) as SavedChar[],
    settings: p.settings && typeof p.settings === 'object' ? p.settings : {},
    ...(p.traveler === 'F' || p.traveler === 'M' ? { traveler: p.traveler } : {}),
  }
}

export interface Counts { chars: number; weapons: number; arts: number; builds: number; teams: number; tags: number; alchemy: number }

/** how much there is: the library's items still in it (not those hidden as "not in the last import"), named builds */
export function countsOf(lib: Library, teams: number, tags: number, alchemy: number): Counts {
  const live = (xs: { gone?: number }[]) => xs.filter((x) => !x.gone).length
  return { chars: live(lib.chars), weapons: live(lib.weapons), arts: live(lib.arts), builds: lib.builds.filter((b) => !b.ingame).length, teams, tags, alchemy }
}
export const payloadCounts = (p: TransferPayload) => countsOf(p.library, p.teams.length, p.artTags.length, p.alchemyChars.length)

/** "Merge": the other device's library as a GOOD file for the import wizard (what is hidden there stays behind), and
 * its teams without their links to builds (the builds get new ids here) */
export function mergeFile(p: TransferPayload): { good: Good; teams: unknown[]; tags: ArtTag[] } {
  return {
    good: toGood(dropGone(p.library), [], p.artTags),
    teams: p.teams.map((x) => ({ ...x, team: { ...x.team, members: x.team.members.map(({ buildId: _b, buildRev: _r, ...m }) => m) } })),
    tags: p.artTags,
  }
}

/** after a merge's import: Alchemy's characters join by name, settings this device has not made yet are taken, and
 * the Traveler's look too when this device never chose one */
export async function mergeRest(p: TransferPayload): Promise<void> {
  await mergeChars(p.alchemyChars)
  const m = await loadMeta().catch(() => null)
  if (m) {
    const s = { ...m.settings }
    for (const [k, v] of Object.entries(p.settings) as [keyof Meta['settings'], never][]) if (s[k] === undefined && v !== undefined) s[k] = v
    await saveMeta({ settings: s })
  }
  if (p.traveler && typeof localStorage !== 'undefined' && !localStorage.getItem('traveler')) setTravelerLook(p.traveler)
}

/** "Replace": this device becomes the other: the library as it is there (same ids, so teams keep their builds), its
 * teams, tags, Alchemy's characters, settings and Traveler. `save` is the library hook's (useLibrary.ts): it writes the
 * difference and tells the other tabs. */
export async function replaceAll(p: TransferPayload, save: (l: Library) => Promise<void>): Promise<void> {
  await save(p.library)
  await replaceTags(p.artTags)
  await replaceTeams(p.teams)
  await replaceChars(p.alchemyChars)
  await saveMeta({ settings: { ...p.settings }, lastImport: Date.now() })
  if (p.traveler) setTravelerLook(p.traveler)
}

// ---- the transfer in progress, kept while the page is open: closing the window (a click outside) loses nothing ----

export interface TransferState {
  /** this device's box waiting for the other device */
  sent?: Sent & { counts: Counts }
  /** what came from the other device, not applied yet */
  got?: TransferPayload
}
let state: TransferState = {}
const listeners = new Set<() => void>()
export const transferState = () => state
export function setTransferState(patch: Partial<TransferState>) {
  state = { ...state, ...patch }
  listeners.forEach((f) => f())
}
export function onTransferState(f: () => void) {
  listeners.add(f)
  return () => { listeners.delete(f) }
}
