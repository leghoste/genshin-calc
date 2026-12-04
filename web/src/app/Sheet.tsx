// A sheet from the bottom of the screen: the phone's way of showing what a wide window shows in a modal or a popover.
// It closes as every window of the site does (a tap well outside it, app/backdrop.ts), and also the phone's ways: pulling
// its handle down, and the Back button or gesture (the sheet holds a history entry of its own while it is open).
import { useEffect, useRef, useState, type ReactNode, type PointerEvent as RPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { useBackdropClose } from './backdrop'

/** open sheets, the newest last: Back closes the newest one only */
const stack: number[] = []
let nextId = 1

export function Sheet({ title, onClose, children, foot, className, label }: {
  title?: ReactNode
  onClose: () => void
  children: ReactNode
  /** actions that stay at the bottom edge, under the scrolling content */
  foot?: ReactNode
  className?: string
  label?: string
}) {
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose }, [onClose])
  const backdrop = useBackdropClose(() => close.current())
  const box = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState(0)
  const start = useRef<{ y: number; t: number } | null>(null)

  // Back closes the sheet: one history entry while it is open (same address, so the page's own routing does not see it)
  useEffect(() => {
    const id = nextId++
    stack.push(id)
    history.pushState({ ...(history.state as object | null), sheet: id }, '')
    let byBack = false
    const pop = () => {
      if (stack[stack.length - 1] !== id) return
      byBack = true
      close.current()
    }
    window.addEventListener('popstate', pop)
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && stack[stack.length - 1] === id) close.current() }
    document.addEventListener('keydown', key)
    // the page under the sheet stays where it is
    const root = document.documentElement
    const before = root.style.overflow
    root.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('popstate', pop)
      document.removeEventListener('keydown', key)
      root.style.overflow = before
      stack.splice(stack.indexOf(id), 1)
      if (!byBack && (history.state as { sheet?: number } | null)?.sheet === id) history.back()
    }
  }, [])

  // pulling the handle down: past a third of the sheet, or a quick flick, closes it
  const down = (e: RPointerEvent<HTMLElement>) => {
    start.current = { y: e.clientY, t: performance.now() }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = (e: RPointerEvent<HTMLElement>) => { if (start.current) setDrag(Math.max(0, e.clientY - start.current.y)) }
  const up = (e: RPointerEvent<HTMLElement>) => {
    if (!start.current) return
    const dy = e.clientY - start.current.y
    const v = dy / Math.max(1, performance.now() - start.current.t)
    start.current = null
    const h = box.current?.offsetHeight ?? 600
    if (dy > h / 3 || (dy > 40 && v > 0.6)) close.current()
    else setDrag(0)
  }

  return createPortal(
    <div className={`sheet-backdrop ${className ?? ''}`} role="dialog" aria-modal="true" aria-label={label} {...backdrop}>
      <div className="sheet" ref={box} style={drag ? { transform: `translateY(${drag}px)`, transition: 'none' } : undefined}>
        <div className="sheet-grip" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <span className="sheet-handle" aria-hidden="true" />
          {title && <div className="sheet-title">{title}</div>}
        </div>
        <div className="sheet-body">{children}</div>
        {foot && <div className="sheet-foot">{foot}</div>}
      </div>
    </div>,
    document.body,
  )
}
