// The build optimizer's window (concept doc, "UI-поток"): whom to dress, the goal, the limits and the pool on the left;
// the found builds on the right, the chosen one with its pieces, stats, gain and why. The search runs in workers
// (core/optimizer/run.ts); nothing changes in the calculator or the library until "Apply" or "Save".
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { Lang, MemberInput } from '../core/engine/types'
import { getCharacter } from '../core/engine/registry'
import { computeTeamStats } from '../core/engine/aggregate'
import { SLOTS, type Build, type LibArt, type Library } from '../core/library/types'
import { runJob, type RunFinal, type RunHandle, type RunProgress } from '../core/optimizer/run'
import type { Build as Found } from '../core/optimizer/search'
import { rollValues } from '../core/optimizer/search'
import { scenarioOf, withWeapon } from '../core/optimizer/job'
import { getWeapon } from '../core/engine/registry'
import { recFor } from '../core/recs'
import setsJson from '../data/artifactSets.json'
import { ArtifactIcon, GameElement, imgUrl, StatIcon, Tile } from './icons'
import { fmtInt, fmtShort, fmtStat, STAT_LABEL } from './i18n'
import { useBackdropClose } from './backdrop'
import { buildFrom, buildsWith, loadSettings, memberWith, prepareJob, saveSettings, teammatePieces, type Fixed, type OptSettings, type Prepared } from './optimizer'
import type { TeamState } from './state'
import { useArtTags } from './artTags'
import { optimizeTeam, type TeamFinal, type TeamProgress } from './optimizeTeam'
import { useNarrow } from './narrow'
import { Sheet } from './Sheet'
import './optimizer.css'

const SETS = setsJson as unknown as Record<string, { name: Record<Lang, string>; setNum: number[]; rarities: number[] }>
const MAIN_CHOICES: Record<'sands' | 'goblet' | 'circlet', string[]> = {
  sands: ['atk_', 'hp_', 'def_', 'eleMas', 'enerRech_'],
  goblet: ['pyro_dmg_', 'hydro_dmg_', 'electro_dmg_', 'cryo_dmg_', 'anemo_dmg_', 'geo_dmg_', 'dendro_dmg_', 'physical_dmg_', 'atk_', 'hp_', 'def_', 'eleMas'],
  circlet: ['critRate_', 'critDMG_', 'atk_', 'hp_', 'def_', 'eleMas', 'heal_'],
}
const ALL = -1
const rarityOf = (k: string) => (getWeapon(k) as unknown as { rarity?: number }).rarity ?? 4
const SHOWN = ['hp', 'atk', 'def', 'eleMas', 'enerRech_', 'critRate_', 'critDMG_']
/** builds within this share of the best are equal for the engine's accuracy (concept doc: 1%) */
const EQUAL = 0.01

type Phase = { k: 'idle' } | { k: 'running'; prep: Prepared; p?: RunProgress } | { k: 'done'; prep: Prepared; f: RunFinal } | { k: 'error'; msg: string }

