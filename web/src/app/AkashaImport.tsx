// Import from Akasha (akasha.cv): three steps, because Akasha cannot be called from this site (no CORS, a Cloudflare
// check) and no public proxy is used. The player drags the export link to their bookmarks bar once, opens their Akasha
// profile, clicks the bookmark (it saves a file with their builds), and drops the file here; the usual import wizard
// takes it from there. core/library/akasha.ts has the export and the conversion.
import { useEffect, useRef, useState } from 'react'
import type { Lang } from '../core/engine/types'
import { AKASHA_EXPORT, type AkashaExport } from '../core/library/akasha'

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
        <p className="wiz-note">{t('Akasha does not let other sites read its data directly, so the export runs on your own Akasha page (the same requests the page makes itself) and hands the builds over to this tab.', 'Akasha не даёт другим сайтам читать свои данные напрямую, поэтому выгрузка запускается на твоей странице Akasha (те же запросы, что делает сама страница) и передаёт сборки сюда.')}</p>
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
          <li><b>{t('On that page, click the "Nukvah ← Akasha" bookmark', 'На той странице нажми закладку «Nukvah ← Akasha»')}</b><br />
            <small>{t('A box there shows the progress (one request per build, a few seconds). Then Nukvah opens in a new tab with your builds, ready to choose which to import.', 'Там появится окошко с прогрессом (по запросу на сборку, несколько секунд). Потом Nukvah откроется в новой вкладке с твоими сборками: останется выбрать, какие импортировать.')}</small></li>
          <li><b>{t('Only if the browser blocked the new tab', 'Только если браузер заблокировал новую вкладку')}</b>
            <br /><small>{t('the builds are saved as akasha-<UID>.json in your Downloads folder instead; bring that file here.', 'сборки сохранятся файлом akasha-<UID>.json в папку «Загрузки»; выбери его здесь.')}</small>
            <div className="akasha-row"><button type="button" className="ghost" onClick={onFile}>{t('Choose the file', 'Выбрать файл')}</button></div>
          </li>
        </ol>
        <div className="import-actions"><span className="bar-gap" /><button className="ghost" onClick={onClose}>{t('Close', 'Закрыть')}</button></div>
      </div>
    </div>
  )
}

/** Which of the export's builds to bring in: grouped by character, all ticked to start with (each character's newest
 * build first: it becomes "As in the game"). */
export function AkashaPick({ lang, x, onPick, onClose }: { lang: Lang; x: AkashaExport; onPick: (x: AkashaExport) => void; onClose: () => void }) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const builds = [...x.builds].map((b, i) => ({ b, i })).sort((p, q) => p.b.name.localeCompare(q.b.name) || q.b.updated - p.b.updated)
  const [on, setOn] = useState<Set<number>>(() => new Set(builds.map((e) => e.i)))
  const chars = [...new Set(builds.map((e) => e.b.name))]
  const flip = (i: number) => setOn((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n })
  const flipChar = (name: string) => {
    const ids = builds.filter((e) => e.b.name === name).map((e) => e.i)
    const all = ids.every((i) => on.has(i))
    setOn((s) => { const n = new Set(s); for (const i of ids) { if (all) n.delete(i); else n.add(i) } return n })
  }
  return (
    <div className="import-dialog" role="dialog" aria-modal="true" aria-label="Akasha">
      <div className="import-box wizard akasha-pick">
        <h3>{t('Which builds to import', 'Какие сборки импортировать')}</h3>
        <p className="wiz-sum">
          {t('Chosen', 'Выбрано')}: <b>{on.size}</b> / {builds.length} · {t('characters', 'персонажей')}: {chars.filter((c) => builds.some((e) => e.b.name === c && on.has(e.i))).length}
          {' '}<button type="button" className="small ghost" onClick={() => setOn(new Set(builds.map((e) => e.i)))}>{t('All', 'Все')}</button>
          <button type="button" className="small ghost" onClick={() => setOn(new Set())}>{t('None', 'Ничего')}</button>
        </p>
        <p className="wiz-note">{t("A character's newest chosen build becomes \"As in the game\"; the others come in as named builds.", 'Самая свежая выбранная сборка персонажа станет «Как в игре», остальные придут как именованные.')}</p>
        <ul className="wiz-list">
          {chars.map((c) => {
            const mine = builds.filter((e) => e.b.name === c)
            const all = mine.every((e) => on.has(e.i)), some = mine.some((e) => on.has(e.i))
            return (
              <li key={c}>
                <label className="pick-char"><input type="checkbox" checked={all} ref={(el) => { if (el) el.indeterminate = some && !all }} onChange={() => flipChar(c)} /> <b>{c}</b></label>
                <ul className="pick-builds">
                  {mine.map((e) => (
                    <li key={e.i}><label><input type="checkbox" checked={on.has(e.i)} onChange={() => flip(e.i)} />
                      <span className="tag">{e.b.type || 'Akasha'}</span>
                      <span>{e.b.weapon ? `${e.b.weapon.name} R${e.b.weapon.refinement}` : ''} · {t('Lv.', 'Ур.')} {e.b.level} · C{e.b.constellation} · {e.b.arts.length}/5</span></label></li>
                  ))}
                </ul>
              </li>
            )
          })}
        </ul>
        <div className="import-actions">
          <button className="ghost" onClick={onClose}>{t('Cancel', 'Отмена')}</button>
          <button disabled={!on.size} onClick={() => onPick({ ...x, builds: x.builds.filter((_, i) => on.has(i)) })}>{t('Continue', 'Дальше')}</button>
        </div>
      </div>
    </div>
  )
}
