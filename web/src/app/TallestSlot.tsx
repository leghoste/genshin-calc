// A slot for a card that is as tall as the tallest card of its kind, so whatever lies under the card (the page's
// closing line, the footer, the step buttons) stays where it is while the reader goes from one item to another.
// The tallest card is drawn once more, unseen and in a box of no height, at the slot's own width; its height becomes
// the slot's least height. Which card is the tallest is measured ahead (see the note where the slot is used).
import { useEffect, useRef, useState, type ReactNode } from 'react'

export function TallestSlot({ probe, children }: { probe: ReactNode; children: ReactNode }) {
  const inner = useRef<HTMLDivElement>(null)
  const [h, setH] = useState(0)
  useEffect(() => {
    const el = inner.current
    if (!el) return
    const ro = new ResizeObserver(() => setH(el.offsetHeight))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <div className="tallest-slot" style={h ? { minHeight: h } : undefined}>
      {children}
      <div className="tallest-probe" aria-hidden="true" inert><div ref={inner}>{probe}</div></div>
    </div>
  )
}
