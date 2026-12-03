// Library "Allogenes": the player's own characters, weapons, artifacts and builds, kept on this device (IndexedDB,
// core/library). Filled by GOOD import (with the update wizard), saved back as a GOOD file.
import { useEffect, useRef, useState } from 'react'
import { useBackdropClose } from '../app/backdrop'
import type { Lang } from '../core/engine/types'
import { getCharacter } from '../core/engine/registry'
import { bringBack, dropGone, siteKey, toGood, type Good, type ImportPlan } from '../core/library/good'
import { mergeTeams, teamsForFile, teamsFromGo, useSavedTeams } from '../app/savedTeams'
import { type Build, type Library as Lib } from '../core/library/types'
import { saveMeta } from '../core/library/store'
import weaponsJson from '../data/weapons.json'
import { ArtifactIcon, GameElement, imgUrl, setTravelerLook, TalentIcon, Tile, type TravelerLook } from '../app/icons'
import { useLibrary } from '../app/useLibrary'
import { CardBg, cardTone, toneStyle, weaponCard } from '../app/namecards'
import { ImportWizard, planFromAkasha, planFromText } from '../app/ImportWizard'
import { PageHead, Panel, Tabs } from './parts'
import { LibBuilds } from './LibBuilds'
import { LibTeams } from './LibTeams'
import { LibArts } from './LibArts'
import { mergeTags, tagsForFile } from '../app/artTags'
import { LibEditor, type Editing } from './LibEditor'
import { AkashaImport, AkashaPick } from '../app/AkashaImport'
import { GoImport } from '../app/GoImport'
import { readAkasha, type AkashaExport } from '../core/library/akasha'
import { ENKA_PROXY, enkaToGood, fetchEnka } from '../core/library/enka'
import { planImport } from '../core/library/good'

type Kind = 'chars' | 'weapons' | 'artifacts' | 'builds' | 'teams'
const weapons = weaponsJson as unknown as Record<string, { name: Record<Lang, string>; rarity: number }>
const known = (k: string) => { try { getCharacter(k); return true } catch { return false } }
/** the site key of a library character (the Traveler: the element of their newest build, else Anemo) */
const keyOf = (lib: Lib, c: Lib['chars'][number]) => (c.key === 'Traveler' ? lib.builds.find((b) => b.charId === c.id)?.charKey ?? siteKey(c) : c.key)
/** a card that lies on a namecard: its class and its frame's tone */
const onCard = (id?: string, extra = '') => ({ className: `lib-card ${extra} ${cardTone(id) ? 'on-card' : ''}`, style: toneStyle(id) })

