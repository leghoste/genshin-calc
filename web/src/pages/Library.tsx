// Library "Allogenes": the player's own characters, weapons, artifacts and builds, kept on this device (IndexedDB,
// core/library). Filled by GOOD import (with the update wizard), saved back as a GOOD file.
import { useEffect, useRef, useState } from 'react'
import { useBackdropClose } from '../app/backdrop'
import type { Lang } from '../core/engine/types'
import { getCharacter } from '../core/engine/registry'
import { dropGone, siteKey, toGood, type Good, type ImportPlan } from '../core/library/good'
import { mergeTeams, teamsForFile, useSavedTeams } from '../app/savedTeams'
import { SLOTS, type Build, type LibArt, type Library as Lib } from '../core/library/types'
import { saveMeta } from '../core/library/store'
import weaponsJson from '../data/weapons.json'
import setsJson from '../data/artifactSets.json'
import { ArtifactIcon, GameElement, imgUrl, setTravelerLook, TalentIcon, Tile, type TravelerLook } from '../app/icons'
import { fmtStat, STAT_LABEL } from '../app/i18n'
import { buildToMember } from '../core/library/build'
import { screenOf } from '../core/engine/screen'
import { defaultMember } from '../app/state'
import { useLibrary } from '../app/useLibrary'
import { CardBg, cardTone, toneStyle, weaponCard } from '../app/namecards'
import { ImportWizard, planFromAkasha, planFromText } from '../app/ImportWizard'
import { PageHead, Panel, Tabs } from './parts'
import { LibEditor, type Editing } from './LibEditor'
import { AkashaImport, AkashaPick } from '../app/AkashaImport'
import { readAkasha, type AkashaExport } from '../core/library/akasha'
import { ENKA_PROXY, enkaToGood, fetchEnka } from '../core/library/enka'
import { planImport } from '../core/library/good'

type Kind = 'chars' | 'weapons' | 'artifacts' | 'builds'
const weapons = weaponsJson as unknown as Record<string, { name: Record<Lang, string>; rarity: number }>
const sets = setsJson as unknown as Record<string, { name: Record<Lang, string> }>
const SLOT_NAME: Record<string, Record<Lang, string>> = {
  flower: { en: 'Flower', ru: 'Цветок' }, plume: { en: 'Plume', ru: 'Перо' }, sands: { en: 'Sands', ru: 'Часы' }, goblet: { en: 'Goblet', ru: 'Кубок' }, circlet: { en: 'Circlet', ru: 'Корона' },
}
const known = (k: string) => { try { getCharacter(k); return true } catch { return false } }
/** the site key of a library character (the Traveler: the element of their newest build, else Anemo) */
const keyOf = (lib: Lib, c: Lib['chars'][number]) => (c.key === 'Traveler' ? lib.builds.find((b) => b.charId === c.id)?.charKey ?? siteKey(c) : c.key)
/** a card that lies on a namecard: its class and its frame's tone */
const onCard = (id?: string, extra = '') => ({ className: `lib-card ${extra} ${cardTone(id) ? 'on-card' : ''}`, style: toneStyle(id) })
const fmtSub = (k: string, v: number) => (k.endsWith('_') ? `${v.toFixed(1)}%` : `${Math.round(v)}`)

