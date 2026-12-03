// An address the site does not know (#/anything-else, and paths that GitHub Pages sends to public/404.html): Linnea
// with her magnifier (Max, 2026-12-03) and the way back.
import type { Lang } from '../core/engine/types'

export function NotFound({ lang, route }: { lang: Lang; route: string }) {
  const ru = lang === 'ru'
  const shown = route.split('?')[0]
  return (
    <div className="oops-card not-found">
      <img className="oops-art" src={`${import.meta.env.BASE_URL}img/ui/chibi-magnifier.webp`} alt="" width={180} height={170} />
      <div className="oops-text">
        <h2>{ru ? 'Такой страницы нет' : 'No such page'}</h2>
        {shown !== '/404' && <p><code>#{shown.slice(0, 80)}</code></p>}
        <div className="oops-actions">
          <a className="btn-go" href={`#${sessionStorage.getItem('calcHash') ?? ''}`}>{ru ? 'К калькулятору' : 'To the calculator'}</a>
          <a className="oops-report" href="#/atlas">{ru ? 'Атлас' : 'Atlas'}</a>
        </div>
      </div>
    </div>
  )
}