export function OptimizerDialog({ lang, team, fixed, member: first, lib, saveLib, onApply, onApplyAll, onClose }: {
  lang: Lang
  /** the calculator's team (its rotation, as simulated there) */
  team?: TeamState
  /** or a scenario the page made itself (Alchemy: one hit of its character) */
  fixed?: Fixed & { label: string }
  member: number
  lib: Library
  saveLib: (l: Library) => Promise<void>
  /** the member wearing the chosen build goes into the calculator's slot */
  onApply: (i: number, m: MemberInput) => void
  /** the whole team's builds at once (null: a member keeps its own) */
  onApplyAll?: (ms: (MemberInput | null)[]) => void
  onClose: () => void
}) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const backdrop = useBackdropClose(onClose)
  const [i, setI] = useState(first)
  const [s, setS0] = useState<OptSettings>(loadSettings)
  const [phase, setPhase] = useState<Phase>({ k: 'idle' })
  const [pick, setPick] = useState(0)
  const [saved, setSaved] = useState<string | null>(null)
  const narrow = useNarrow()
  const [tab, setTab] = useState<'set' | 'res'>('set')
  const handle = useRef<RunHandle | null>(null)
  const members = fixed ? fixed.ctx.members.slice(0, 1) : team!.members
  // the whole team (stage 3): i = ALL
  const all = i === ALL
  const m = members[all ? 0 : i]
  const c = getCharacter(m.key)
  const [teamRun, setTeamRun] = useState<{ k: 'running'; p?: TeamProgress } | { k: 'done'; f: TeamFinal } | null>(null)
  const teamHandle = useRef<{ cancel: () => void } | null>(null)
  const tags = useArtTags()

  const stop = () => { handle.current?.cancel(); handle.current = null; teamHandle.current?.cancel(); teamHandle.current = null; setTeamRun(null) }
  useEffect(() => stop, [])
  // a change of whom or how ends the search (concept doc: a changed scenario kills the running one)
  const setS = (patch: Partial<OptSettings>) => { const n = { ...s, ...patch }; setS0(n); saveSettings(n); stop(); setPhase({ k: 'idle' }); setSaved(null) }
  const setMember = (j: number) => { setI(j); stop(); setPhase({ k: 'idle' }); setSaved(null) }

  const startTeam = () => {
    stop()
    setSaved(null)
    setPhase({ k: 'idle' })
    const h = optimizeTeam(team!, lib, s, lang, (p) => setTeamRun({ k: 'running', p }))
    teamHandle.current = h
    setTeamRun({ k: 'running' })
    h.done.then((f) => { if (teamHandle.current === h) { teamHandle.current = null; setTeamRun({ k: 'done', f }) } },
      (e) => { if (teamHandle.current === h) { teamHandle.current = null; setTeamRun(null); setPhase({ k: 'error', msg: String(e instanceof Error ? e.message : e) }) } })
  }

  const start = () => {
    if (all) { startTeam(); return }
    stop()
    setSaved(null)
    const prep = prepareJob(fixed ?? team!, i, lib, fixed ? { ...s, goal: 'team' } : s, lang)
    if (prep === 'noRotation') { setPhase({ k: 'error', msg: t('This team has no rotation yet: run it in the rotation panel first.', 'У этого отряда ещё нет ротации: сначала запусти её в панели ротации.') }); return }
    if (prep === 'noPieces') { setPhase({ k: 'error', msg: t('No pieces for one of the slots with these filters.', 'С этими фильтрами нет кусков для одного из слотов.') }); return }
    setPick(0)
    setPhase({ k: 'running', prep })
    const h = runJob(prep.job, (p) => setPhase((ph) => (ph.k === 'running' && ph.prep === prep ? { ...ph, p } : ph)))
    handle.current = h
    h.done.then((f) => { if (handle.current === h) { handle.current = null; setPhase({ k: 'done', prep, f }) } },
      (e) => { if (handle.current === h) { handle.current = null; setPhase({ k: 'error', msg: String(e instanceof Error ? e.message : e) }) } })
  }

  const prep = phase.k === 'running' || phase.k === 'done' ? phase.prep : null
  const builds = phase.k === 'done' ? phase.f.builds : phase.k === 'running' ? phase.p?.builds ?? [] : []
  const chosen = builds[Math.min(pick, builds.length - 1)]

  // the sets the pool offers four of (for the set limit)
  const fours = useMemo(() => {
    const by = new Map<string, Set<string>>()
    for (const a of lib.arts) if (!a.gone && a.rarity >= 4) { const x = by.get(a.setKey) ?? new Set(); x.add(a.slotKey); by.set(a.setKey, x) }
    return [...by].filter(([, sl]) => sl.size >= 4).map(([k]) => k).filter((k) => SETS[k]).sort((a, b) => SETS[a].name[lang].localeCompare(SETS[b].name[lang], lang))
  }, [lib, lang])
  const guideEr = recFor(m.key).er

  const facesEl = (
    <div className="opt-faces" role="tablist" aria-label={t('Whom to dress', 'Кого одевать')}>
      {members.map((x, j) => {
        const cx = getCharacter(x.key)
        return (
          <button key={`${x.key}${j}`} role="tab" aria-selected={j === i} className={j === i || all ? 'on' : ''} title={cx.name[lang]} onClick={() => setMember(j)}>
            <Tile src={imgUrl('c', x.key)} rarity={cx.rarity} size={44} />
          </button>
        )
      })}
      {!fixed && members.length > 1 && (
        <button role="tab" aria-selected={all} className={`opt-all ${all ? 'on' : ''}`} onClick={() => setMember(ALL)}>{t('Whole team', 'Весь отряд')}</button>
      )}
    </div>
  )
  const settingsEl = (
    <>
      <div className="opt-who">
        {all ? <b>{t('Whole team', 'Весь отряд')}</b> : <><GameElement element={c.element} size={22} />
        <b>{c.name[lang]}</b></>}

      </div>

      <fieldset>
        <legend>{t('Goal', 'Цель')}</legend>
        {fixed ? <div className="opt-fixed">{fixed.label}</div> : all ? <div className="opt-fixed">{t('Team damage', 'Урон отряда')}</div> : <div className="opt-seg" role="radiogroup">
          {([['team', t('Team damage', 'Урон отряда')], ['own', t('Own damage', 'Свой урон')]] as const).map(([k, label]) => (
            <button key={k} role="radio" aria-checked={s.goal === k} className={s.goal === k ? 'on' : ''} onClick={() => setS({ goal: k })}>{label}</button>
          ))}
        </div>}
      </fieldset>

      <fieldset>
        <legend>{t('Limits', 'Ограничения')}</legend>
        {!fixed && <label className="opt-row">
          <span>{t('Weapon', 'Оружие')}</span>
          <select value={s.weapon} onChange={(e) => setS({ weapon: e.target.value as OptSettings['weapon'] })}>
            <option value="current">{t('as in the calculator', 'как в калькуляторе')}</option>
            <option value="library">{t('pick from my weapons', 'подобрать из моего')}</option>
          </select>
        </label>}
        <label className="opt-row">
          <span><StatIcon stat="enerRech_" /> {t('Energy Recharge', 'Восст. энергии')}</span>
          <select value={typeof s.er === 'number' ? 'n' : s.er} onChange={(e) => setS({ er: e.target.value === 'n' ? (guideEr ?? 130) : (e.target.value as 'auto' | 'off') })}>
            <option value="auto">{all ? t('by each guide', 'по гайдам') : guideEr ? t(`by the guide, ${guideEr}%`, `по гайду, ${guideEr}%`) : t('by the guide (none)', 'по гайду (нет)')}</option>
            <option value="off">{t('no limit', 'без порога')}</option>
            <option value="n">{t('my number', 'своё число')}</option>
          </select>
          {typeof s.er === 'number' && <input type="number" min={100} max={400} step={5} value={s.er} onChange={(e) => { const v = +e.target.value; if (v >= 100 && v <= 400) setS({ er: v }) }} aria-label="%" />}
        </label>
        <label className="opt-row">
          <span>{t('Set', 'Набор')}</span>
          <select value={s.four} onChange={(e) => setS({ four: e.target.value })}>
            <option value="">{t('any', 'любой')}</option>
            {fours.map((k) => <option key={k} value={k}>{t('4 pieces: ', '4 части: ')}{SETS[k].name[lang]}</option>)}
          </select>
        </label>
        {(['sands', 'goblet', 'circlet'] as const).map((slot) => (
          <div key={slot} className="opt-mains">
            <ArtifactIcon set={m.artifacts.sets && Object.keys(m.artifacts.sets)[0] || 'GladiatorsFinale'} slot={slot} size={26} />
            {MAIN_CHOICES[slot].map((k) => {
              const on = s.mains[slot]?.includes(k) ?? false
              return (
                <button key={k} className={`opt-chip ${on ? 'on' : ''}`} aria-pressed={on} title={STAT_LABEL[k]?.[lang] ?? k}
                  onClick={() => { const cur = s.mains[slot] ?? []; setS({ mains: { ...s.mains, [slot]: on ? cur.filter((x) => x !== k) : [...cur, k] } }) }}>
                  <StatIcon stat={k} />
                </button>
              )
            })}
          </div>
        ))}
      </fieldset>

      <fieldset>
        <legend>{t('Pool', 'Пул')}</legend>
        <label className="opt-row">
          <span>{t('Level from', 'Уровень от')}</span>
          <select value={s.minLevel} onChange={(e) => setS({ minLevel: +e.target.value })}>{[0, 4, 8, 12, 16, 20].map((n) => <option key={n} value={n}>+{n}</option>)}</select>
          <select value={s.minRarity} onChange={(e) => setS({ minRarity: +e.target.value as 4 | 5 })} aria-label={t('Rarity', 'Редкость')}>
            <option value={5}>5★</option><option value={4}>4★–5★</option>
          </select>
        </label>
        {tags.length > 0 && (
          <div className="opt-tags">
            {tags.map((g) => {
              const st = s.tagsAny.includes(g.id) ? 'only' : s.tagsNone.includes(g.id) ? 'not' : ''
              return (
                <button key={g.id} className={`opt-tag ${st}`} style={{ '--tag': g.color } as CSSProperties} title={st === 'only' ? t('only these', 'только эти') : st === 'not' ? t('all but these', 'кроме этих') : ''}
                  onClick={() => setS(st === '' ? { tagsAny: [...s.tagsAny, g.id] } : st === 'only' ? { tagsAny: s.tagsAny.filter((x) => x !== g.id), tagsNone: [...s.tagsNone, g.id] } : { tagsNone: s.tagsNone.filter((x) => x !== g.id) })}>
                  {st === 'only' ? '✓ ' : st === 'not' ? '✕ ' : ''}{g.name}
                </button>
              )
            })}
          </div>
        )}
        {!all && <label className="opt-check"><input type="checkbox" checked={s.keepTeam} onChange={(e) => setS({ keepTeam: e.target.checked })} />{t("Leave the teammates' pieces", 'Не брать куски соседей по отряду')}</label>}
        <label className="opt-check"><input type="checkbox" checked={s.notInGame} onChange={(e) => setS({ notInGame: e.target.checked })} />{t('Only pieces no one wears in the game', 'Только не надетое в игре')}</label>
        <label className="opt-check"><input type="checkbox" checked={s.lockedOnly} onChange={(e) => setS({ lockedOnly: e.target.checked })} />{t('Only locked pieces', 'Только с замком')}</label>
        <label className="opt-row">
          <span>{t('Time', 'Время')}</span>
          <select value={s.budget} onChange={(e) => setS({ budget: +e.target.value })}>{[10, 30, 60, 120].map((n) => <option key={n} value={n}>{n} {t('s', 'с')}</option>)}</select>
        </label>
      </fieldset>
    </>
  )
  const running = phase.k === 'running' || teamRun?.k === 'running'
  const goEl = running
    ? <button className="ghost" onClick={() => { const ph = phase; stop(); if (ph.k === 'running' && ph.p) setPhase({ k: 'done', prep: ph.prep, f: { ...ph.p, status: 'timeout' } }) }}>{t('Stop', 'Остановить')}</button>
    : <button onClick={() => { start(); setTab('res') }}>{t('Find', 'Подобрать')}</button>
  const resultsEl = (
    <>
      <Status phase={phase} lang={lang} />
      {all && teamRun && <TeamView run={teamRun} members={members} lib={lib} lang={lang} saved={saved}
        onApply={() => { if (teamRun.k !== 'done') return; onApplyAll?.(teamRun.f.picks.map((p, j) => (p ? memberWith(members[j], p.build, lib, p.prep.weapons) : null))); onClose() }}
        onSave={async () => {
          if (teamRun.k !== 'done') return
          let l = lib
          const ms: (MemberInput | null)[] = []
          for (const [j, p] of teamRun.f.picks.entries()) {
            if (!p) { ms.push(null); continue }
            const nb = buildFrom(p.build, members[j], l, t('Build finder', 'Подбор'), undefined, p.prep.weapons)
            if (!nb) { ms.push(memberWith(members[j], p.build, lib, p.prep.weapons)); continue }
            l = { ...l, builds: [...l.builds, nb] }
            ms.push({ ...memberWith(members[j], p.build, lib, p.prep.weapons), buildId: nb.id, buildRev: nb.rev })
          }
          await saveLib(l)
          setSaved('team')
          onApplyAll?.(ms)
        }} />}
      {builds.length > 0 && prep && (
        <>
          <ol className="opt-list">
            {builds.map((b, k) => {
              const gain = b.value / prep.current - 1
              const eq = b.value >= builds[0].value * (1 - EQUAL)
              return (
                <li key={`${b.weapon ?? ''}|${b.ids.join('|')}`}>
                  <button className={`${k === pick ? 'on' : ''} ${eq ? 'eq' : ''}`} onClick={() => setPick(k)}>
                    <span className="opt-rank">{k + 1}</span>
                    {b.weapon !== undefined && prep.weapons?.[b.weapon] && <Tile src={imgUrl('w', prep.weapons[b.weapon].input.key)} rarity={rarityOf(prep.weapons[b.weapon].input.key)} size={26} />}
                    <span className="opt-pieces">{b.ids.map((id, si) => { const a = lib.arts.find((x) => x.id === id); return a ? <ArtifactIcon key={si} set={a.setKey} slot={SLOTS[si]} size={26} /> : null })}</span>
                    <span className="opt-val">{fmtShort(b.value / (fixed ? 1 : prep.rotation.rotations || 1), lang)}</span>
                    <span className={`opt-gain ${gain >= 0 ? 'up' : 'down'}`}>{gain >= 0 ? '+' : ''}{(gain * 100).toFixed(1)}%</span>
                  </button>
                </li>
              )
            })}
          </ol>
          {chosen && <Chosen key={`${chosen.weapon ?? ''}|${chosen.ids.join('|')}`} b={chosen} prep={prep} members={members} i={i} lib={lib} lang={lang} final={phase.k === 'done'}
            saved={saved}
            onApply={() => { onApply(i, memberWith(m, chosen, lib, prep.weapons)); onClose() }}
            onSave={async (replace) => {
              const nb = buildFrom(chosen, m, lib, replace ? replace.name : t('Build finder', 'Подбор'), replace, prep.weapons)
              if (!nb) return
              await saveLib({ ...lib, builds: replace ? lib.builds.map((x) => (x.id === replace.id ? nb : x)) : [...lib.builds, nb] })
              setSaved(nb.id)
              onApply(i, { ...memberWith(m, chosen, lib, prep.weapons), buildId: nb.id, buildRev: nb.rev })
            }} />}
        </>
      )}
    </>
  )

  // phones: a sheet over the whole screen, the settings and the builds as two tabs, the button at the bottom edge
  if (narrow) return (
    <Sheet className="opt-sheet" label={t('Build finder', 'Подбор сборки')} onClose={onClose} foot={<div className="opt-go">{goEl}</div>}
      title={<b>{t('Build finder', 'Подбор сборки')}</b>}>
      <div className="opt-sheet-faces">{facesEl}</div>
      <div className="opt-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'set'} className={tab === 'set' ? 'on' : ''} onClick={() => setTab('set')}>{t('Settings', 'Настройки')}</button>
        <button role="tab" aria-selected={tab === 'res'} className={tab === 'res' ? 'on' : ''} onClick={() => setTab('res')}>
          {t('Builds', 'Сборки')}{builds.length > 0 && <small>{builds.length}</small>}{running && <span className="opt-dot" aria-hidden="true" />}
        </button>
      </div>
      {tab === 'set' ? <section className="opt-set" aria-label={t('Settings', 'Настройки')}>{settingsEl}</section>
        : <section className="opt-res" aria-live="polite" aria-label={t('Builds', 'Сборки')}>{resultsEl}</section>}
    </Sheet>
  )

  return (
    <div className="import-dialog opt-dialog" role="dialog" aria-modal="true" aria-label={t('Build finder', 'Подбор сборки')} {...backdrop}>
      <div className={`import-box opt-box ele-${c.element}`}>
        <header className="opt-head" style={{ backgroundImage: `linear-gradient(90deg, rgba(24,19,46,.95) 0%, rgba(24,19,46,.75) 60%, rgba(24,19,46,.45) 100%), url(${imgUrl('n', m.key)})` }}>
          <h2>{t('Build finder', 'Подбор сборки')}</h2>
          {facesEl}
          <button className="x opt-close" onClick={onClose} aria-label={t('Close', 'Закрыть')}>✕</button>
        </header>
        <div className="opt-body">
          <section className="opt-set" aria-label={t('Settings', 'Настройки')}>
            {settingsEl}
            <div className="opt-go">{goEl}</div>
          </section>
          <section className="opt-res" aria-live="polite" aria-label={t('Builds', 'Сборки')}>{resultsEl}</section>
        </div>
      </div>
    </div>
  )
}

