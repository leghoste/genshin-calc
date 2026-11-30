// A select whose options carry an icon (weapons, artifact sets): a button with the current choice and a searchable
// popover list. Keyboard: type to filter, arrows to move, Enter to choose, Esc to close.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

export interface IconOption {
  key: string
  label: string
  icon?: ReactNode
  /** short note on the right (e.g. "recommended") */
  tag?: string
  /** rarity, drawn as stars under the label */
  rarity?: number
  /** a line that starts a new group in the list */
  group?: string
}

export function IconSelect({ value, options, onChange, label, searchPlaceholder, empty }: {
  value: string
  options: IconOption[]
  onChange: (key: string) => void
  label: string
  searchPlaceholder: string
  /** shown when nothing is selected */
  empty?: string
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [at, setAt] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const cur = options.find((o) => o.key === value)
  const shown = useMemo(() => {
    const ql = q.trim().toLowerCase()
    return ql ? options.filter((o) => o.label.toLowerCase().includes(ql)) : options
  }, [q, options])

  useEffect(() => {
    if (!open) return
    const out = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', out)
    return () => document.removeEventListener('mousedown', out)
  }, [open])
  useEffect(() => { list.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest' }) }, [at, open])

  const choose = (k: string) => { onChange(k); setOpen(false); setQ('') }
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { setOpen(false); e.stopPropagation() }
    else if (e.key === 'ArrowDown') { setAt((i) => Math.min(shown.length - 1, i + 1)); e.preventDefault() }
    else if (e.key === 'ArrowUp') { setAt((i) => Math.max(0, i - 1)); e.preventDefault() }
    else if (e.key === 'Enter' && shown[at]) { choose(shown[at].key); e.preventDefault() }
  }

  return (
    <div className={`isel ${open ? 'open' : ''}`} ref={root}>
      <button type="button" className="isel-btn" aria-haspopup="listbox" aria-expanded={open} aria-label={label}
        onClick={() => { setOpen(!open); setAt(Math.max(0, options.findIndex((o) => o.key === value))) }}>
        {cur?.icon}
        <span className="isel-text">
          <span className="isel-label">{cur?.label ?? empty ?? '–'}</span>
          {cur?.rarity && <span className={`stars r${cur.rarity}`}>{'★'.repeat(cur.rarity)}</span>}
        </span>
        <span className="isel-caret" aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="isel-pop">
          <input autoFocus className="isel-search" placeholder={searchPlaceholder} value={q} onKeyDown={onKey}
            onChange={(e) => { setQ(e.target.value); setAt(0) }} />
          <ul role="listbox" ref={list}>
            {shown.map((o, i) => (
              <li key={o.key} role="option" aria-selected={o.key === value} className={`${i === at ? 'on' : ''} ${o.key === value ? 'cur' : ''}`}
                onMouseEnter={() => setAt(i)} onClick={() => choose(o.key)}>
                {o.icon}
                <span className="isel-text">
                  <span className="isel-label">{o.label}</span>
                  {o.rarity && <span className={`stars r${o.rarity}`}>{'★'.repeat(o.rarity)}</span>}
                </span>
                {o.tag && <span className="isel-tag">{o.tag}</span>}
              </li>
            ))}
            {!shown.length && <li className="none">–</li>}
          </ul>
        </div>
      )}
    </div>
  )
}
