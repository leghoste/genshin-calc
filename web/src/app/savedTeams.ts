// Teams the player saved in the calculator: kept on this device in the library's database (record "teams" of its
// meta store), shown in the team menu. Shared by every copy of the hook, like the library itself (useLibrary.ts).
import { useEffect, useState } from 'react'
import { loadRecord, saveMeta, saveRecord } from '../core/library/store'
import { newId } from '../core/library/types'
import { fixTeam, type TeamState } from './state'

export interface SavedTeam {
  id: string
  name: string
  team: TeamState
  updatedAt: number
}

const KEY = 'teams'
let current: SavedTeam[] = []
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((f) => f())

function load() {
  if (!loading) loading = loadRecord<SavedTeam[]>(KEY).then((v) => { current = Array.isArray(v) ? v : [] }, () => { current = [] }).then(notify)
  return loading
}

async function write(next: SavedTeam[]) {
  current = next
  notify()
  await saveRecord(KEY, next)
  // a change the library's backup reminder should know about
  await saveMeta({ dirty: true }).catch(() => {})
}

const norm = (s: string) => s.trim().toLowerCase()

/** the same name saves over the old team; a new name adds one. Returns the saved entry */
export function saveTeam(name: string, team: TeamState, now = Date.now()): SavedTeam {
  const old = current.find((x) => norm(x.name) === norm(name))
  const entry: SavedTeam = { id: old?.id ?? newId(), name: name.trim(), team: structuredClone({ ...team, name: name.trim() }), updatedAt: now }
  void write(old ? current.map((x) => (x.id === old.id ? entry : x)) : [...current, entry])
  return entry
}

/** the saved teams for the library's export file: links to library builds stay behind (their ids do not travel; the
 * stats are in the team itself) */
export async function teamsForFile(): Promise<SavedTeam[]> {
  await load()
  return current.map((x) => ({ ...x, team: { ...x.team, members: x.team.members.map(({ buildId: _b, buildRev: _r, ...m }) => m) } }))
}

/** teams from an exported file (`nukvah.teams`): a new name is added, the same name keeps the newer copy. Anything
 * that does not read as a team is skipped. Returns how many were added or replaced */
export async function mergeTeams(raw: unknown): Promise<number> {
  if (!Array.isArray(raw) || !raw.length) return 0
  await load()
  let next = [...current], n = 0
  for (const x of raw as Partial<SavedTeam>[]) {
    if (!x || typeof x.name !== 'string' || !x.name.trim() || !x.team || !Array.isArray(x.team.members)) continue
    let team: TeamState
    try { team = fixTeam({ ...x.team, name: x.name.trim(), conds: x.team.conds ?? {}, enemy: x.team.enemy ?? { level: 100, res: 0.1 } }) } catch { continue }
    if (!team.members.length) continue
    const at = Number.isFinite(x.updatedAt) ? x.updatedAt! : 0
    const old = next.find((y) => norm(y.name) === norm(x.name!))
    if (old && old.updatedAt >= at) continue
    const entry: SavedTeam = { id: old?.id ?? newId(), name: x.name.trim(), team, updatedAt: at || Date.now() }
    next = old ? next.map((y) => (y.id === old.id ? entry : y)) : [...next, entry]
    n++
  }
  if (n) await write(next)
  return n
}

export function removeTeam(id: string) {
  void write(current.filter((x) => x.id !== id))
}

/** a new name for a saved team; false when another team has it already (names are how saves find each other) */
export function renameTeam(id: string, name: string, now = Date.now()): boolean {
  const n = name.trim()
  if (!n || current.some((x) => x.id !== id && norm(x.name) === norm(n))) return false
  void write(current.map((x) => (x.id === id ? { ...x, name: n, team: { ...x.team, name: n }, updatedAt: now } : x)))
  return true
}

/** the saved team with this name, if any (a save under it would replace that team) */
export const teamNamed = (list: SavedTeam[], name: string) => list.find((x) => norm(x.name) === norm(name))

/** the saved team the calculator now shows (same name, same characters), if any */
export function matchSaved(list: SavedTeam[], team: TeamState): SavedTeam | undefined {
  const sig = (t: TeamState) => t.members.map((m) => m.key).join('|')
  return team.name ? list.find((x) => x.name === team.name && sig(x.team) === sig(team)) : undefined
}

export function useSavedTeams(): SavedTeam[] {
  const [, tick] = useState(0)
  useEffect(() => {
    const f = () => tick((n) => n + 1)
    listeners.add(f)
    void load()
    return () => { listeners.delete(f) }
  }, [])
  return current
}