function Status({ phase, lang }: { phase: Phase; lang: Lang }) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  if (phase.k === 'idle') return null
  if (phase.k === 'error') return <p className="opt-status bad">{phase.msg}</p>
  if (phase.k === 'running') {
    const p = phase.p
    const share = p && p.units ? p.done / p.units : 0
    return (
      <div className="opt-status run">
        <span className="opt-bar"><span style={{ width: `${Math.max(3, share * 100)}%` }} /></span>
        <span>{t('Searching', 'Ищу')} · {p ? `${fmtInt(p.evals, lang)} ${t('evaluations', 'оценок')} · ${(p.ms / 1000).toFixed(0)} ${t('s', 'с')}` : t('compiling the rotation', 'собираю ротацию')}</span>
      </div>
    )
  }
  const f = phase.f
  return (
    <p className={`opt-status ${f.status === 'proved' ? 'good' : ''}`}>
      {f.status === 'proved'
        ? t('Best proven', 'Оптимум доказан')
        : f.gap !== undefined ? t(`Stopped by time: up to +${(f.gap * 100).toFixed(1)}% may remain`, `Остановлено по времени: возможен выигрыш до +${(f.gap * 100).toFixed(1)}%`) : t('Stopped', 'Остановлено')}
      {' · '}{fmtInt(f.evals, lang)} {t('evaluations', 'оценок')} · {(f.ms / 1000).toFixed(1)} {t('s', 'с')}
    </p>
  )
}