export function Library({ lang, onOpenCalc }: { lang: Lang; onOpenCalc: () => void }) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const { lib, error, save } = useLibrary()
  // the message listener below is set once; it reads the library as it is when a message comes
  const libRef = useRef(lib)
  useEffect(() => { libRef.current = lib }, [lib])
  const savedTeams = useSavedTeams()
  const [fileTeams, setFileTeams] = useState<unknown[]>([])
  // the artifact tags of a file of this site (nukvah.artTags): merged into this device's on import, the pieces' ids mapped
  const [fileTags, setFileTags] = useState<unknown[]>([])
  // removing the missing deletes them for good: a second click does it
  const [dropSure, setDropSure] = useState(false)
  const [kind, setKind] = useState<Kind>('chars')
  const [plan, setPlan] = useState<ImportPlan | null>(null)
  // the twin an Enka showcase shows: the site's look follows it once that import is applied
  const [twin, setTwin] = useState<TravelerLook | undefined>()
  const [fileError, setFileError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [editing, setEditing] = useState<Editing | null>(null)
  const [akasha, setAkasha] = useState(false)
  const [goOpen, setGoOpen] = useState(false)
  // an Akasha export waiting for the player to choose its builds
  const [akashaFile, setAkashaFile] = useState<AkashaExport | null>(null)
  // the Akasha bookmarklet opens this page and hands its builds over by postMessage (no file to find): only from
  // akasha.cv, only an export in this site's format; the answer tells the bookmarklet to stop resending
  useEffect(() => {
    const on = (e: MessageEvent) => {
      // Genshin Optimizer's bookmarklet (core/library/go.ts): a GOOD file, into the usual wizard
      if (e.origin === 'https://frzyc.github.io') {
        const g = e.data as { format?: string } | undefined
        if (!g || g.format !== 'GOOD' || !libRef.current) return
        ;(e.source as Window | null)?.postMessage('nukvah-ok', e.origin)
        setGoOpen(false)
        const text = JSON.stringify(g)
        setPlan((cur) => cur ?? planFromText(libRef.current!, text))
        return
      }
      if (e.origin !== 'https://akasha.cv') return
      const d = e.data as AkashaExport | undefined
      if (!d || d.format !== 'nukvah-akasha' || !Array.isArray(d.builds)) return
      ;(e.source as Window | null)?.postMessage('nukvah-ok', e.origin)
      setAkasha(false)
      setAkashaFile((cur) => cur ?? d)
    }
    window.addEventListener('message', on)
    return () => window.removeEventListener('message', on)
  }, [])
  // by UID through Enka: only when the site has its proxy (core/library/enka.ts, tools/enka-proxy)
  const [enka, setEnka] = useState<{ uid: string; busy: boolean; error?: string } | null>(null)
  const enkaBackdrop = useBackdropClose(() => setEnka(null))
  const byUid = async () => {
    if (!enka || !lib) return
    setEnka({ ...enka, busy: true, error: undefined })
    try {
      localStorage.setItem('akashaUid', enka.uid)
      const { good, unknown, twin } = enkaToGood(await fetchEnka(enka.uid.trim()))
      const p = planImport(lib, good, known)
      setEnka(null)
      setTwin(twin)
      setPlan({ ...p, skipped: [...p.skipped, ...unknown] })
    } catch (e) { setEnka({ ...enka, busy: false, error: (e as Error).message }) }
  }

  const exportFile = async () => {
    if (!lib) return
    const blob = new Blob([JSON.stringify(toGood(lib, await teamsForFile(), await tagsForFile()), null, 1)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `nukvah-library-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
    await saveMeta({ lastExport: Date.now(), dirty: false })
  }
  const toCalc = (b: Build) => { sessionStorage.setItem('addBuild', b.id); onOpenCalc() }

  const gone = lib ? [...lib.chars, ...lib.weapons, ...lib.arts].filter((x) => x.gone).length : 0
  const live = <T extends { gone?: number }>(xs: T[]) => xs.filter((x) => !x.gone)
  const ownerOf = (id: string) => lib?.builds.find((b) => b.ingame && (b.weaponId === id || Object.values(b.arts).includes(id)))?.charKey

  return (
    <>
      <PageHead title={t('Allogenes', 'Аллогены')} />
      <div className="page-bar">
        <Tabs label={t('Kind', 'Вид')} value={kind} onChange={setKind} tabs={[
          { key: 'chars', name: t('My characters', 'Мои персонажи'), count: lib ? live(lib.chars).length : undefined },
          { key: 'weapons', name: t('My weapons', 'Моё оружие'), count: lib ? live(lib.weapons).length : undefined },
          { key: 'artifacts', name: t('My artifacts', 'Мои артефакты'), count: lib ? live(lib.arts).length : undefined },
          { key: 'builds', name: t('My builds', 'Мои сборки'), count: lib?.builds.length },
          { key: 'teams', name: t('My teams', 'Мои отряды'), count: savedTeams.length },
        ]} />
        <span className="bar-gap" />
        <div className="lib-io">
        <button disabled={!lib} title={t('A GOOD file: Genshin Optimizer, Inventory Kamera, Irminsul...', 'Файл GOOD: Genshin Optimizer, Inventory Kamera, Irminsul и др.')} onClick={() => fileRef.current?.click()}>{t('Import account (GOOD)', 'Импорт аккаунта (GOOD)')}</button>
        {ENKA_PROXY && <button className="ghost on-dark" disabled={!lib} title={t('Your in-game showcase (up to 12 characters with their gear), through Enka', 'Витрина из игры (до 12 персонажей с экипировкой), через Enka')} onClick={() => setEnka({ uid: localStorage.getItem('akashaUid') ?? '', busy: false })}>{t('By UID (Enka)', 'По UID (Enka)')}</button>}
        <button className="ghost on-dark" disabled={!lib} title={t('Your showcased characters with their builds, from akasha.cv', 'Персонажи из витрины со сборками, с akasha.cv')} onClick={() => setAkasha(true)}>{t('From Akasha', 'Из Akasha')}</button>
        <button className="ghost on-dark" disabled={!lib} title={t('Your whole Genshin Optimizer database, as it is in GO', 'Вся база Genshin Optimizer, как она есть в GO')} onClick={() => setGoOpen(true)}>{t('From GO', 'Из GO')}</button>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={async (e) => {
          const f = e.target.files?.[0]; e.target.value = ''
          if (!f || !lib) return
          try {
            setFileError(null)
            const text = await f.text()
            if (text.slice(0, 200).includes('nukvah-akasha')) setAkashaFile(readAkasha(text))
            else {
              setPlan(planFromText(lib, text))
              // the calculator's saved teams, when the file is this site's export: they come in with the import
              const nk = (JSON.parse(text) as Good).nukvah
              setFileTeams(Array.isArray(nk?.teams) ? nk.teams : [])
              setFileTags(Array.isArray(nk?.artTags) ? nk.artTags : [])
            }
          } catch (err) { setFileError((err as Error).message) }
        }} />
        <button className="ghost on-dark" disabled={!lib || (!lib.chars.length && !savedTeams.length)} onClick={exportFile}>{t('Export', 'Экспорт')}</button>
        </div>
      </div>
      {(error || fileError) && <p className="warn">{error ?? `${t('Not a GOOD file or an Akasha export', 'Это не файл GOOD и не выгрузка Akasha')}: ${fileError}`}</p>}
      {gone > 0 && lib && (
        <p className="lib-gone">{t('Not in the last import', 'Нет в последнем импорте')}: {gone}.{' '}
          <button className="small ghost" onClick={() => save(bringBack(lib))}>{t('Bring back', 'Вернуть')}</button>{' '}
          <button className={`small ghost${dropSure ? ' danger' : ''}`} onBlur={() => setDropSure(false)} onClick={() => { if (!dropSure) { setDropSure(true); return } setDropSure(false); void save(dropGone(lib)) }}>
            {dropSure ? t(`Delete ${gone} for good?`, `Удалить ${gone} насовсем?`) : t(`Remove the missing (${gone})`, `Убрать отсутствующие (${gone})`)}</button></p>
      )}
      {enka && (
        <div className="import-dialog" role="dialog" aria-modal="true" aria-label="Enka" {...enkaBackdrop}>
          <div className="import-box">
            <h3>{t('Import by UID (Enka)', 'Импорт по UID (Enka)')}</h3>
            <p className="wiz-note">{t('The characters of your in-game showcase with "Show character details" on, with what they wear.', 'Персонажи витрины в игре с включённым «Показывать подробности», с тем, что на них надето.')}</p>
            <div className="akasha-row">
              <input inputMode="numeric" placeholder="UID" value={enka.uid} onChange={(e) => setEnka({ ...enka, uid: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && void byUid()} aria-label="UID" />
              <button disabled={enka.busy || !/^\d{9,10}$/.test(enka.uid.trim())} onClick={() => void byUid()}>{enka.busy ? t('Loading…', 'Загрузка…') : t('Import', 'Импортировать')}</button>
            </div>
            {enka.error && <p className="warn">{enka.error}</p>}
            <div className="import-actions"><span className="bar-gap" /><button className="ghost" onClick={() => setEnka(null)}>{t('Close', 'Закрыть')}</button></div>
          </div>
        </div>
      )}
      {akashaFile && lib && <AkashaPick lang={lang} x={akashaFile} onClose={() => setAkashaFile(null)} onPick={(x) => { setAkashaFile(null); setPlan(planFromAkasha(lib, x)) }} />}
      {goOpen && <GoImport lang={lang} onClose={() => setGoOpen(false)} onFile={() => { setGoOpen(false); fileRef.current?.click() }} />}
      {akasha && <AkashaImport lang={lang} onClose={() => setAkasha(false)} onFile={() => { setAkasha(false); fileRef.current?.click() }} />}
      {plan && lib && <ImportWizard lang={lang} lib={lib} plan={plan} teams={fileTeams.length + (plan.goTeams?.length ?? 0)} onClose={() => { setPlan(null); setFileTeams([]); setFileTags([]); setTwin(undefined) }}
        onApply={async (next) => { setPlan(null); if (twin) setTravelerLook(twin); setTwin(undefined); const ids = await mergeTags(fileTags); setFileTags([]); await save(ids.size ? { ...next, arts: next.arts.map((a) => (a.tags?.length ? { ...a, tags: a.tags.map((x) => ids.get(x) ?? x) } : a)) } : next); await mergeTeams([...fileTeams, ...(plan.goTeams ? teamsFromGo(next, plan.goTeams, lang) : [])]); setFileTeams([]); await saveMeta({ lastImport: Date.now() }) }} />}

      {editing && lib && <LibEditor lang={lang} lib={lib} editing={editing} onClose={() => setEditing(null)}
        onSave={async (next) => { setEditing(null); await save(next) }} onDelete={async (next) => { setEditing(null); await save(next) }} />}
      <Panel>
        {!lib && <p>{t('Loading…', 'Загрузка…')}</p>}
        {lib && kind !== 'teams' && !lib.chars.length && !lib.arts.length && (
          <div className="lib-empty">
            <p>{t('The library is empty. Two ways in: a GOOD file from Inventory Kamera, Irminsul or Genshin Optimizer (the whole account), or your Akasha profile (the characters of your showcase, with their builds). Or add things by hand.', 'Библиотека пуста. Два пути: файл GOOD из Inventory Kamera, Irminsul или Genshin Optimizer (весь аккаунт) или твой профиль Akasha (персонажи витрины со сборками). Или добавь всё вручную.')}</p>
            <div className="lib-empty-actions">
              <button onClick={() => fileRef.current?.click()}>{t('Import account (GOOD)', 'Импорт аккаунта (GOOD)')}</button>
              <button onClick={() => setAkasha(true)}>{t('From Akasha', 'Из Akasha')}</button>
              <button className="ghost" onClick={() => setEditing({ kind: 'char' })}>{t('Add a character by hand', 'Добавить персонажа вручную')}</button>
            </div>
          </div>
        )}

        {lib && kind === 'chars' && (
          <div className="lib-grid">
            {live(lib.chars).map((ch) => {
              const key = keyOf(lib, ch)
              if (!known(key)) return null
              const c = getCharacter(key)
              const b = lib.builds.find((x) => x.ingame && x.charId === ch.id)
              const w = b?.weaponId ? lib.weapons.find((x) => x.id === b.weaponId) : undefined
              const set = b && Object.values(b.arts).map((id) => lib.arts.find((a) => a.id === id)?.setKey).find(Boolean)
              return (
                <article key={ch.id} {...onCard(key, 'edit')} tabIndex={0} onClick={() => setEditing({ kind: 'char', item: ch })} onKeyDown={(e) => e.key === 'Enter' && setEditing({ kind: 'char', item: ch })}>
                  <CardBg id={key} />
                  <Tile src={imgUrl('c', key)} rarity={c.rarity} size={84} />
                  <div className="lib-main">
                    <h3><GameElement element={c.element} size={18} /> {c.name[lang]}</h3>
                    <p>{t('Lv.', 'Ур.')} {ch.level} · C{ch.constellation}</p>
                    <div className="lib-talents">
                      {(['auto', 'skill', 'burst'] as const).map((k) => <span key={k}><TalentIcon char={key} cell={k} weaponType={c.weaponType} size={24} element={c.element} />{ch.talent[k]}</span>)}
                    </div>
                  </div>
                  <div className="lib-gear">
                    {w && weapons[w.key] && <Tile src={imgUrl('w', w.key)} rarity={weapons[w.key].rarity} size={40} />}
                    {set && <span className="tile r5" style={{ width: 40, height: 40 }}><ArtifactIcon set={set} size={40} /></span>}
                  </div>
                </article>
              )
            })}
            <button className="lib-add" onClick={() => setEditing({ kind: 'char' })}><span className="plus" aria-hidden="true">+</span>{t('Add a character', 'Добавить персонажа')}</button>
          </div>
        )}

        {lib && kind === 'weapons' && (
          <div className="lib-grid">
            {live(lib.weapons).filter((w) => weapons[w.key]).sort((a, b) => weapons[b.key].rarity - weapons[a.key].rarity || b.level - a.level).map((w) => {
              const owner = ownerOf(w.id)
              return (
                <article key={w.id} {...onCard(weaponCard(w.key), 'edit')} tabIndex={0} onClick={() => setEditing({ kind: 'weapon', item: w })} onKeyDown={(e) => e.key === 'Enter' && setEditing({ kind: 'weapon', item: w })}>
                  <CardBg id={weaponCard(w.key)} />
                  <Tile src={imgUrl('w', w.key)} rarity={weapons[w.key].rarity} size={84} />
                  <div className="lib-main">
                    <h3>{weapons[w.key].name[lang]}</h3>
                    <span className={`stars r${weapons[w.key].rarity}`}>{'★'.repeat(weapons[w.key].rarity)}</span>
                    <p>{t('Lv.', 'Ур.')} {w.level} · R{w.refinement}</p>
                  </div>
                  <div className="lib-gear">{owner && known(owner) && <img className="side" src={imgUrl('s', owner)} alt="" width={36} height={36} title={getCharacter(owner).name[lang]} />}</div>
                </article>
              )
            })}
            <button className="lib-add" onClick={() => setEditing({ kind: 'weapon' })}><span className="plus" aria-hidden="true">+</span>{t('Add a weapon', 'Добавить оружие')}</button>
          </div>
        )}

        {lib && kind === 'artifacts' && <LibArts lang={lang} lib={lib} save={save} onEdit={(a) => setEditing({ kind: 'art', item: a })} onNew={() => setEditing({ kind: 'art' })}
          onOpenBuild={(b) => { setKind('builds'); setEditing({ kind: 'build', item: b }) }} />}

        {lib && kind === 'builds' && <LibBuilds lang={lang} lib={lib} onEdit={(b) => setEditing({ kind: 'build', item: b })} onNew={() => setEditing({ kind: 'build' })} onCalc={toCalc} />}

        {lib && kind === 'teams' && <LibTeams lang={lang} lib={lib} teams={savedTeams} />}
      </Panel>
    </>
  )
}
