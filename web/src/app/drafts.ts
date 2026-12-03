// Unsaved edits of a window closed by a click outside or Esc (Max, 2026-12-03): the window closes, its edits stay here
// for the session under the item's name, and opening the same item again brings them back. Cancel, Save and Remove
// throw them away. Used by the Allogenes editors (pages/LibEditor.tsx) and the new team window (pages/LibTeams.tsx).
import { useState, type Dispatch, type SetStateAction } from 'react'

const drafts = new Map<string, Record<string, unknown>>()

/** forgets the edits kept for this window */
export const dropDraft = (scope: string) => { drafts.delete(scope) }

/** useState whose value is also kept for the window `scope` (e.g. "weapon:<id>", "weapon:new") under `field` */
export function useDraft<V>(scope: string, field: string, init: V | (() => V)): [V, Dispatch<SetStateAction<V>>] {
  const [v, set] = useState<V>(() => {
    const d = drafts.get(scope)
    return d && field in d ? (d[field] as V) : typeof init === 'function' ? (init as () => V)() : init
  })
  const keep: Dispatch<SetStateAction<V>> = (x) => set((p) => {
    const n = typeof x === 'function' ? (x as (p: V) => V)(p) : x
    drafts.set(scope, { ...drafts.get(scope), [field]: n })
    return n
  })
  return [v, keep]
}
