// The player's artifact tags (Allogenes, «My artifacts»): a name and a colour each, kept on this device in the
// library's database (record "artTags" of its meta store); the artifacts carry the tag ids (LibArt.tags). Shared by
// every copy of the hook, like the library itself (useLibrary.ts).
import { useEffect, useState } from 'react'
import { loadRecord, saveMeta, saveRecord } from '../core/library/store'
import { newId, type ArtTag, type Library } from '../core/library/types'

/** the palette a tag picks from: the elements' colours (bright, for the dark cards), then a few more */
export const TAG_PALETTE = ['#ff8a5c', '#ffcf5a', '#b1e04a', '#74e8c4', '#4cc2ff', '#a4ecff', '#cf9bff', '#ff7fb0', '#e8e2d2', '#9a93b8']

const KEY = 'artTags'
let current: ArtTag[] = []
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((f) => f())

function load() {
  if (!loading) loading = loadRecord<ArtTag[]>(KEY).then((v) => { current = Array.isArray(v) ? v.filter(ok) : [] }, () => { current = [] }).then(notify)
  return loading
}
const ok = (x: unknown): x is ArtTag => !!x && typeof (x as ArtTag).id === 'string' && typeof (x as ArtTag).name === 'string' && typeof (x as ArtTag).color === 'string'

async function write(next: ArtTag[]) {
  current = next
  notify()
  await saveRecord(KEY, next)
  await saveMeta({ dirty: true }).catch(() => {})
}

export function useArtTags(): ArtTag[] {
  const [, tick] = useState(0)
  useEffect(() => {
    const f = () => tick((n) => n + 1)
    listeners.add(f)
    void load()
    return () => { listeners.delete(f) }
  }, [])
  return current
}

const norm = (s: string) => s.trim().toLowerCase()

/** a new tag (a name already taken returns that tag) */
export function addTag(name: string, color: string): ArtTag {
  const old = current.find((x) => norm(x.name) === norm(name))
  if (old) return old
  const tag: ArtTag = { id: newId(), name: name.trim(), color }
  void write([...current, tag])
  return tag
}
export function updateTag(id: string, patch: Partial<Omit<ArtTag, 'id'>>) {
  void write(current.map((x) => (x.id === id ? { ...x, ...patch, ...(patch.name !== undefined ? { name: patch.name.trim() || x.name } : {}) } : x)))
}
/** the tag gone, and gone from every artifact */
export function removeTag(id: string, lib: Library): Library {
  void write(current.filter((x) => x.id !== id))
  return { ...lib, arts: lib.arts.map((a) => (a.tags?.includes(id) ? { ...a, tags: a.tags.filter((t) => t !== id) } : a)) }
}

/** the tags for the library's export file */
export async function tagsForFile(): Promise<ArtTag[]> {
  await load()
  return current
}

/** tags from an exported file (`nukvah.artTags`): kept by id; a new name under a new id is added. Returns how the
 * file's ids map onto this device's (a name already here keeps the tag that has it) */
export async function mergeTags(raw: unknown): Promise<Map<string, string>> {
  const map = new Map<string, string>()
  if (!Array.isArray(raw)) return map
  await load()
  let next = [...current]
  for (const x of raw) {
    if (!ok(x) || !x.name.trim()) continue
    const same = next.find((y) => y.id === x.id) ?? next.find((y) => norm(y.name) === norm(x.name))
    if (same) { map.set(x.id, same.id); continue }
    next = [...next, { id: x.id, name: x.name.trim(), color: x.color }]
    map.set(x.id, x.id)
  }
  if (next.length !== current.length) await write(next)
  return map
}