function Chosen({ b, prep, members, i, lib, lang, final, saved, onApply, onSave }: {
  b: Found; prep: Prepared; members: MemberInput[]; i: number; lib: Library; lang: Lang; final: boolean; saved: string | null
  onApply: () => void; onSave: (replace?: Build) => void
}) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const m = members[i]
  const pieces = b.ids.map((id) => lib.arts.find((a) => a.id === id)) as (LibArt | undefined)[]
  const own = m.buildId ? lib.builds.find((x) => x.id === m.buildId) : undefined
  const mates = teammatePieces(members, i, lib)
  const gain = b.value / prep.current - 1
  // the member's stats with the build, as the calculator's card shows them
  const stats = useMemo(() => {
    const members = prep.ctx.members.map((x, j) => (j === i ? memberWith(x, b, lib, prep.weapons) : x))
    return computeTeamStats({ ...prep.ctx, members }).total[i]
  }, [b, prep, i, lib])
  const eleKey = `${getCharacter(m.key).element}_dmg_`
  // what one more roll of each stat is worth (worked out once the search is over)
  const [rolls, setRolls] = useState<Record<string, number> | null>(null)
  useEffect(() => {
    if (!final) return
    const job = b.weapon !== undefined && prep.job.weapons ? { ...prep.job, team: withWeapon(prep.job.team, prep.job.member, prep.job.weapons[b.weapon]) } : prep.job
    const id = setTimeout(() => { try { setRolls(rollValues(scenarioOf(job), b)) } catch { setRolls(null) } }, 30)
    return () => clearTimeout(id)
  }, [final, b, prep])
  const roll = rolls ? Object.entries(rolls).filter(([, v]) => v > 0.0005).sort((x, y) => y[1] - x[1]) : []
  const isSaved = saved !== null

  return (
    <div className="opt-chosen">
      <div className="opt-gain-big">
        <b className={gain >= 0 ? 'up' : 'down'}>{gain >= 0 ? '+' : ''}{(gain * 100).toFixed(1)}%</b>
        <span>{t('to the current build', 'к текущей сборке')}</span>
      </div>
      {b.weapon !== undefined && prep.weapons?.[b.weapon] && (() => {
        const w = prep.weapons![b.weapon!].input
        const changed = w.key !== m.weapon.key || w.refinement !== m.weapon.refinement
        return (
          <div className={`opt-weapon ${changed ? 'new' : ''}`}>
            <Tile src={imgUrl('w', w.key)} rarity={rarityOf(w.key)} size={40} />
            <b>{(getWeapon(w.key).name as Record<Lang, string>)[lang]}</b> <span>R{w.refinement} · {t('Lv.', 'ур.')} {w.level}</span>
          </div>
        )
      })()}
      <ul className="opt-cards">
        {pieces.map((a, si) => {
          if (!a) return <li key={si} className="none" />
          const changed = own ? own.arts[SLOTS[si]] !== a.id : true
          const mate = mates.get(a.id)
          const other = buildsWith(lib, a.id, own?.id)
          return (
            <li key={si} className={changed ? 'new' : ''}>
              <span className={`tile r${a.rarity}`} style={{ width: 44, height: 44 }}><ArtifactIcon set={a.setKey} slot={SLOTS[si]} size={44} /></span>
              <div>
                <div className="opt-main"><StatIcon stat={a.mainStatKey} /> {STAT_LABEL[a.mainStatKey]?.[lang] ?? a.mainStatKey} <small>+{a.level}</small></div>
                <ul className="opt-subs">{a.substats.map((x) => <li key={x.key}>{STAT_LABEL[x.key]?.[lang] ?? x.key} {x.key.endsWith('_') ? `${x.value}%` : x.value}</li>)}</ul>
                {mate !== undefined && <div className="opt-warn">{t('worn by ', 'на ')}{getCharacter(members[mate].key).name[lang]}</div>}
                {other.length > 0 && <div className="opt-in" title={other.map((x) => x.name || getCharacter(x.charKey).name[lang]).join(', ')}>{t('in builds: ', 'в сборках: ')}{other.length}</div>}
              </div>
            </li>
          )
        })}
      </ul>
      <dl className="opt-stats">
        {[...SHOWN, eleKey].map((k) => (
          <div key={k}><dt><StatIcon stat={k} /> {STAT_LABEL[k]?.[lang] ?? k}</dt><dd>{fmtStat(k, stats[k] ?? 0, lang)}</dd></div>
        ))}
      </dl>
      {roll.length > 0 && (
        <div className="opt-why">
          <h4>{t('One more roll', 'Ещё один ролл')}</h4>
          <ul>{roll.map(([k, v]) => <li key={k}><StatIcon stat={k} /> {STAT_LABEL[k]?.[lang] ?? k} <b>+{(v * 100).toFixed(1)}%</b></li>)}</ul>
        </div>
      )}
      <div className="opt-actions">
        <button onClick={onApply}>{t('Apply in the calculator', 'Применить в калькуляторе')}</button>
        <button className="ghost" disabled={isSaved} onClick={() => onSave()}>{isSaved ? t('Saved', 'Сохранено') : t('Save as a build', 'Сохранить как сборку')}</button>
        {own && !own.ingame && <button className="ghost" disabled={isSaved} onClick={() => onSave(own)}>{t(`Replace «${own.name || getCharacter(own.charKey).name.en}»`, `Заменить «${own.name || getCharacter(own.charKey).name.ru}»`)}</button>}
      </div>
    </div>
  )
}

