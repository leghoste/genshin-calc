// The page's backdrop ornament: a few small planets sitting on the orbit arcs drawn in the background (index.css:
// circles around a point 420px above the top centre, one every 140px). Positions, sizes and orbits are picked anew on
// every load. Each planet drifts very slowly back and forth along its orbit; the drift is a transform only, so it
// never touches layout, and it is off for readers who ask for reduced motion (index.css).
import { useMemo } from 'react'

const CY = -420, STEP = 140, LINE = 139
const HUES = ['gold', 'violet', 'teal', 'rose'] as const

interface Planet { r: number; a: number; size: number; hue: (typeof HUES)[number]; ring: boolean; drift: number; dur: number; delay: number }

function make(): Planet[] {
  const vw = window.innerWidth, vh = window.innerHeight
  const rnd = (a: number, b: number) => a + Math.random() * (b - a)
  // orbits that cross the window
  const kMin = Math.ceil((-CY + 40 - LINE) / STEP), kMax = Math.floor((Math.hypot(vw / 2, vh - CY) - LINE) / STEP)
  const orbits = Array.from({ length: Math.max(0, kMax - kMin + 1) }, (_, i) => kMin + i).sort(() => Math.random() - 0.5)
  const n = Math.round(rnd(6, 8))
  const out: Planet[] = []
  for (const k of orbits) {
    if (out.length >= n) break
    const r = LINE + k * STEP
    // the part of this orbit inside the window: its angle from straight down, within ±max
    const top = Math.acos(Math.min(1, (40 - CY) / r))            // above this the planet would hide behind the header
    const side = Math.asin(Math.min(1, (vw / 2 - 30) / r))       // beyond this it leaves the window sideways
    const bottom = r > vh - CY ? Math.acos((vh - 20 - CY) / r) : 0 // inside this it is below the window
    const max = Math.min(top, side)
    if (max - bottom < 0.06) continue
    const a = rnd(bottom + 0.03, max - 0.03) * (Math.random() < 0.5 ? -1 : 1)
    const size = Math.round(rnd(9, 21))
    out.push({ r, a, size, hue: HUES[Math.floor(Math.random() * HUES.length)], ring: size > 13 && Math.random() < 0.45, drift: rnd(1.2, 3) * (Math.random() < 0.5 ? -1 : 1) * (700 / r), dur: rnd(90, 180), delay: -rnd(0, 90) })
  }
  return out
}

export function Sky() {
  const planets = useMemo(make, [])
  return (
    <div className="sky" aria-hidden="true">
      {planets.map((p, i) => (
        // the arm turns around the orbits' centre; the planet sits at its end, straight down at angle 0
        <span key={i} className="sky-arm" style={{ '--a': `${(p.a * 180) / Math.PI}deg`, '--drift': `${p.drift}deg`, animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s` } as React.CSSProperties}>
          <span className={`planet ${p.hue} ${p.ring ? 'ring' : ''}`} style={{ width: p.size, height: p.size, top: p.r - p.size / 2, left: -p.size / 2 }} />
        </span>
      ))}
    </div>
  )
}
