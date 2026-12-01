// Import from Akasha (akasha.cv): three steps, because Akasha cannot be called from this site (no CORS, a Cloudflare
// check) and no public proxy is used. The player drags the export link to their bookmarks bar once, opens their Akasha
// profile, clicks the bookmark (it saves a file with their builds), and drops the file here; the usual import wizard
// takes it from there. core/library/akasha.ts has the export and the conversion.
import { useEffect, useRef, useState } from 'react'
import type { Lang } from '../core/engine/types'
import { AKASHA_EXPORT } from '../core/library/akasha'

export function AkashaImport({ lang, onFile, onClose }: { lang: Lang; onFile: () => void; onClose: () => void }) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const [uid, setUid] = useState(() => localStorage.getItem('akashaUid') ?? '')
  const [copied, setCopied] = useState(false)
  // React does not render javascript: links, so the bookmarklet's href is set on the element itself
  const link = useRef<HTMLAnchorElement>(null)
  useEffect(() => { link.current?.setAttribute('href', AKASHA_EXPORT) }, [])
  const ok = /^\d{9,10}$/.test(uid.trim())
  return (
    <div className="import-dialog" role="dialog" aria-modal="true" aria-label="Akasha">
      <div className="import-box akasha">
        <h3>{t('Import from Akasha', 'Импорт из Akasha')}</h3>
        <p className="wiz-note">{t('Akasha does not let other sites read its data directly, so the export runs on your own Akasha page: the same requests the page makes itself, saved as a file for you.', 'Akasha не даёт другим сайтам читать свои данные напрямую, поэтому выгрузка запускается на твоей странице Akasha: те же запросы, что делает сама страница, сохранённые в файл.')}</p>
        <ol className="akasha-steps">
          <li>
            <b>{t('Once: drag this link to your bookmarks bar', 'Один раз: перетащи эту ссылку на панель закладок')}</b>
            <div className="akasha-row">
              <a ref={link} className="bookmarklet" onClick={(e) => e.preventDefault()} title={t('Drag me to the bookmarks bar', 'Перетащи на панель закладок')}>Nukvah ← Akasha</a>
              <button type="button" className="small ghost" onClick={async () => { await navigator.clipboard.writeText(AKASHA_EXPORT); setCopied(true) }}>{copied ? t('Copied', 'Скопировано') : t('Copy the code', 'Скопировать код')}</button>
            </div>
            <small>{t('(or make a bookmark by hand and paste the copied code as its address)', '(или создай закладку вручную и вставь скопированный код в поле адреса)')}</small>
          </li>
          <li>
            <b>{t('Open your Akasha profile', 'Открой свой профиль на Akasha')}</b>
            <div className="akasha-row">
              <input inputMode="numeric" placeholder="UID" value={uid} onChange={(e) => setUid(e.target.value)} aria-label="UID" />
              <a className={`button ${ok ? '' : 'disabled'}`} href={ok ? `https://akasha.cv/profile/${uid.trim()}` : undefined} target="_blank" rel="noreferrer"
                onClick={() => ok && localStorage.setItem('akashaUid', uid.trim())}>{t('Open akasha.cv', 'Открыть akasha.cv')}</a>
            </div>
            <small>{t('Akasha only knows the characters you showcased in the game and refreshed there.', 'Akasha знает только персонажей из твоей витрины в игре, обновлённых у них на сайте.')}</small>
          </li>
          <li><b>{t('On that page, click the "Nukvah ← Akasha" bookmark', 'На той странице нажми закладку «Nukvah ← Akasha»')}</b><br /><small>{t('It saves akasha-<UID>.json (a few seconds: one request per build).', 'Она сохранит akasha-<UID>.json (несколько секунд: по запросу на сборку).')}</small></li>
          <li><b>{t('Bring the file here', 'Принеси файл сюда')}</b>
            <div className="akasha-row"><button type="button" onClick={onFile}>{t('Choose the file', 'Выбрать файл')}</button></div>
          </li>
        </ol>
        <div className="import-actions"><span className="bar-gap" /><button className="ghost" onClick={onClose}>{t('Close', 'Закрыть')}</button></div>
      </div>
    </div>
  )
}
