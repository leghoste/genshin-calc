// Alchemy: the coming section for one character's single hit (stats and gear, the enemy and its status, a talent or an
// attack; shields, healing, transformative reactions). For now a placeholder that says so. Route: #/alchemy.
// The mark is the game's Alchemy menu icon (img/ui/Alchemy.webp, from the Fandom wiki), tinted gold by a luminance mask (its
// lines are black on white, so an alpha mask would fill the whole disc).
import type { CSSProperties } from 'react'
import type { Lang } from '../core/engine/types'
import { PageHead } from './parts'
import { imgUrl } from '../app/icons'

export function Alchemy({ lang }: { lang: Lang }) {
  const ru = lang === 'ru'
  return (
    <>
      <PageHead title={ru ? 'Алхимия' : 'Alchemy'} />
      <div className="alchemy-wip">
        <div className="alchemy-glow" aria-hidden="true"><span className="alchemy-mark" style={{ '--mark': `url(${imgUrl('ui', 'Alchemy')})` } as CSSProperties} /></div>
        <p className="wip-note">{ru ? 'Раздел в разработке, здесь пока заготовка.' : 'This section is in development; for now this page is a placeholder.'}</p>
      </div>
    </>
  )
}
