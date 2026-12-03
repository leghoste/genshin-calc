// Allogenes, "My teams": the teams saved on this device (the calculator's "Save team", app/savedTeams.ts), each opened
// in the calculator as a whole or in Alchemy as one character with the others as ally modifiers. A new team can be put
// together here from the player's builds.
import { PickExtras, PickRoles, richPick } from '../app/PickTile'
import { useEffect, useMemo, useState } from 'react'
import type { Lang, MemberInput } from '../core/engine/types'
import { getCharacter } from '../core/engine/registry'
import type { Build, Library as Lib } from '../core/library/types'
import { buildToMember } from '../core/library/build'
import { DEFAULT_ENEMY, decodeState, defaultMember, encodeState, fixTeam, type TeamState } from '../app/state'
import { removeTeam, renameTeam, saveTeam, teamNamed, type SavedTeam } from '../app/savedTeams'
import { fromTeam, saveAlchemy } from '../app/alchemy'
import { useBackdropClose } from '../app/backdrop'
import { dropDraft, useDraft } from '../app/drafts'
import { GameElement, imgUrl, Tile } from '../app/icons'
import { CardBg, cardTone, toneStyle } from '../app/namecards'
import weaponsJson from '../data/weapons.json'
import { EleFilter, matches, remember, remembered, SearchBox, SortSelect, type SortOption } from './LibTools'
import { buildTitle } from './LibBuilds'

const weapons = weaponsJson as unknown as Record<string, { name: Record<Lang, string>; rarity: number }>
const known = (k: string) => { try { getCharacter(k); return true } catch { return false } }
/** a build's line under its character's name: its own name, or "as in the game" */
const buildSub = (b: Build, lang: Lang) => b.name || (b.ingame ? (lang === 'ru' ? 'как в игре' : 'as in the game') : '')

type SortKey = 'date' | 'name'

/** the team in the calculator: the comparison pool kept this session stays */
function openInCalc(x: SavedTeam, lang: Lang) {
  const kept = sessionStorage.getItem('calcHash')
  const s0 = kept ? decodeState(kept) : null
  const next = encodeState({ lang: s0?.lang ?? lang, team: structuredClone(x.team), pool: s0?.pool ?? [] })
  sessionStorage.setItem('calcHash', next)
  location.hash = `#${next}`
}

/** member i in Alchemy, the others as ally modifiers, with the team's enemy and condition choices */
function openInAlchemy(x: SavedTeam, i: number) {
  const team = fixTeam(x.team)
  saveAlchemy(fromTeam(team.members, i, team.enemy, team.conds))
  location.hash = '#/alchemy'
}

export function LibTeams({ lang, lib, teams }: { lang: Lang; lib: Lib; teams: SavedTeam[] }) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<SortKey>(() => remembered('teams.sort', 'date'))
  const [down, setDown] = useState<boolean>(() => remembered('teams.down', true))
  const [making, setMaking] = useState(false)
  const options: SortOption<SortKey>[] = [{ key: 'date', label: t('By date', 'По дате') }, { key: 'name', label: t('By name', 'По названию') }]
  const builds = lib.builds.filter((b) => known(b.charKey))

  const shown = useMemo(() => {
    const cmp = (a: SavedTeam, b: SavedTeam) => (sort === 'date' ? a.updatedAt - b.updatedAt : 0) || a.name.localeCompare(b.name, lang)
    return teams
      .filter((x) => matches(q, [x.name, ...x.team.members.filter((m) => known(m.key)).flatMap((m) => { const c = getCharacter(m.key); return [c.name.en, c.name.ru] })]))
      .sort((a, b) => (down ? -cmp(a, b) : cmp(a, b)))
  }, [teams, q, sort, down, lang])

  return (
    <>
      <div className="lib-tools">
        <SearchBox value={q} onChange={setQ} placeholder={t('Team or character', 'Отряд или персонаж')} />
        <span className="bar-gap" />
        <SortSelect lang={lang} options={options} value={sort} down={down}
          onChange={(k) => { const d = k === 'date'; setSort(k); setDown(d); remember('teams.sort', k); remember('teams.down', d) }}
          onDown={(d) => { setDown(d); remember('teams.down', d) }} />
      </div>
      {!teams.length && <p className="lib-none">{t('Teams saved in the calculator with "Save team" land here. A team can also be put together from your builds.', 'Сюда попадают отряды, сохранённые в калькуляторе кнопкой «Сохранить отряд». Отряд можно собрать и из своих сборок.')}</p>}
      {!shown.length && teams.length > 0 && <p className="lib-none">{t('Nothing found', 'Ничего не нашлось')}</p>}
      <ul className="team-list">
        {shown.map((x) => <TeamCard key={x.id} x={x} lang={lang} lib={lib} />)}
        <li className="team-add"><button className="lib-add" disabled={!builds.length} onClick={() => setMaking(true)}><span className="plus" aria-hidden="true">+</span>{t('New team from my builds', 'Новый отряд из моих сборок')}</button></li>
      </ul>
      {making && <NewTeam lang={lang} lib={lib} builds={builds} teams={teams} onClose={() => setMaking(false)} />}
    </>
  )
}

