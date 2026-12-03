// Characters the player saved in Alchemy for its quick pick (Max, 3 Dec 2026): a character with its whole setup
// (level, constellation, talents, weapon, artifacts and stat mode), kept on this device in the library's database
// (record "alchemyChars" of its meta store), like the calculator's saved teams (savedTeams.ts).
import { useEffect, useState } from 'react'
import { loadRecord, saveMeta, saveRecord } from '../core/library/store'
import { newId } from '../core/library/types'
import { getCharacter } from '../core/engine/registry'
import type { MemberInput } from '../core/engine/types'

export interface SavedChar {
  id: string
  name: string
  member: MemberInput
  updatedAt: number
}

const KEY = 'alchemyChars'
let current: SavedChar[] = []
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((f) => f())

function load() {
  if (!loading) loading = loadRecord<SavedChar[]>(KEY).then((v) => {
    // a character this version no longer has is dropped
    current = (Array.isArray(v) ? v : []).filter((x) => { try { getCharacter(x.member.key); return true } catch { return false } })
  }, () => { current = [] }).then(notify)
  return loading
}

async function write(next: SavedChar[]) {
  current = next
  notify()
  await saveRecord(KEY, next)
  await saveMeta({ dirty: true }).catch(() => {})
}

const norm = (s: string) => s.trim().toLowerCase()

/** the same name saves over the old entry; a new name adds one */
export function saveChar(name: string, member: MemberInput, now = Date.now()): SavedChar {
  const old = current.find((x) => norm(x.name) === norm(name))
  const entry: SavedChar = { id: old?.id ?? newId(), name: name.trim(), member: structuredClone(member), updatedAt: now }
  void write(old ? current.map((x) => (x.id === old.id ? entry : x)) : [...current, entry])
  return entry
}

export function removeChar(id: string) {
  void write(current.filter((x) => x.id !== id))
}

export function useSavedChars(): SavedChar[] {
  const [, tick] = useState(0)
  useEffect(() => {
    const f = () => tick((n) => n + 1)
    listeners.add(f)
    void load()
    return () => { listeners.delete(f) }
  }, [])
  return current
}
