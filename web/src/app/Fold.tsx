// A section that opens on request. `open` is the page-wide wish ("show details" in the top bar); the reader can still
// open or close each section on its own, and the wish applies again when it changes.
import { useEffect, useState, type ReactNode } from 'react'

export function Fold({ title, note, open: want, className, children }: {
  title: ReactNode
  /** short summary shown next to the title, e.g. a count */
  note?: ReactNode
  open: boolean
  className?: string
  children: ReactNode
}) {
  const [open, setOpen] = useState(want)
  useEffect(() => setOpen(want), [want])
  return (
    <details className={`fold ${className ?? ''}`} open={open} onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
      <summary><span className="fold-title">{title}</span>{note !== undefined && <span className="fold-note">{note}</span>}</summary>
      {open && children}
    </details>
  )
}
