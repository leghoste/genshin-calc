// The library as React state, shared by every screen that shows it (the Allogenes page, the calculator's Mine mode):
// loaded once from IndexedDB, saved through here so all of them see the change.
import { useEffect, useState } from 'react'
import { loadLibrary, saveLibrary } from '../core/library/store'
import { emptyLibrary, type Library } from '../core/library/types'

let current: Library | null = null
let error: string | null = null
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((f) => f())

function load() {
  if (!loading) loading = loadLibrary().then((l) => { current = l }, (e: Error) => { error = e.message; current = emptyLibrary() }).then(notify)
  return loading
}

export async function setLibrary(lib: Library) {
  current = lib
  notify()
  await saveLibrary(lib)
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
