// The library as React state, shared by every screen that shows it (the Allogenes page, the calculator's Mine mode):
// loaded once from IndexedDB, saved through here so all of them see the change.
import { useEffect, useState } from 'react'
import { loadLibrary, saveLibrary } from '../core/library/store'
import { emptyLibrary, type Library } from '../core/library/types'

let current: Library | null = null
/** what this tab last read from the database or wrote to it: a save writes only what changed since (store.ts) */
let base: Library | null = null
let error: string | null = null
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((f) => f())

function load() {
  if (!loading) loading = loadLibrary().then((l) => { current = l; base = l; error = null }, (e: Error) => { error = e.message; current = emptyLibrary(); base = null }).then(notify)
  return loading
}

// another tab of the site (the Genshin Optimizer bookmarklet opens one) saved the library: read it again, so this tab
// shows it and does not write an old copy over it
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('nukvah-library') : null
if (channel) channel.onmessage = () => { loading = null; void load() }

export async function setLibrary(lib: Library) {
  // a library that could not be read is never written over: the save would empty it
  if (!base) throw new Error(error ?? 'the library is not loaded yet')
  const was = base
  current = lib
  base = lib
  notify()
  await saveLibrary(lib, was)
  channel?.postMessage('saved')
}

export function useLibrary(): { lib: Library | null; error: string | null; save: (l: Library) => Promise<void> } {
  const [, tick] = useState(0)
  useEffect(() => {
    const f = () => tick((n) => n + 1)
    listeners.add(f)
    void load()
    return () => { listeners.delete(f) }
  }, [])
  return { lib: current, error, save: setLibrary }
}
