// The library on this device: IndexedDB database "nukvah", schema 1 (spec §3.1). A small wrapper, no dependency.
// Stores: chars, weapons, arts, builds (keyPath id) and meta (settings, last import/export).
import { emptyLibrary, type Library } from './types'

const DB = 'nukvah'
const VERSION = 1
const STORES = ['chars', 'weapons', 'arts', 'builds'] as const
type Store = (typeof STORES)[number]

export interface Meta {
  schema: 1
  lastImport?: number
  lastExport?: number
  /** changed since the last export (for the backup reminder) */
  dirty?: boolean
  settings: { slotDefault?: 'mine' | 'general'; generalMode?: 'kqm' | 'screen'; firstVisitDone?: boolean }
}
const META_KEY = 'meta'

let dbp: Promise<IDBDatabase> | null = null
function db(): Promise<IDBDatabase> {
  if (dbp) return dbp
  dbp = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('this browser keeps no local database (IndexedDB)'))
    const req = indexedDB.open(DB, VERSION)
    req.onupgradeneeded = () => {
      const d = req.result
      for (const s of STORES) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' })
      if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  dbp.catch(() => { dbp = null })
  return dbp
}

const done = (t: IDBTransaction) => new Promise<void>((resolve, reject) => { t.oncomplete = () => resolve(); t.onerror = () => reject(t.error); t.onabort = () => reject(t.error) })
const all = <T>(s: IDBObjectStore) => new Promise<T[]>((resolve, reject) => { const r = s.getAll(); r.onsuccess = () => resolve(r.result as T[]); r.onerror = () => reject(r.error) })

export async function loadLibrary(): Promise<Library> {
  const d = await db()
  const t = d.transaction(STORES as unknown as string[], 'readonly')
  const lib = emptyLibrary()
  const [chars, weapons, arts, builds] = await Promise.all(STORES.map((s) => all(t.objectStore(s))))
  return { ...lib, chars, weapons, arts, builds } as Library
}

/** write the library (one transaction). With `base` (what this tab last read or wrote) only the difference goes in:
 * items changed or added are written, items dropped since `base` are deleted, and anything another tab wrote in the
 * meantime stays. Without it the stores are written whole: what is not in `lib` is removed. */
export async function saveLibrary(lib: Library, base?: Library): Promise<void> {
  const d = await db()
  const t = d.transaction([...STORES, 'meta'] as string[], 'readwrite')
  for (const s of STORES) {
    const os = t.objectStore(s)
    const items = lib[s as Store] as { id: string }[]
    if (!base) { os.clear(); for (const x of items) os.put(x); continue }
    const was = new Map((base[s as Store] as { id: string }[]).map((x) => [x.id, x]))
    for (const x of items) { if (was.get(x.id) !== x) os.put(x); was.delete(x.id) }
    for (const id of was.keys()) os.delete(id)
  }
  const ms = t.objectStore('meta')
  const r = ms.get(META_KEY)
  r.onsuccess = () => ms.put({ ...((r.result as Meta | undefined) ?? { schema: 1, settings: {} }), dirty: true }, META_KEY)
  await done(t)
}

export async function loadMeta(): Promise<Meta> {
  const d = await db()
  const t = d.transaction('meta', 'readonly')
  const r = t.objectStore('meta').get(META_KEY)
  const v = await new Promise<Meta | undefined>((resolve, reject) => { r.onsuccess = () => resolve(r.result as Meta | undefined); r.onerror = () => reject(r.error) })
  return v ?? { schema: 1, settings: {} }
}

export async function saveMeta(patch: Partial<Meta>): Promise<Meta> {
  const m = { ...(await loadMeta()), ...patch }
  const d = await db()
  const t = d.transaction('meta', 'readwrite')
  t.objectStore('meta').put(m, META_KEY)
  await done(t)
  return m
}

/** another record in the meta store, beside the library's own settings (the calculator's saved teams) */
export async function loadRecord<T>(key: string): Promise<T | undefined> {
  const d = await db()
  const r = d.transaction('meta', 'readonly').objectStore('meta').get(key)
  return new Promise<T | undefined>((resolve, reject) => { r.onsuccess = () => resolve(r.result as T | undefined); r.onerror = () => reject(r.error) })
}

export async function saveRecord(key: string, value: unknown): Promise<void> {
  const d = await db()
  const t = d.transaction('meta', 'readwrite')
  t.objectStore('meta').put(value, key)
  await done(t)
}
