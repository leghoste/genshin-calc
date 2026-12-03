// "Let me know!" and "Found a problem" don't throw the reader into Discord at once (Max, 2026-12-03): a small window
// says where the link goes, with Albedo and his stool, and opens it only on "Go". It also offers the debug report
// (app/debugLog.ts) to attach to the message.
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import type { Lang } from '../core/engine/types'
import site from '../data/site.json'
import { useBackdropClose } from './backdrop'
import { downloadDebug } from './debugLog'
import { DiscordMark } from './SiteFooter'

export function DiscordRedirect({ lang, onClose }: { lang: Lang; onClose: () => void }) {
  const ru = lang === 'ru'
  const backdrop = useBackdropClose(onClose)
  const go = useRef<HTMLAnchorElement>(null)
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose }, [onClose])
  // "Go" takes the focus when the window opens, so Enter follows the link; Escape closes the window
  useEffect(() => {
    go.current?.focus()
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current() }
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [])
  return createPortal(
    <div className="import-dialog" role="dialog" aria-modal="true" aria-label={ru ? 'Переадресация: Discord' : 'Redirect: Discord'} {...backdrop}>
      <div className="import-box redirect-box">
        <img className="redirect-art" src={`${import.meta.env.BASE_URL}img/ui/chibi-bench.webp`} alt="" width={150} height={141} />
        <div className="redirect-text">
          <h3>{ru ? 'Переадресация:' : 'Redirect:'} <span className="redirect-to"><DiscordMark size={20} />Discord</span></h3>
          <p>{ru ? `В новой вкладке откроется профиль ${site.discord.tag} в Discord.` : `Discord will open ${site.discord.tag}'s profile in a new tab.`}</p>
          <button type="button" className="ghost small redirect-log" onClick={downloadDebug}>{ru ? 'Сохранить отчёт для сообщения' : 'Save a report for the message'}</button>
        </div>
        <div className="import-actions">
          <button type="button" className="ghost" onClick={onClose}>{ru ? 'Отмена' : 'Cancel'}</button>
          <a ref={go} className="btn-go" href={site.discord.contact} target="_blank" rel="noreferrer" onClick={onClose}>{ru ? 'Перейти' : 'Go'}</a>
        </div>
      </div>
    </div>,
    document.body,
  )
}
