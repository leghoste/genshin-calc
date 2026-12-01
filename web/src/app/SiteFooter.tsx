// The site's footer, the same under every section: the Discord invitation on the left, what the law and the
// licences ask us to say in the middle, the way to report a problem on the right.
import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Lang } from '../core/engine/types'
import { Divider } from './Brand'

import site from '../data/site.json'

// The contacts come from data/site.json (also read by exports and page metadata). The server has no invitation yet:
// with discord.invite empty the button answers with a notice; put the invite there and it becomes a link.
const DISCORD_INVITE = site.discord.invite
// Max's Discord: the report link opens his profile; the tag is its tooltip
const DISCORD_TAG = site.discord.tag
const DISCORD_CONTACT_URL = site.discord.contact

/** Discord's mark (the path of the official logo, as published by simple-icons); coloured by the text around it */
const DiscordMark = ({ size = 26 }: { size?: number }) => (
  <svg className="discord-mark" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path fill="currentColor" d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z" />
  </svg>
)

const X = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>

export function SiteFooter({ lang }: { lang: Lang }) {
  const ru = lang === 'ru'
  // a short notice over the page's bottom, gone by itself
  const [notice, setNotice] = useState<string | null>(null)
  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(null), 4200); return () => clearTimeout(t) }, [notice])
  const asleep = () => setNotice(ru ? 'Упс! Похоже, Селестия всё ещё спит и в неё не попасть.' : 'Oops! Looks like Celestia is still asleep and won’t let anyone in.')
  const join = <><DiscordMark /><span>{ru ? 'Заходи в наш Discord!' : 'Join our Discord!'}</span></>
  const tell = ru ? 'Дай мне знать!' : 'Let me know!'
  const go = <X href="https://github.com/frzyc/genshin-optimizer">Genshin Optimizer</X>
  const gcsim = <X href="https://github.com/genshinsim/gcsim">gcsim</X>
  const kqm = <X href="https://keqingmains.com/">KQM</X>
  const amber = <X href="https://gi.yatta.moe/">Project Amber</X>
  const wiki = <X href="https://genshin-impact.fandom.com/">Genshin Impact Wiki</X>
  return (
    <footer className="site-foot">
      <Divider />
      <div className="site-foot-row">
        {DISCORD_INVITE
          ? <a className="foot-discord" href={DISCORD_INVITE} target="_blank" rel="noreferrer">{join}</a>
          : <button type="button" className="foot-discord" onClick={asleep}>{join}</button>}
        <div className="foot-legal">
          <p className="foot-version" title={ru ? 'Версия сайта' : 'Site version'}>Nukvah Beta {__APP_VERSION__}</p>
          {ru ? (
            <>
              <p>Nukvah: фанатский сайт, не связанный с HoYoverse и не одобренный ею. Genshin Impact, изображения, названия и игровые данные © COGNOSPHERE / HoYoverse.</p>
              <p>Данные и формулы: {go} (MIT), сверены с {gcsim} (AGPLv3, без изменений) и {kqm}; сборки по стандарту KQM. Игровые данные и изображения: {amber}. Характеристики врагов: {wiki} (CC BY-SA).</p>
              <p className="foot-license">{site.name} © 2026 {site.owner}. Код — AGPL-3.0, тексты и данные — CC BY-SA 4.0, кроме материалов третьих сторон. Название и логотип не лицензируются. <X href={`${site.repo}/blob/main/NOTICE.md`}>Подробнее</X></p>
            </>
          ) : (
            <>
              <p>Nukvah is a fan site, not affiliated with or endorsed by HoYoverse. Genshin Impact, its images, names and game data © COGNOSPHERE / HoYoverse.</p>
              <p>Data and formulas: {go} (MIT), checked against {gcsim} (AGPLv3, unmodified) and {kqm}; builds follow the KQM standard. Game data and images: {amber}. Enemy stats: {wiki} (CC BY-SA).</p>
              <p className="foot-license">{site.name} © 2026 {site.owner}. Code: AGPL-3.0; texts and data: CC BY-SA 4.0, except third-party material. Name and logo not licensed. <X href={`${site.repo}/blob/main/NOTICE.md`}>Details</X></p>
            </>
          )}
          <p className="foot-realms"><a href="#/realms">{ru ? 'Все источники и лицензии' : 'All sources and licences'}</a></p>
        </div>
        <p className="foot-report">{ru ? 'Нашёл ошибку? ' : 'Found a problem? '}<a href={DISCORD_CONTACT_URL} target="_blank" rel="noreferrer" title={`Discord: ${DISCORD_TAG}`}>{tell}</a></p>
      </div>
      {notice && createPortal(<div className="site-notice" role="status" aria-live="polite" key={notice}>{notice}</div>, document.body)}
    </footer>
  )
}
