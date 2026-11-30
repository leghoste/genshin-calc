// The page's backdrop ornament: thin orbit lines around a point 420px above the top centre, one every 140px, and a few
// planets on them. A planet is a plain circle with a soft glow, and its orbit's line stops short of it on both sides.
// Which orbits carry a planet, where it sits and how big it is are picked anew on every load. Nothing moves (Max,
// 2026-11-30: static, minimal).
import { useMemo } from 'react'

const CY = -420, STEP = 140, FIRST = 139, ORBITS = 22

interface Planet { k: number; a: number; size: number }

function make(): Planet[] {
  const vw = window.innerWidth, vh = window.innerHeight
  const rnd = (a: number, b: number) => a + Math.random() * (b - a)
  const ks = Array.from({ length: ORBITS }, (_, i) => i).sort(() => Math.random() - 0.5)
  const n = Math.round(rnd(5, 7))
  const out: Planet[] = []
  for (const k of ks) {
    if (out.length >= n) break
    const r = FIRST + k * STEP
    if (r < 40 - CY || r > Math.hypot(vw / 2, vh - CY)) continue
    // the part of this orbit inside the window, as an angle from straight down (either side)
    const top = Math.acos(Math.min(1, (60 - CY) / r))
    const side = Math.asin(Math.min(1, (vw / 2 - 40) / r))
    const bottom = r > vh - CY ? Math.acos((vh - 30 - CY) / r) : 0
    const max = Math.min(top, side)
    if (max - bottom < 0.06) continue
    out.push({ k, a: rnd(bottom + 0.03, max - 0.03) * (Math.random() < 0.5 ? -1 : 1), size: Math.round(rnd(3, 9)) })
  }
  return out
}

export function Sky() {
  const planets = useMemo(make, [])
  return (
    <svg className="sky" aria-hidden="true">
      {Array.from({ length: ORBITS }, (_, k) => {
        const r = FIRST + k * STEP
        const p = planets.find((x) => x.k === k)
        if (!p) return <circle key={k} className="orbit" cx={0} cy={CY} r={r} />
        // the circle's path starts at 3 o'clock: the gap is centred there, and the group is turned to the planet
        const c = 2 * Math.PI * r, gap = p.size * 2 + 26
        return (
          <g key={k} transform={`rotate(${90 - (p.a * 180) / Math.PI} 0 ${CY})`}>
            <circle className="orbit" cx={0} cy={CY} r={r} strokeDasharray={`0 ${gap / 2} ${c - gap} ${gap / 2}`} />
            <circle className="planet" cx={r} cy={CY} r={p.size} />
          </g>
        )
      })}
    </svg>
  )
}
