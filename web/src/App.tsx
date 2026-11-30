import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import type { Lang, MemberInput } from './core/engine/types'
import { getCharacter } from './core/engine/registry'
import { optimiseTeam } from './core/engine/optimize'
import { PRESETS } from './core/presets'
import { recFor } from './core/recs'
import { calculate, condRows, condValue, type CalcResult } from './app/calc'
import { decodeState, defaultMember, encodeState, type AppState, type TeamState } from './app/state'
import { parseGood, type ImportedChar } from './app/importGood'
import { ENEMIES, enemyByKey, enemyWith, openWorldHp } from './app/enemies'
const SHOW_ENEMY_PICK = false
const ELE_NAME: Record<string, Record<'en' | 'ru', string>> = { pyro: { en: 'Pyro', ru: 'пиро' }, hydro: { en: 'Hydro', ru: 'гидро' }, electro: { en: 'Electro', ru: 'электро' }, cryo: { en: 'Cryo', ru: 'крио' }, anemo: { en: 'Anemo', ru: 'анемо' }, geo: { en: 'Geo', ru: 'гео' }, dendro: { en: 'Dendro', ru: 'дендро' }, physical: { en: 'Physical', ru: 'физ.' } }
import { fmtInt, fmtShort, tr } from './app/i18n'
import { Picker } from './app/Picker'
import { MemberCard, CondControl, closeUptimeMenus } from './app/MemberCard'
import { TrendChart, type Series } from './app/TrendChart'
import { RotationTimeline } from './app/RotationTimeline'
import { GcsimPanel } from './app/GcsimPanel'
import { rankWeapons, rankWeaponsGcsim, setRunAverages, setRunRotation, toCtx } from './app/calc'
import { unsupported } from './core/gcsim/config'
import { Delta, imgUrl } from './app/icons'
import { Constellation, Divider, Mark } from './app/Brand'
import { isRoute, pageFromHash, PAGES, type PageId } from './pages/nav'
import { Page } from './pages'
import { IconSelect } from './app/IconSelect'
import { Analytics } from './app/Analytics'

const ELE_COLOR: Record<string, string> = {
  pyro: '#d9573f', hydro: '#2f7fc4', electro: '#8b5bd0', cryo: '#4fa9c2', anemo: '#2f9e80', geo: '#c28a1e', dendro: '#6f9a24', physical: '#7a8396',
}
const POOL_COLORS = ['#3b4255', '#c28a1e', '#2f7fc4', '#8b5bd0', '#2f9e80', '#d9573f']

/** presets with their members, for the menu */
const presetOptions = PRESETS.map((p) => ({ id: p.id, name: p.name, keys: p.team().members.map((m) => m.key) }))

function presetTeam(id: string, lang: Lang): TeamState {
  const p = PRESETS.find((x) => x.id === id)!
  const t = p.team()
  return { name: p.name[lang], members: t.members, conds: t.conds, enemy: t.enemy }
}

function initialState(): AppState {
  const saved = isRoute(location.hash) || location.hash.length <= 1 ? sessionStorage.getItem('calc') : null
  const fromUrl = saved ? decodeState(saved) : location.hash.length > 1 && !isRoute(location.hash) ? decodeState(location.hash) : null
  const lang: Lang = fromUrl?.lang ?? (navigator.language.startsWith('ru') ? 'ru' : 'en')
  return { lang, team: fromUrl?.team ?? presetTeam('zibai-lunar', lang), pool: fromUrl?.pool ?? [] }
}

type Tab = 'dmg' | 'base' | 'dps'