function TeamCard({ x, lang, lib }: { x: SavedTeam; lang: Lang; lib: Lib }) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const members = x.team.members.filter((m) => known(m.key))
  const lead = members[0]?.key
  const [naming, setNaming] = useState<string | null>(null)
  const [taken, setTaken] = useState(false)
  // "To Alchemy": the portraits become the choice of the character, the others go along as modifiers
  const [choosing, setChoosing] = useState(false)
  const [sure, setSure] = useState(false)
  useEffect(() => { if (!sure) return; const id = setTimeout(() => setSure(false), 3000); return () => clearTimeout(id) }, [sure])
  useEffect(() => {
    if (!choosing) return
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setChoosing(false) }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [choosing])

  const commit = () => {
    if (naming === null) return
    if (naming.trim() === x.name) { setNaming(null); return }
    if (renameTeam(x.id, naming)) { setNaming(null); setTaken(false) } else setTaken(true)
  }
  const toAlchemy = () => (members.length === 1 ? openInAlchemy(x, 0) : setChoosing(!choosing))

  return (
    <li className={`team-card ${cardTone(lead) ? 'on-card' : ''} ${choosing ? 'choosing' : ''}`} style={toneStyle(lead)}>
      <CardBg id={lead} />
      <div className="team-head">
        {naming === null ? (
          <h3>
            <span className="team-name-text">{x.name}</span>
            <button className="team-rename" aria-label={t('Rename', 'Переименовать')} title={t('Rename', 'Переименовать')} onClick={() => { setNaming(x.name); setTaken(false) }}>✎</button>
          </h3>
        ) : (
          <form className="team-name" onSubmit={(e) => { e.preventDefault(); commit() }}>
            <input type="text" autoFocus value={naming} maxLength={60} aria-label={t('Team name', 'Название отряда')} aria-invalid={taken}
              onChange={(e) => { setNaming(e.target.value); setTaken(false) }} onKeyDown={(e) => { if (e.key === 'Escape') setNaming(null) }} />
            <button type="submit" disabled={!naming.trim()}>{t('Save', 'Сохранить')}</button>
            <button type="button" className="ghost" onClick={() => setNaming(null)}>{t('Cancel', 'Отмена')}</button>
            {taken && <span className="team-taken">{t('This name is taken', 'Это имя уже занято')}</span>}
          </form>
        )}
      </div>
      <div className="team-faces" role={choosing ? 'group' : undefined} aria-label={choosing ? t('Character for Alchemy', 'Персонаж для алхимии') : undefined}>
        {members.map((m, i) => {
          const face = <Face m={m} lang={lang} lib={lib} />
          return choosing
            ? <button key={`${m.key}${i}`} className="team-face pick" title={getCharacter(m.key).name[lang]} onClick={() => openInAlchemy(x, i)}>{face}</button>
            : <div key={`${m.key}${i}`} className="team-face">{face}</div>
        })}
      </div>
      <div className="team-actions">
        <button className="ghost" onClick={() => openInCalc(x, lang)}>{t('To the calculator', 'В калькулятор')}</button>
        <button className={`ghost ${choosing ? 'on' : ''}`} aria-pressed={members.length > 1 ? choosing : undefined} onClick={toAlchemy}>
          {choosing ? t('Whom to count?', 'Кого считать?') : t('To Alchemy', 'В алхимию')}
        </button>
        <button className={`ghost team-del ${sure ? 'sure' : ''}`} onClick={() => (sure ? removeTeam(x.id) : setSure(true))}>{sure ? t('Delete?', 'Удалить?') : '✕'}</button>
      </div>
    </li>
  )
}

/** a member's portrait with the element, the constellation, the weapon and its refinement; a gold rim when its stats
 * come from one of the player's builds */
function Face({ m, lang, lib }: { m: MemberInput; lang: Lang; lib: Lib }) {
  const c = getCharacter(m.key)
  const w = weapons[m.weapon.key]
  const b = m.buildId ? lib.builds.find((x) => x.id === m.buildId) : undefined
  return (
    <>
      <span className={`tile-face ${b ? 'mine' : ''}`} title={b ? `${lang === 'ru' ? 'Сборка' : 'Build'}: ${buildTitle(b, lang)}` : undefined}>
        <Tile src={imgUrl('c', m.key)} rarity={c.rarity} size={64} />
        <i className="l"><GameElement element={c.element} size={16} /></i>
      </span>
      <span className="team-face-name">{c.name[lang]}</span>
      <span className="team-face-gear">
        {w && <Tile src={imgUrl('w', m.weapon.key)} rarity={w.rarity} size={22} />}
        <span>C{m.constellation}{w ? ` · R${m.weapon.refinement}` : ''}</span>
      </span>
    </>
  )
}