export function Library({ lang, onOpenCalc }: { lang: Lang; onOpenCalc: () => void }) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const { lib, error, save } = useLibrary()
  const savedTeams = useSavedTeams()
  const [fileTeams, setFileTeams] = useState<unknown[]>([])
  const [kind, setKind] = useState<Kind>('chars')
  const [plan, setPlan] = useState<ImportPlan | null>(null)
  // the twin an Enka showcase shows: the site's look follows it once that import is applied
  const [twin, setTwin] = useState<TravelerLook | undefined>()
  const [fileError, setFileError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [editing, setEditing] = useState<Editing | null>(null)
  const [akasha, setAkasha] = useState(false)
  // an Akasha export waiting for the player to choose its builds
  const [akashaFile, setAkashaFile] = useState<AkashaExport | null>(null)
  // the Akasha bookmarklet opens this page and hands its builds over by postMessage (no file to find): only from
  // akasha.cv, only an export in this site's format; the answer tells the bookmarklet to stop resending
  useEffect(() => {
    const on = (e: MessageEvent) => {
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
  const enkaBackdrop = useBackdropClose(() => { if (!enka?.busy) setEnka(null) })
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
    const blob = new Blob([JSON.stringify(toGood(lib, await teamsForFile()), null, 1)], { type: 'application/json' })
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
        ]} />
        <span className="bar-gap" />
        <button disabled={!lib} title={t('A GOOD file: Genshin Optimizer, Inventory Kamera, Irminsul...', 'Файл GOOD: Genshin Optimizer, Inventory Kamera, Irminsul и др.')} onClick={() => fileRef.current?.click()}>{t('Import account (GOOD)', 'Импорт аккаунта (GOOD)')}</button>
        {ENKA_PROXY && <button className="ghost on-dark" disabled={!lib} title={t('Your in-game showcase (up to 12 characters with their gear), through Enka', 'Витрина из игры (до 12 персонажей с экипировкой), через Enka')} onClick={() => setEnka({ uid: localStorage.getItem('akashaUid') ?? '', busy: false })}>{t('By UID (Enka)', 'По UID (Enka)')}</button>}
        <button className="ghost on-dark" disabled={!lib} title={t('Your showcased characters with their builds, from akasha.cv', 'Персонажи из витрины со сборками, с akasha.cv')} onClick={() => setAkasha(true)}>{t('From Akasha', 'Из Akasha')}</button>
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
              const tm = (JSON.parse(text) as Good).nukvah?.teams
              setFileTeams(Array.isArray(tm) ? tm : [])
            }
          } catch (err) { setFileError((err as Error).message) }
        }} />
        <button className="ghost on-dark" disabled={!lib || (!lib.chars.length && !savedTeams.length)} onClick={exportFile}>{t('Export', 'Экспорт')}</button>
      </div>
      {(error || fileError) && <p className="warn">{error ?? `${t('Not a GOOD file or an Akasha export', 'Это не файл GOOD и не выгрузка Akasha')}: ${fileError}`}</p>}
      {gone > 0 && lib && (
        <p className="lib-gone">{t('Not in the last import', 'Нет в последнем импорте')}: {gone}.{' '}
          <button className="small ghost" onClick={() => save(dropGone(lib))}>{t(`Remove the missing (${gone})`, `Убрать отсутствующие (${gone})`)}</button></p>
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
      {akasha && <AkashaImport lang={lang} onClose={() => setAkasha(false)} onFile={() => { setAkasha(false); fileRef.current?.click() }} />}
      {plan && lib && <ImportWizard lang={lang} lib={lib} plan={plan} teams={fileTeams.length} onClose={() => { setPlan(null); setFileTeams([]); setTwin(undefined) }}
        onApply={async (next) => { setPlan(null); if (twin) setTravelerLook(twin); setTwin(undefined); await save(next); await mergeTeams(fileTeams); setFileTeams([]); await saveMeta({ lastImport: Date.now() }) }} />}

      {editing && lib && <LibEditor lang={lang} lib={lib} editing={editing} onClose={() => setEditing(null)}
        onSave={async (next) => { setEditing(null); await save(next) }} onDelete={async (next) => { setEditing(null); await save(next) }} />}
      <Panel>
        {!lib && <p>{t('Loading…', 'Загрузка…')}</p>}
        {lib && !lib.chars.length && !lib.arts.length && (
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

        {lib && kind === 'artifacts' && (
          <div className="lib-grid art">
            {live(lib.arts).sort((a, b) => b.rarity - a.rarity || b.level - a.level || SLOTS.indexOf(a.slotKey) - SLOTS.indexOf(b.slotKey)).slice(0, 400).map((a: LibArt) => {
              const owner = ownerOf(a.id)
              return (
                <article key={a.id} className="lib-card art edit" tabIndex={0} onClick={() => setEditing({ kind: 'art', item: a })} onKeyDown={(e) => e.key === 'Enter' && setEditing({ kind: 'art', item: a })}>
                  <span className={`tile r${a.rarity}`} style={{ width: 64, height: 64 }}><ArtifactIcon set={a.setKey} slot={a.slotKey} size={64} /></span>
                  <div className="lib-main">
                    <h3>{SLOT_NAME[a.slotKey][lang]} <small>+{a.level}</small></h3>
                    <p>{sets[a.setKey]?.name[lang] ?? a.setKey}</p>
                    <p className="main-stat">{STAT_LABEL[a.mainStatKey]?.[lang] ?? a.mainStatKey}</p>
                    <ul className="lib-subs">{a.substats.map((s) => <li key={s.key}>{STAT_LABEL[s.key]?.[lang] ?? s.key} <b>+{fmtSub(s.key, s.value)}</b></li>)}</ul>
                  </div>
                  <div className="lib-gear">{owner && known(owner) && <img className="side" src={imgUrl('s', owner)} alt="" width={30} height={30} />}</div>
                </article>
              )
            })}
            <button className="lib-add" onClick={() => setEditing({ kind: 'art' })}><span className="plus" aria-hidden="true">+</span>{t('Add an artifact', 'Добавить артефакт')}</button>
          </div>
        )}

        {lib && kind === 'builds' && (
          <ul className="build-list">
            {lib.builds.filter((b) => known(b.charKey)).map((b) => {
              const c = getCharacter(b.charKey)
              const w = b.weaponId ? lib.weapons.find((x) => x.id === b.weaponId) : undefined
              const n = Object.values(b.arts).filter(Boolean).length
              return (
                <li key={b.id} {...onCard(b.charKey)}>
                  <CardBg id={b.charKey} />
                  <Tile src={imgUrl('c', b.charKey)} rarity={c.rarity} size={64} />
                  <div className="lib-main">
                    <h3>{b.name || (b.ingame ? `${c.name[lang]}: ${t('as in the game', 'как в игре')}` : c.name[lang])}</h3>
                    <p>{w && weapons[w.key] ? `${weapons[w.key].name[lang]} R${w.refinement}` : t('no weapon', 'без оружия')} · {n}/5 {t('artifacts', 'арт.')}</p>
                    <BuildStats lib={lib} b={b} lang={lang} />
                    <div className="build-gear">
                      {w && weapons[w.key] && <Tile src={imgUrl('w', w.key)} rarity={weapons[w.key].rarity} size={34} />}
                      {SLOTS.map((s) => { const a = lib.arts.find((x) => x.id === b.arts[s]); return a ? <span key={s} className={`tile r${a.rarity}`} style={{ width: 34, height: 34 }} title={sets[a.setKey]?.name[lang]}><ArtifactIcon set={a.setKey} slot={s} size={34} /></span> : <span key={s} className="tile none" style={{ width: 34, height: 34 }} /> })}
                    </div>
                  </div>
                  <button className="ghost" onClick={() => setEditing({ kind: 'build', item: b })}>{t('Edit', 'Изменить')}</button>
                  <button className="ghost" onClick={() => toCalc(b)}>{t('To the calculator', 'В калькулятор')}</button>
                </li>
              )
            })}
            <li><button className="lib-add" disabled={!lib.chars.length} onClick={() => setEditing({ kind: 'build' })}><span className="plus" aria-hidden="true">+</span>{t('New build', 'Новая сборка')}</button></li>
          </ul>
        )}
      </Panel>
    </>
  )
}

/** a build's character screen (the stats the game shows, without the team): HP, ATK, DEF, EM, CRIT, ER, own DMG% */
function BuildStats({ lib, b, lang }: { lib: Lib; b: Build; lang: Lang }) {
  const s = buildToMember(b, lib, defaultMember(b.charKey).weapon)
  if (!s) return null
  const sc = screenOf(s.member)
  const own = `${getCharacter(b.charKey).element}_dmg_`
  const keys = ['hp', 'atk', 'def', 'eleMas', 'critRate_', 'critDMG_', 'enerRech_', own]
  return (
    <dl className="build-stats">
      {keys.filter((k) => (sc[k] ?? 0) > 0).map((k) => <div key={k}><dt>{STAT_SHORT[k]?.[lang] ?? STAT_LABEL[k]?.[lang] ?? k}</dt><dd>{fmtStat(k, sc[k] ?? 0, lang)}</dd></div>)}
    </dl>
  )
}
const STAT_SHORT: Record<string, Record<Lang, string>> = {
  hp: { en: 'HP', ru: 'HP' }, atk: { en: 'ATK', ru: 'Атк' }, def: { en: 'DEF', ru: 'Защ' }, eleMas: { en: 'EM', ru: 'МС' },
  critRate_: { en: 'CR', ru: 'КШ' }, critDMG_: { en: 'CD', ru: 'КУ' }, enerRech_: { en: 'ER', ru: 'ВЭ' },
}