function TeamView({ run, members, lib, lang, saved, onApply, onSave }: {
  run: { k: 'running'; p?: TeamProgress } | { k: 'done'; f: TeamFinal }; members: MemberInput[]; lib: Library; lang: Lang; saved: string | null
  onApply: () => void; onSave: () => void
}) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  if (run.k === 'running') {
    const p = run.p
    return (
      <div className="opt-status run">
        <span className="opt-bar"><span style={{ width: `${p ? Math.max(3, ((p.round * p.of + p.done) / (3 * p.of)) * 100) : 3}%` }} /></span>
        <span>{p ? `${t('Round', 'Круг')} ${p.round + 1} · ${getCharacter(members[p.member].key).name[lang]}` : t('Searching', 'Ищу')}</span>
      </div>
    )
  }
  const f = run.f
  const gain = f.total / f.base - 1
  return (
    <div className="opt-chosen">
      <p className={`opt-status ${f.proved ? 'good' : ''}`}>{f.proved ? t('Every member\'s list proven', 'Списки всех участников доказаны') : t('Stopped by time on some members', 'У части участников остановлено по времени')} · {t('rounds', 'кругов')}: {f.rounds}</p>
      <div className="opt-gain-big">
        <b className={gain >= 0 ? 'up' : 'down'}>{gain >= 0 ? '+' : ''}{(gain * 100).toFixed(1)}%</b>
        <span>{t('to the team now', 'к отряду сейчас')}</span>
      </div>
      <ul className="opt-team">
        {members.map((mm, j) => {
          const p = f.picks[j]
          const cx = getCharacter(mm.key)
          const w = p && p.build.weapon !== undefined ? p.prep.weapons?.[p.build.weapon]?.input : undefined
          return (
            <li key={`${mm.key}${j}`}>
              <Tile src={imgUrl('c', mm.key)} rarity={cx.rarity} size={44} />
              <b>{cx.name[lang]}</b>
              {p ? (
                <span className="opt-pieces">
                  {w && w.key !== mm.weapon.key && <Tile src={imgUrl('w', w.key)} rarity={rarityOf(w.key)} size={30} />}
                  {p.build.ids.map((id, si) => { const a = lib.arts.find((x) => x.id === id); return a ? <ArtifactIcon key={si} set={a.setKey} slot={SLOTS[si]} size={30} /> : null })}
                </span>
              ) : <span className="opt-keep">{t('keeps its own', 'остаётся как есть')}</span>}
            </li>
          )
        })}
      </ul>
      <div className="opt-actions">
        <button onClick={onApply}>{t('Apply to all', 'Применить всем')}</button>
        <button className="ghost" disabled={saved !== null} onClick={onSave}>{saved !== null ? t('Saved', 'Сохранено') : t('Save as builds', 'Сохранить сборками')}</button>
      </div>
    </div>
  )
}