/** up to four of the player's builds, one per character, saved as a team under a name */
function NewTeam({ lang, lib, builds, teams, onClose }: { lang: Lang; lib: Lib; builds: Build[]; teams: SavedTeam[]; onClose: () => void }) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  // a click well outside or Esc closes the window and keeps the picked builds and the name for next time (app/drafts.ts);
  // Cancel and Save throw them away
  const [kept, setPicked] = useDraft<Build[]>('team:new', 'picked', [])
  const picked = kept.flatMap((b) => builds.find((x) => x.id === b.id) ?? [])
  const [q, setQ] = useState('')
  const [ele, setEle] = useState<string | null>(null)
  const [name, setName] = useDraft('team:new', 'name', '')
  const cancel = () => { dropDraft('team:new'); onClose() }
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [onClose])
  const backdrop = useBackdropClose(onClose)
  const auto = picked.map((b) => getCharacter(b.charKey).name[lang]).join(' / ')
  const finalName = name.trim() || auto
  const over = !!finalName && !!teamNamed(teams, finalName)
  // the same character twice cannot stand in one team: a build of a character already there takes its place
  const toggle = (b: Build) => setPicked(picked.some((x) => x.id === b.id) ? picked.filter((x) => x.id !== b.id)
    : picked.some((x) => x.charKey === b.charKey) ? picked.map((x) => (x.charKey === b.charKey ? b : x))
      : picked.length < 4 ? [...picked, b] : picked)
  const list = builds.filter((b) => { const c = getCharacter(b.charKey); return (!ele || c.element === ele) && matches(q, [b.name, c.name.en, c.name.ru]) })
    .sort((a, b) => getCharacter(a.charKey).name[lang].localeCompare(getCharacter(b.charKey).name[lang], lang) || Number(!!b.ingame) - Number(!!a.ingame))
  const save = () => {
    const members = picked.flatMap((b): MemberInput[] => { const s = buildToMember(b, lib, defaultMember(b.charKey).weapon); return s ? [{ ...s.member, buildId: b.id, buildRev: b.rev }] : [] })
    if (!members.length) return
    const team: TeamState = { name: finalName, members, conds: {}, enemy: DEFAULT_ENEMY }
    saveTeam(finalName, team)
    cancel()
  }
  return (
    <div className="import-dialog" role="dialog" aria-modal="true" aria-label={t('New team', 'Новый отряд')} {...backdrop}>
      <div className="import-box lib-editor team-new">
        <h3>{t('New team', 'Новый отряд')}</h3>
        <div className="team-new-slots">
          {[0, 1, 2, 3].map((i) => {
            const b = picked[i]
            if (!b) return <span key={i} className="team-new-slot empty">{i + 1}</span>
            const c = getCharacter(b.charKey)
            return (
              <button key={b.id} type="button" className="team-new-slot" title={t('Take out', 'Убрать')} onClick={() => toggle(b)}>
                <Tile src={imgUrl('c', b.charKey)} rarity={c.rarity} size={64} />
                <span className="team-new-slot-name">{c.name[lang]}<small>{buildSub(b, lang)}</small></span>
              </button>
            )
          })}
        </div>
        <div className="le-bar">
          <SearchBox value={q} onChange={setQ} placeholder={t('Build or character', 'Сборка или персонаж')} />
          <EleFilter lang={lang} value={ele} onChange={setEle} />
        </div>
        <div className="picker-grid le-grid">
          {list.map((b) => {
            const c = getCharacter(b.charKey)
            const at = picked.findIndex((x) => x.id === b.id)
            const full = at < 0 && picked.length >= 4 && !picked.some((x) => x.charKey === b.charKey)
            return (
              <button key={b.id} type="button" className={`${richPick(c.element, c.rarity)} ${at >= 0 ? 'on' : ''}`} aria-pressed={at >= 0} disabled={full} title={buildTitle(b, lang)} onClick={() => toggle(b)}>
                <span className="pick-art">
                  <img src={imgUrl('c', b.charKey)} alt="" loading="lazy" decoding="async" draggable={false} />
                  <span className="pick-ele"><GameElement element={c.element} size={20} /></span>
                  <PickExtras weaponType={c.weaponType} rarity={c.rarity} />
                  {at >= 0 && <span className="pick-flag" aria-hidden="true">{at + 1}</span>}
                </span>
                <span className="pick-name">{c.name[lang]}<small className="pick-build">{buildSub(b, lang)}</small></span>
                <PickRoles id={c.key} lang={lang} />
              </button>
            )
          })}
          {!list.length && <p className="empty-note">{t('Nothing found', 'Ничего не нашлось')}</p>}
        </div>
        <div className="import-actions">
          <input type="text" className="team-new-name" value={name} maxLength={60} placeholder={auto || t('Team name', 'Название отряда')} aria-label={t('Team name', 'Название отряда')}
            onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && picked.length) save() }} />
          <span className="bar-gap" />
          <button className="ghost" onClick={cancel}>{t('Cancel', 'Отмена')}</button>
          <button disabled={!picked.length} onClick={save}>{over ? t('Save over the old one', 'Сохранить поверх') : t('Save', 'Сохранить')}</button>
        </div>
      </div>
    </div>
  )
}
