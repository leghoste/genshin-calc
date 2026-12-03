// The site's footer, the same under every section: the Discord invitation on the left, the version and the least the
// law and the licences need in sight in the middle (copyright, no affiliation, the source code as AGPL §13 asks, and
// "Details" for the legal page, pages/Legal.tsx), the way to report a problem on the right.
import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Lang } from '../core/engine/types'
import { Divider } from './Brand'
import { askFirst } from './backdrop'
import { DiscordMark } from './marks'
import { VIA, reportVia } from './messengers'
import { ReportRedirect } from './ReportRedirect'

import site from '../data/site.json'

// The contacts come from data/site.json (also read by exports and page metadata). The server has no invitation yet:
// with discord.invite empty the button answers with a notice; put the invite there and it becomes a link.
const DISCORD_INVITE = site.discord.invite


const X = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>

export function SiteFooter({ lang }: { lang: Lang }) {
  const ru = lang === 'ru'
  // a short notice over the page's bottom, gone by itself
  const [notice, setNotice] = useState<string | null>(null)
  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(null), 4200); return () => clearTimeout(t) }, [notice])
  const asleep = () => setNotice(ru ? 'Упс! Похоже, Селестия всё ещё спит и в неё не попасть.' : 'Oops! Looks like Celestia is still asleep and won’t let anyone in.')
  const join = <><DiscordMark /><span>{ru ? 'Заходи в наш Discord!' : 'Join our Discord!'}</span></>
  const tell = ru ? 'Дай мне знать!' : 'Let me know!'
  // the report link first says where it leads and lets the reader pick Discord or Telegram (app/ReportRedirect.tsx), so
  // a messenger does not open out of nowhere; a Ctrl or middle click goes straight to the one picked last time
  const [asking, setAsking] = useState(false)
  const via = VIA[reportVia()]
  return (
    <footer className="site-foot">
      <Divider />
      <div className="site-foot-row">
        {DISCORD_INVITE
          ? <a className="foot-discord" href={DISCORD_INVITE} target="_blank" rel="noreferrer">{join}</a>
          : <button type="button" className="foot-discord" onClick={asleep}>{join}</button>}
        <div className="foot-legal">
          <p className="foot-version" title={ru ? 'Версия сайта' : 'Site version'}>Nukvah Beta {__APP_VERSION__}</p>
          <p className="foot-license">
            <span>© 2026 {site.owner}</span>
            <span>{ru ? 'Фанатский сайт, не связанный с HoYoverse' : 'Fan site, not affiliated with HoYoverse'}</span>
            <X href={site.repo}>{ru ? 'Исходный код' : 'Source code'}</X>
            <a href="#/legal">{ru ? 'Подробности' : 'Details'}</a>
          </p>
        </div>
        <p className="foot-report">{ru ? 'Нашёл ошибку? ' : 'Found a problem? '}<a href={via.url} target="_blank" rel="noreferrer" title={`${via.name}: ${via.tag}`} onClick={askFirst(() => setAsking(true))}>{tell}</a></p>
      </div>
      {asking && <ReportRedirect lang={lang} onClose={() => setAsking(false)} />}
      {notice && createPortal(<div className="site-notice" role="status" aria-live="polite" key={notice}>{notice}</div>, document.body)}
    </footer>
  )
}