export default function App() {
  const [state, setState] = useState<AppState>(initialState)
  const [picking, setPicking] = useState<number | null>(null)
  const [tab, setTab] = useState<Tab>('dmg')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  // secondary sections (hit lists, damage sources) stay closed until asked for; the choice is remembered
  const [detail, setDetail] = useState(() => localStorage.getItem('detail') === '1')
  const [descOpen, setDescOpen] = useState(false)
  const { lang, team, pool } = state

  // the section shown: "#/<id>" for the sections, the calculator's state in the hash otherwise
  const [page, setPage] = useState<PageId>(() => pageFromHash(location.hash))
  const go = (id: PageId) => { if (id !== page) { history.pushState(null, '', id === 'calc' ? `#${encodeState(state)}` : `#/${id}`); setPage(id); window.scrollTo(0, 0) } }
  useEffect(() => {
    const onHash = () => setPage(pageFromHash(location.hash))
    window.addEventListener('popstate', onHash)
    window.addEventListener('hashchange', onHash)
    return () => { window.removeEventListener('popstate', onHash); window.removeEventListener('hashchange', onHash) }
  }, [])
  useEffect(() => {
    document.documentElement.lang = lang
    const hash = `#${encodeState(state)}`
    sessionStorage.setItem('calc', hash)
    if (page === 'calc') history.replaceState(null, '', hash)
  }, [state, lang, page])

  // uptime menus are overlays: a click elsewhere, Esc or scrolling closes them
  useEffect(() => {
    const down = (e: MouseEvent) => closeUptimeMenus(e.target)
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') closeUptimeMenus() }
    const scroll = () => closeUptimeMenus()
    document.addEventListener('mousedown', down)
    document.addEventListener('keydown', key)
    window.addEventListener('scroll', scroll, true)
    window.addEventListener('resize', scroll)
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); window.removeEventListener('scroll', scroll, true); window.removeEventListener('resize', scroll) }
  }, [])

  const setTeam = useCallback((t: TeamState) => setState((s) => ({ ...s, team: t })), [])
  // bumped when a gcsim run stores this team's condition averages (they become the defaults)
  const [runTick, setRunTick] = useState(0)
  const fileRef = useRef<HTMLInputElement>(null)
  const gcsimText = useRef('')
  const [imported, setImported] = useState<{ chars: ImportedChar[]; skipped: string[]; picked: number[]; error?: string } | null>(null)
  const res: CalcResult = useMemo(() => calculate(team, lang), [team, lang, runTick]) // eslint-disable-line react-hooks/exhaustive-deps
  const poolRes = useMemo(() => pool.map((p) => calculate(p, lang)), [pool, lang])
  const conds = useMemo(() => condRows(team, lang, res.rotation), [team, lang, res.rotation, runTick]) // eslint-disable-line react-hooks/exhaustive-deps

  const setMember = (i: number, m: MemberInput) => setTeam({ ...team, members: team.members.map((x, j) => (j === i ? m : x)) })
  const pick = (key: string) => {
    if (picking === null) return
    const members = [...team.members]
    if (picking < members.length) members[picking] = defaultMember(key)
    else members.push(defaultMember(key))
    setTeam({ ...team, members, name: '' })
    setPicking(null)
  }
  const remove = (i: number) => setTeam({ ...team, members: team.members.filter((_, j) => j !== i) })
  const onCond = (key: string, v: number | boolean) => setTeam({ ...team, conds: { ...team.conds, [key]: v } })

  const optimise = () => {
    if (!res.rotation) return
    setBusy(true)
    setTimeout(() => {
      const ctx = { members: team.members, active: res.rotation!.active, conds: team.conds, enemy: team.enemy }
      // (members with their own imported artifacts keep them)
      const specs = team.members.map((m, i) => {
        const r = recFor(m.key)
        return { member: i, keys: r.subs, fixed: r.fixed, circlets: ['critRate_', 'critDMG_'] }
      }).filter((sp) => !team.members[sp.member].artifacts.real)
      const out = optimiseTeam(ctx, res.rotation!, specs)
      setTeam({ ...team, members: out.members })
      setBusy(false)
    }, 30)
  }

  const addToPool = () => setState((s) => ({ ...s, pool: [...s.pool, structuredClone({ ...team, name: '' })] }))
  const poolName = (p: TeamState, i: number) => p.name || `#${i + 1} ${p.members.map((m) => getCharacter(m.key).name[lang]).join(' / ')}`

  const share = async () => {
    await navigator.clipboard.writeText(location.href)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  const series: Series[] = useMemo(() => {
    const pick = (r: CalcResult) => (tab === 'dmg' ? r.series?.dmg : tab === 'base' ? r.series?.base : r.series?.dps)
    const out: Series[] = []
    if (res.series) out.push({ name: tr(lang, 'current'), color: POOL_COLORS[0], t: res.series.t, y: pick(res)! })
    poolRes.forEach((r, i) => r.series && out.push({ name: poolName(pool[i], i), color: POOL_COLORS[(i + 1) % POOL_COLORS.length], t: r.series.t, y: pick(r)!, dashed: true }))
    return out
  }, [res, poolRes, pool, tab, lang]) // eslint-disable-line react-hooks/exhaustive-deps

  const teamConds = conds.filter((r) => r.owner === -1)
  const perRot = res.rotation?.rotations ?? 1

  const teamSig = team.members.map((m) => m.key).join('|')
  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <Mark size={44} />
          <div>
            <h1>Nukvah</h1>
            <p>{tr(lang, 'title')}</p>
          </div>
        </div>
        <nav className="main-nav" aria-label={tr(lang, 'sections')}>
          {PAGES.map((pg) => (
            <a key={pg.id} href={pg.id === 'calc' ? '#' : `#/${pg.id}`} className={page === pg.id ? 'on' : ''} aria-current={page === pg.id ? 'page' : undefined}
              onClick={(e) => { e.preventDefault(); go(pg.id) }}>{pg.name[lang]}</a>
          ))}
        </nav>
        <div className="top-actions">
          {/* whose characters the numbers are for: a stub until the Library stores an account */}
          <div className="lang scope" role="group" aria-label={tr(lang, 'scope')} title={tr(lang, 'scopeSoon')}>
            <button disabled>{tr(lang, 'scopeMine')}</button>
            <button className="on" disabled>{tr(lang, 'scopeGeneral')}</button>
          </div>
          <div className="lang" role="group" aria-label="Language">
            {(['ru', 'en'] as const).map((l) => (
              <button key={l} className={l === lang ? 'on' : ''} onClick={() => setState((s) => ({ ...s, lang: l }))}>{l.toUpperCase()}</button>
            ))}
          </div>
        </div>
      </header>
      <Divider />
      {page !== 'calc' && <Page page={page} lang={lang} onOpenCalc={() => go('calc')} />}
      <div className="page-calc" hidden={page !== 'calc'}>
      <div className="calc-bar">
        <div className="top-actions calc-tools">
          <div className="preset-pick">
            <IconSelect
              label={tr(lang, 'presets')} searchPlaceholder={tr(lang, 'search')} value={res.preset && !team.gcsimActions ? res.preset.id : ''} empty={tr(lang, 'presets')}
              minWidth={460} maxHeight={640}
              onChange={(id) => setTeam(presetTeam(id, lang))}
              options={presetOptions.map((p) => ({
                key: p.id, label: p.name[lang],
                icon: <span className="pool-faces">{p.keys.map((k) => <img key={k} src={imgUrl('s', k)} alt="" width={28} height={28} loading="lazy" />)}</span>,
              }))}
            />
          </div>
          <button className={`ghost toggle ${detail ? 'on' : ''}`} aria-pressed={detail} title={tr(lang, 'detailHint')}
            onClick={() => { localStorage.setItem('detail', detail ? '0' : '1'); setDetail(!detail) }}>{tr(lang, 'detail')}</button>
          <button className="ghost" title={tr(lang, 'importHint')} onClick={() => fileRef.current?.click()}>{tr(lang, 'import')}</button>
          <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={async (e) => {
            const f = e.target.files?.[0]; e.target.value = ''
            if (!f) return
            try { const r = parseGood(await f.text()); setImported({ ...r, picked: r.chars.slice(0, 4).map((_, i) => i) }) }
            catch (err) { setImported({ chars: [], skipped: [], picked: [], error: (err as Error).message }) }
          }} />
          <button className="ghost" onClick={share}>{copied ? tr(lang, 'copied') : tr(lang, 'share')}</button>
        </div>
      </div>
      {imported && (
        <div className="import-dialog" role="dialog" aria-label={tr(lang, 'import')}>
          <div className="import-box">
            <h3>{tr(lang, 'importTitle')}</h3>
            {imported.error ? <p className="warn">{tr(lang, 'importError')}: {imported.error}</p> : (
              <>
                <p className="hint-line">{tr(lang, 'importPick')}</p>
                <ul className="import-list">
                  {imported.chars.map((c, i) => {
                    const on = imported.picked.includes(i)
                    return (
                      <li key={i}>
                        <label className={on ? 'on' : ''}>
                          <input type="checkbox" checked={on} disabled={!on && imported.picked.length >= 4}
                            onChange={() => setImported({ ...imported, picked: on ? imported.picked.filter((x) => x !== i) : [...imported.picked, i] })} />
                          <img src={imgUrl('s', c.member.key)} alt="" width={26} height={26} />
                          <span>{getCharacter(c.member.key).name[lang]}</span>
                          <small>{tr(lang, 'lv')} {c.member.level} · C{c.member.constellation} · {c.pieces}/5</small>
                        </label>
                      </li>
                    )
                  })}
                </ul>
                {imported.skipped.length > 0 && <p className="hint-line">{tr(lang, 'importSkipped')}: {imported.skipped.join(', ')}</p>}
              </>
            )}
            <div className="import-actions">
              {!imported.error && <button disabled={!imported.picked.length} onClick={() => { setTeam({ ...team, name: '', members: imported.picked.map((i) => imported.chars[i].member), conds: {}, gcsimActions: undefined, script: undefined, gcsimFor: undefined, windows: undefined }); setImported(null) }}>{tr(lang, 'importUse')}</button>}
              <button className="ghost" onClick={() => setImported(null)}>{tr(lang, 'cancel')}</button>
            </div>
          </div>
        </div>
      )}

      <main className="workspace">
        <div className="party" aria-label={tr(lang, 'team')}>
          {[0, 1, 2, 3].map((i) => {
            const m = team.members[i]
            if (!m) return (
              <button key={i} className="member-empty" onClick={() => setPicking(team.members.length)} disabled={i > team.members.length}>
                <span className="plus" aria-hidden="true">+</span>
                <span>{tr(lang, 'emptySlot')}</span>
              </button>
            )
            return (
              <MemberCard
                key={`${i}-${m.key}`} lang={lang} index={i} m={m} stats={res.stats[i] ?? {}}
                conds={conds} condValue={(r) => condValue(team, r)}
                share={res.sim ? res.sim.byMember[i] / res.sim.total : null} dmg={res.sim ? res.sim.byMember[i] / perRot : null}
                hits={res.hits.filter((h) => h.member === i)} detail={detail}
                onChange={(nm) => setMember(i, nm)} onCond={onCond} onRemove={() => remove(i)} onSwap={() => setPicking(i)}
                rank={(keys) => rankWeapons(team, i, keys, lang)}
                rankGcsim={unsupported(toCtx(team)).length ? undefined : (keys) => rankWeaponsGcsim(team, i, keys, gcsimText.current)}
              />
            )
          })}
        </div>

        <aside className="results">
          <div className="results-head">
            <Constellation className="stars-deco" />
            {res.sim ? (
              <>
                <div className="big">{fmtShort(res.sim.total / perRot, lang)}</div>
                <div className="big-label">{tr(lang, 'perRotation')}<br /><b>{fmtInt(res.sim.dps, lang)}</b> {tr(lang, 'dps')}</div>
              </>
            ) : <p className="empty-note">{tr(lang, 'noPreset')}</p>}
          </div>
          <div className="results-body">
            {res.sim && (
              <>
                {res.preset && (
                  <p className={`preset-desc ${descOpen ? 'open' : ''}`} onClick={() => setDescOpen(!descOpen)} title={descOpen ? undefined : tr(lang, 'showAll')}>{res.preset.description[lang]}</p>
                )}
                <div className="actions">
                  <button onClick={optimise} disabled={busy}>{busy ? tr(lang, 'optimising') : tr(lang, 'optimise')}</button>
                  <button className="ghost" onClick={addToPool}>{tr(lang, 'compare')}</button>
                </div>
                <section>
                  <h2>{tr(lang, 'byMember')}</h2>
                  <div className="breakdown">
                    {team.members.map((m, i) => {
                      const c = getCharacter(m.key)
                      const v = res.sim!.byMember[i]
                      return (
                        <div key={i} className="bar-row">
                          <img className="side" src={imgUrl('s', m.key)} alt="" width={30} height={30} />
                          <span className="bar-name">{c.name[lang]}</span>
                          <span className="bar"><span style={{ width: `${(v / res.sim!.total) * 100}%`, background: ELE_COLOR[c.element] }} /></span>
                          <span className="num">{fmtShort(v / perRot, lang)}</span>
                          <span className="num pct">{((v / res.sim!.total) * 100).toFixed(1)}%</span>
                        </div>
                      )
                    })}
                  </div>
                </section>
                <Analytics sim={res.sim} members={team.members} perRot={perRot} lang={lang} eleColor={ELE_COLOR} detail={detail} />
              </>
            )}

            {pool.length > 0 && (
              <section className="pool">
                <h2>{tr(lang, 'comparison')}</h2>
                <table>
                  <tbody>
                    {res.sim && poolRes[0]?.sim && (
                      <tr className="current-row">
                        <td><span className="swatch" style={{ background: POOL_COLORS[0] }} />{tr(lang, 'current')}</td>
                        <td className="num">{fmtShort(res.sim.total / perRot, lang)}</td>
                        <td className="num pct">{fmtInt(res.sim.dps, lang)} {tr(lang, 'dps')}</td>
                        <td className="num"><Delta value={(res.sim.total / poolRes[0].sim.total - 1) * 100} /></td>
                        <td />
                      </tr>
                    )}
                    {pool.map((p, i) => {
                      const r = poolRes[i]
                      const first = poolRes[0]?.sim?.total
                      return (
                        <tr key={i}>
                          <td>
                            <span className="swatch" style={{ background: POOL_COLORS[(i + 1) % POOL_COLORS.length] }} />
                            <span className="pool-faces">{p.members.map((m) => <img key={m.key} src={imgUrl('s', m.key)} alt="" width={24} height={24} />)}</span>
                            {poolName(p, i)}
                          </td>
                          <td className="num">{r.sim ? fmtShort(r.sim.total / r.rotation!.rotations, lang) : '–'}</td>
                          <td className="num pct">{r.sim ? `${fmtInt(r.sim.dps, lang)} ${tr(lang, 'dps')}` : ''}</td>
                          <td className="num">{r.sim && first && i > 0 ? <Delta value={(r.sim.total / first - 1) * 100} /> : ''}</td>
                          <td><button className="x dark" aria-label={tr(lang, 'removeFromPool')} title={tr(lang, 'removeFromPool')} onClick={() => setState((s) => ({ ...s, pool: s.pool.filter((_, j) => j !== i) }))}>✕</button></td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </section>
            )}

            {res.sim && <Divider ink />}
            {res.sim && (
              <section>
                <h2>{tr(lang, 'charts')}</h2>
                <div className="tabs" role="tablist">
                  {([['dmg', 'chartDmg'], ['base', 'chartBase'], ['dps', 'chartDps']] as const).map(([k, l]) => (
                    <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{tr(lang, l)}</button>
                  ))}
                </div>
                <TrendChart series={series} lang={lang} height={240} />
              </section>
            )}

            {teamConds.length > 0 && (
              <fieldset className="conds team-conds">
                <legend>{tr(lang, 'teamBuffs')}</legend>
                {teamConds.map((r) => <CondControl key={r.key} lang={lang} row={r} value={condValue(team, r)} onCond={onCond} />)}
              </fieldset>
            )}
            {/* the enemy list (app/enemies.ts) waits for its own section with sprites (Max, 2026-11-30): hidden here */}
            {SHOW_ENEMY_PICK && (<>
            <div className="enemy-pick">
              <IconSelect label={tr(lang, 'enemyPick')} searchPlaceholder={tr(lang, 'search')} value={team.enemy.kind ?? ''} empty={tr(lang, 'enemyDefault')}
                onChange={(k) => setTeam({ ...team, enemy: enemyWith(team.enemy, enemyByKey(k)) })}
                options={[{ key: '', label: tr(lang, 'enemyDefault') }, ...ENEMIES.map((e) => ({ key: e.gcsim, label: e.name[lang], tag: Object.entries(e.res).filter(([, v]) => v !== 0.1).map(([el, v]) => `${Math.round(v * 100)}% ${ELE_NAME[el]?.[lang] ?? el}`).join(', ') || undefined }))]} />
              {team.enemy.resBy && <span className="hint-line">{Object.entries(team.enemy.resBy).map(([el, v]) => `${ELE_NAME[el]?.[lang] ?? el}: ${Math.round((v as number) * 100)}%`).join(' · ')}</span>}
              {enemyByKey(team.enemy.kind) && <button className="small ghost" title={tr(lang, 'openWorldHpHint')} onClick={() => setTeam({ ...team, enemy: { ...team.enemy, hp: Math.round(openWorldHp(enemyByKey(team.enemy.kind)!, team.enemy.level)) } })}>{tr(lang, 'openWorldHp', { hp: fmtInt(openWorldHp(enemyByKey(team.enemy.kind)!, team.enemy.level), lang) })}</button>}
            </div>
            </>)}
            <div className="enemy-hp">
              <label title={tr(lang, 'enemyLevel')}><span>{tr(lang, 'enemyLevel')}</span>
                <input type="number" min={1} max={120} value={team.enemy.level} onChange={(e) => { const v = Math.round(+e.target.value); if (v >= 1 && v <= 120) setTeam({ ...team, enemy: { ...team.enemy, level: v } }) }} style={{ width: 64 }} /></label>
              <label title={tr(lang, 'enemyCountHint')}><span>{tr(lang, 'enemyCount')}</span>
                <input type="number" min={1} max={5} value={team.enemy.count ?? 1} onChange={(e) => { const v = Math.round(+e.target.value); if (v >= 1 && v <= 5) setTeam({ ...team, enemy: { ...team.enemy, count: v > 1 ? v : undefined } }) }} style={{ width: 52 }} /></label>
              <label title={tr(lang, 'enemyResHint')}><span>{tr(lang, 'enemyRes')}</span>
                <input type="number" min={-100} max={100} step={5} value={Math.round(team.enemy.res * 100)} onChange={(e) => { const v = +e.target.value; if (Number.isFinite(v)) setTeam({ ...team, enemy: { ...team.enemy, res: v / 100, resBy: undefined, kind: undefined } }) }} style={{ width: 64 }} />%</label>
            </div>
            <label className="enemy-hp" title={tr(lang, 'enemyHpHint')}>
              <span>{tr(lang, 'enemyHp')}</span>
              <input type="number" min={0} step={100000} placeholder="—" value={team.enemy.hp ?? ''}
                onChange={(e) => { const v = +e.target.value; setTeam({ ...team, enemy: { ...team.enemy, hp: v > 0 ? v : undefined } }) }} />
              {team.enemy.hp && res.sim && (res.rotation?.killedAt !== undefined
                ? <b>{tr(lang, 'killedIn', { s: (Math.round(res.rotation.killedAt * 10) / 10).toLocaleString(lang) })}</b>
                : <b>{tr(lang, 'notKilled', { p: Math.max(0, Math.round((1 - res.sim.total / team.enemy.hp) * 100)) })}</b>)}
            </label>
            <p className="foot">{tr(lang, 'enemy', { lvl: team.enemy.level, res: Math.round(team.enemy.res * 100) })}. {tr(lang, 'sources')} {tr(lang, 'artCredit')}</p>
          </div>
        </aside>
      </main>
      {res.rotation && res.sim && <Divider />}

      {res.rotation && res.sim && (
        <RotationTimeline team={{ members: team.members, active: res.rotation.active, conds: team.conds, enemy: team.enemy }}
          rotation={res.rotation} sim={res.sim} conds={conds} lang={lang} eleColor={ELE_COLOR} windows={res.windows} moved={team.windows}
          onMove={(k, ws) => setState((s) => { const w = { ...(s.team.windows ?? {}) }; if (ws) w[k] = ws; else delete w[k]; return { ...s, team: { ...s.team, windows: w } } })} />
      )}

      {team.members.length > 0 && <GcsimPanel key={teamSig} onAverages={(a) => { setRunAverages(team, a); setRunTick((n) => n + 1) }} onRotation={(rot, win) => { setRunRotation(team, rot, win); setRunTick((n) => n + 1) }} onText={(sc) => { gcsimText.current = sc }} ctx={toCtx(team)} lang={lang} eleColor={ELE_COLOR} presetScript={res.preset?.script} timeline={res.preset?.timeline}
        actions={team.gcsimFor === teamSig ? team.gcsimActions : undefined} script={team.gcsimFor === teamSig ? team.script : undefined}
        onActions={(a) => setState((s) => ({ ...s, team: { ...s.team, gcsimActions: a, gcsimFor: teamSig, script: s.team.gcsimFor === teamSig ? s.team.script : undefined } }))}
        onScript={(sc) => setState((s) => ({ ...s, team: { ...s.team, script: sc, gcsimFor: teamSig, gcsimActions: s.team.gcsimFor === teamSig ? s.team.gcsimActions : undefined } }))} />}

      </div>

      {picking !== null && (
        <Picker lang={lang} taken={team.members.map((m) => m.key)} onPick={pick} onClose={() => setPicking(null)} />
      )}
    </div>
  )
}
