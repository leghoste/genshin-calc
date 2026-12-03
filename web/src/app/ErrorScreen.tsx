// What a reader sees when a page fails to draw (Max, 2026-12-03): Aino with her wrench, a clean restart, the debug
// report (app/debugLog.ts) as a file, and the way to tell us about it through the Discord window.
import { useState } from 'react'
import { savedLang } from './MainNav'
import { downloadDebug } from './debugLog'
import { DiscordRedirect } from './DiscordRedirect'
import { askFirst } from './backdrop'
import { DiscordMark } from './SiteFooter'
import site from '../data/site.json'

export function ErrorScreen({ error }: { error: Error }) {
  const lang = savedLang()
  const ru = lang === 'ru'
  const [asking, setAsking] = useState(false)
  return (
    <div className="oops-screen">
      <div className="oops-card" role="alert">
        <img className="oops-art" src={`${import.meta.env.BASE_URL}img/ui/chibi-wrench.webp`} alt="" width={180} height={180} />
        <div className="oops-text">
          <h2>{ru ? 'Что-то пошло не так' : 'Something went wrong'}</h2>
          <p>{ru ? 'Страница не смогла отрисоваться. «Начать заново» откроет калькулятор с отрядом по умолчанию.' : 'The page could not be drawn. "Start again" opens the calculator with the default team.'}</p>
          <p className="oops-error">{error.message}</p>
          <div className="oops-actions">
            <button type="button" onClick={() => { history.replaceState(null, '', location.pathname); location.reload() }}>{ru ? 'Начать заново' : 'Start again'}</button>
            <button type="button" className="ghost" onClick={downloadDebug}>{ru ? 'Скачать отчёт' : 'Download the report'}</button>
            <a className="oops-report" href={site.discord.contact} target="_blank" rel="noreferrer" onClick={askFirst(() => setAsking(true))}><DiscordMark size={18} />{ru ? 'Нашёл проблему' : 'Found a problem'}</a>
          </div>
        </div>
      </div>
      {asking && <DiscordRedirect lang={lang} onClose={() => setAsking(false)} />}
    </div>
  )
}
