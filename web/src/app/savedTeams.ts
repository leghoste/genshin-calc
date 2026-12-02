// Teams the player saved in the calculator: kept on this device in the library's database (record "teams" of its
// meta store), shown in the team menu. Shared by every copy of the hook, like the library itself (useLibrary.ts).
import { useEffect, useState } from 'react'
import { loadRecord, saveRecord } from '../core/library/store'
import { newId } from '../core/library/types'
import type { TeamState } from './state'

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
}

const norm = (s: string) => s.trim().toLowerCase()

/** the same name saves over the old team; a new name adds one. Returns the saved entry */
export function saveTeam(name: string, team: TeamState, now = Date.now()): SavedTeam {
  const old = current.find((x) => norm(x.name) === norm(name))
  const entry: SavedTeam = { id: old?.id ?? newId(), name: name.trim(), team: structuredClone({ ...team, name: name.trim() }), updatedAt: now }
  void write(old ? current.map((x) => (x.id === old.id ? entry : x)) : [...current, entry])
  return entry
}

export function removeTeam(id: string) {
  void write(current.filter((x) => x.id !== id))
}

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
