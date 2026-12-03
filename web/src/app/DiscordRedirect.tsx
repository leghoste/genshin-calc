// "Let me know!" and "Found a problem" don't throw the reader into Discord at once (Max, 2026-12-03): a small window
// with Albedo inviting to sit with him on his stool says it is a redirect, and opens the link only on "Go". Its big
// button copies the debug log (app/debugLog.ts) to paste into the message.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Lang } from '../core/engine/types'
import site from '../data/site.json'
import { useBackdropClose } from './backdrop'
import { copyDebug } from './debugLog'
import { DiscordMark } from './SiteFooter'

export function DiscordRedirect({ lang, onClose }: { lang: Lang; onClose: () => void }) {
  const ru = lang === 'ru'
  const backdrop = useBackdropClose(onClose)
  const go = useRef<HTMLAnchorElement>(null)
  const [log, setLog] = useState<'copied' | 'saved' | null>(null)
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
        <img className="redirect-art" src={`${import.meta.env.BASE_URL}img/ui/chibi-bench.webp`} alt="" width={254} height={239} />
        <h3>{ru ? 'Переадресация:' : 'Redirect:'} <span className="redirect-to"><DiscordMark size={22} />Discord</span></h3>
        <button type="button" className={`ghost redirect-log ${log ? 'done' : ''}`} onClick={() => void copyDebug().then(setLog)}>
          {log === 'copied' ? (ru ? 'Лог скопирован' : 'Log copied') : log === 'saved' ? (ru ? 'Лог сохранён файлом' : 'Log saved as a file') : (ru ? 'Скопировать лог' : 'Copy the log')}
        </button>
        <div className="import-actions">
          <button type="button" className="ghost" onClick={onClose}>{ru ? 'Отмена' : 'Cancel'}</button>
          <a ref={go} className="btn-go" href={site.discord.contact} target="_blank" rel="noreferrer" onClick={onClose}>{ru ? 'Перейти' : 'Go'}</a>
        </div>
      </div>
    </div>,
    document.body,
  )
}
