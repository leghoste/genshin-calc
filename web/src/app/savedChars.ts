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

// another tab saved characters (or a transfer replaced them): read them again (as the library does, useLibrary.ts)
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('nukvah-alchemy-chars') : null
if (channel) channel.onmessage = () => { loading = null; void load() }

async function write(next: SavedChar[]) {
  current = next
  notify()
  await saveRecord(KEY, next)
  channel?.postMessage('saved')
  await saveMeta({ dirty: true }).catch(() => {})
}

/** a saved character read from outside (another device), or null when it is not one this version knows */
function readChar(x: Partial<SavedChar> | null | undefined): SavedChar | null {
  if (!x || typeof x.name !== 'string' || !x.name.trim() || !x.member || typeof x.member.key !== 'string') return null
  try { getCharacter(x.member.key) } catch { return null }
  return { id: typeof x.id === 'string' ? x.id : newId(), name: x.name.trim(), member: x.member, updatedAt: Number.isFinite(x.updatedAt) ? x.updatedAt! : 0 }
}

/** every saved character as it is */
export async function allChars(): Promise<SavedChar[]> {
  await load()
  return current
}

/** characters from another device: a new name is added, the same name keeps the newer copy; returns how many changed */
export async function mergeChars(raw: unknown): Promise<number> {
  if (!Array.isArray(raw) || !raw.length) return 0
  await load()
  let next = [...current], n = 0
  for (const x of raw as Partial<SavedChar>[]) {
    const c = readChar(x)
    if (!c) continue
    const old = next.find((y) => norm(y.name) === norm(c.name))
    if (old && old.updatedAt >= c.updatedAt) continue
    next = old ? next.map((y) => (y.id === old.id ? { ...c, id: old.id } : y)) : [...next, { ...c, id: next.some((y) => y.id === c.id) ? newId() : c.id }]
    n++
  }
  if (n) await write(next)
  return n
}

/** the saved characters replaced by another device's (a transfer's "Replace") */
export async function replaceChars(raw: unknown): Promise<number> {
  const next = (Array.isArray(raw) ? (raw as Partial<SavedChar>[]) : []).map(readChar).filter((c): c is SavedChar => !!c)
  await load()
  await write(next)
  return next.length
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
