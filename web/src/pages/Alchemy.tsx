// Alchemy: the coming section for one character's single hit (stats and gear, the enemy and its status, a talent or an
// attack; shields, healing, transformative reactions). For now a placeholder that says so. Route: #/alchemy.
import type { Lang } from '../core/engine/types'

export function Alchemy({ lang }: { lang: Lang }) {
  const ru = lang === 'ru'
  return (
    <header className="page-head">
      <h2>{ru ? 'Алхимия' : 'Alchemy'}</h2>
      <p className="preview-note">{ru ? 'Раздел в разработке, здесь пока заготовка.' : 'This section is in development; for now this page is a placeholder.'}</p>
    </header>
  )
}
