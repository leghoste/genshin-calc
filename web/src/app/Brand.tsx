// The site's own mark and ornaments (original drawings, not game assets): an open halo with a four-pointed star,
// the star used on the name line, and a small constellation.

/** four-pointed star with concave sides, centred in a 24 box */
const STAR = 'M12 0 C12.9 7.2 16.8 11.1 24 12 C16.8 12.9 12.9 16.8 12 24 C11.1 16.8 7.2 12.9 0 12 C7.2 11.1 11.1 7.2 12 0 Z'

export function FourStar({ className, size }: { className?: string; size?: number }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={STAR} /></svg>
}

/** the mark: a halo open at the top, a star rising through the gap, three lamps on the ring */
export function Mark({ size = 40 }: { size?: number }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 48 48" role="img" aria-label="Nukvah">
      <defs>
        <linearGradient id="mark-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff3cf" /><stop offset="0.55" stopColor="#f0cf86" /><stop offset="1" stopColor="#b98a3e" />
        </linearGradient>
      </defs>
      {/* halo: a ring with a gap of 70 degrees at the top */}
      <path d="M33.2 10.9 A17 17 0 1 1 14.8 10.9" fill="none" stroke="url(#mark-gold)" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M36.9 17.5 A13 13 0 0 1 37 30.2 M11.1 17.5 A13 13 0 0 0 11 30.2" fill="none" stroke="url(#mark-gold)" strokeWidth="1" strokeLinecap="round" opacity=".7" />
      {/* the star in the gap, drawn tall */}
      <path d="M24 1 C24.8 12 27.5 17.6 34 19 C27.5 20.4 24.8 26 24 37 C23.2 26 20.5 20.4 14 19 C20.5 17.6 23.2 12 24 1 Z" fill="url(#mark-gold)" />
      <circle cx="7" cy="25" r="1.7" fill="#f0cf86" /><circle cx="41" cy="25" r="1.7" fill="#f0cf86" /><circle cx="24" cy="42" r="1.9" fill="#f0cf86" />
    </svg>
  )
}

/** a thin gold line with a four-pointed spark near each end; `ink` for parchment panels */
export function Divider({ ink }: { ink?: boolean }) {
  return (
    <div className={`divider ${ink ? 'ink' : ''}`} role="separator">
      <FourStar className="spark l" /><FourStar className="spark r" />
    </div>
  )
}

export function Constellation({ className }: { className?: string }) {
  const pts: [number, number][] = [[8, 44], [34, 30], [58, 38], [86, 16], [112, 24], [140, 8]]
  return (
    <svg className={className} viewBox="0 0 150 60" fill="none" aria-hidden="true">
      <polyline points={pts.map((p) => p.join(',')).join(' ')} stroke="currentColor" strokeWidth=".8" strokeOpacity=".7" />
      <line x1="58" y1="38" x2="74" y2="54" stroke="currentColor" strokeWidth=".8" strokeOpacity=".7" />
      {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === 3 ? 0 : 1.6} fill="currentColor" />)}
      <circle cx="74" cy="54" r="1.4" fill="currentColor" />
      <g transform="translate(79 9) scale(.58)"><path d={STAR} fill="currentColor" /></g>
    </svg>
  )
}

/** The logo in the header: the mark and the name with its Beta badge, one link home to the calculator (its last team,
 *  as the menu's link). It is not text to select or a picture to drag: see .brand-home in App.css. The badge says the
 *  site is in beta and nothing more, with nothing to hover (Max, 2026-12-03). */
export function BrandHome({ sub }: { sub: string }) {
  return (
    <a className="brand-home" href="#" draggable={false} aria-label="Nukvah Beta" onDragStart={(e) => e.preventDefault()}
      onClick={(e) => { e.preventDefault(); location.hash = `#${sessionStorage.getItem('calcHash') ?? ''}` }}>
      <Mark size={44} />
      <div><h1>Nukvah<span className="beta-badge">Beta</span></h1><p>{sub}</p></div>
    </a>
  )
}
