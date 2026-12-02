// A select whose options carry an icon (weapons, artifact sets): a button with the current choice and a searchable
// list. The list is an overlay: it is drawn over the page at a fixed position (in a portal on <body>), so opening it
// never changes the page's layout or a scrolling panel's height, and it opens upwards when there is no room below.
// Keyboard: type to filter, arrows to move, Enter to choose, Esc to close.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { isNarrow } from './narrow'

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
  /** a ✕ on the row that removes this option (a saved team), with this label */
  onRemove?: () => void
  removeLabel?: string
}

export function IconSelect({ value, options, onChange, label, searchPlaceholder, empty, minWidth = 320, maxHeight = 430 }: {
  value: string
  options: IconOption[]
  onChange: (key: string) => void
  label: string
  searchPlaceholder: string
  /** shown when nothing is selected */
  empty?: string
  /** the list is at least this wide (it is never narrower than the button) and at most this tall */
  minWidth?: number
  maxHeight?: number
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [at, setAt] = useState(0)
  const [pos, setPos] = useState<CSSProperties | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const cur = options.find((o) => o.key === value)
  const shown = useMemo(() => {
    const ql = q.trim().toLowerCase()
    return ql ? options.filter((o) => o.label.toLowerCase().includes(ql)) : options
  }, [q, options])

  // where the overlay goes: under the button, or above it when the space below is short; kept inside the window
  useLayoutEffect(() => {
    if (!open) { setPos(null); return }
    const place = () => {
      const r = root.current?.getBoundingClientRect()
      if (!r) return
      const vw = document.documentElement.clientWidth, vh = window.visualViewport?.height ?? window.innerHeight
      const below = vh - r.bottom - 12, above = r.top - 12
      const up = below < 260 && above > below
      const width = Math.min(Math.max(r.width, minWidth), vw - 16)
      const left = Math.min(Math.max(8, r.left), vw - width - 8)
      setPos({ left, width, maxHeight: Math.min(maxHeight, Math.max(160, up ? above : below)), ...(up ? { bottom: vh - r.top + 4 } : { top: r.bottom + 4 }) })
    }
    place()
    // the page or a panel scrolled under the list, or the window changed: follow the button. On a phone a scroll of
    // the page closes the list instead (a list riding along with a flicked page ends up off screen)
    const onScroll = (e: Event) => {
      if (pop.current?.contains(e.target as Node)) return
      if (isNarrow()) setOpen(false); else place()
    }
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', place)
    return () => { window.removeEventListener('scroll', onScroll, true); window.removeEventListener('resize', place) }
  }, [open, minWidth, maxHeight])

  useEffect(() => {
    if (!open) return
    // (pointerdown: iOS Safari sends no mousedown for a tap on something that is not clickable)
    const out = (e: PointerEvent) => { const t = e.target as Node; if (!root.current?.contains(t) && !pop.current?.contains(t)) setOpen(false) }
    document.addEventListener('pointerdown', out)
    return () => document.removeEventListener('pointerdown', out)
  }, [open])
  // keep the highlighted option in view by scrolling the list only (scrollIntoView could move the page too). Only
  // when the highlight moves or the list opens: a re-placement must not pull a list the reader is scrolling back
  const placed = pos !== null
  useEffect(() => {
    const ul = list.current, li = ul?.querySelector('.on') as HTMLElement | null
    if (!ul || !li) return
    if (li.offsetTop < ul.scrollTop) ul.scrollTop = li.offsetTop
    else if (li.offsetTop + li.offsetHeight > ul.scrollTop + ul.clientHeight) ul.scrollTop = li.offsetTop + li.offsetHeight - ul.clientHeight
  }, [at, open, placed])
  // focus the search once the list is in place, without the browser scrolling anything to it. Not on a phone: there
  // the keyboard would cover half the list
  useEffect(() => { if (placed && !isNarrow()) search.current?.focus({ preventScroll: true }) }, [placed])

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
      {open && createPortal(
        <div className="isel-pop" ref={pop} style={pos ?? { visibility: 'hidden' }}>
          <input ref={search} className="isel-search" placeholder={searchPlaceholder} value={q} onKeyDown={onKey}
            onChange={(e) => { setQ(e.target.value); setAt(0) }} />
          <ul role="listbox" ref={list}>
            {shown.map((o, i) => [
              o.group && <li key={`g:${o.key}`} className="isel-group" role="presentation">{o.group}</li>,
              <li key={o.key} role="option" aria-selected={o.key === value} className={`${i === at ? 'on' : ''} ${o.key === value ? 'cur' : ''}`}
                onMouseEnter={() => setAt(i)} onClick={() => choose(o.key)}>
                {o.icon}
                <span className="isel-text">
                  <span className="isel-label">{o.label}</span>
                  {o.rarity && <span className={`stars r${o.rarity}`}>{'★'.repeat(o.rarity)}</span>}
                </span>
                {o.tag && <span className="isel-tag">{o.tag}</span>}
                {o.onRemove && <button type="button" className="x dark isel-remove" aria-label={o.removeLabel} title={o.removeLabel}
                  onClick={(e) => { e.stopPropagation(); o.onRemove!() }}>✕</button>}
              </li>,
            ])}
            {!shown.length && <li className="none">–</li>}
          </ul>
        </div>,
        document.body,
      )}
    </div>
  )
}
