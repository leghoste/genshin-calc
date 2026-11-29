// Any team's rotation run by gcsim in the browser: an action script (gcsim syntax), gcsim's expected damage per hit
// and its status timers on the timeline.
import { useState } from 'react'
import type { Lang, TeamCtx } from '../core/engine/types'
import { defaultScript, expandScript, gcsimConfig, unsupported, GCSIM_LACKS } from '../core/gcsim/config'
import { parseRun, type GcsimRun } from '../core/gcsim/parse'
import { gcsimSample } from '../core/gcsim/runner'
import { getCharacter } from '../core/engine/registry'
import { fmtInt } from './i18n'
import { RotationTimeline } from './RotationTimeline'

export function GcsimPanel({ ctx, lang, eleColor, presetScript, script, onScript }: {
  ctx: TeamCtx
  lang: Lang
  eleColor: Record<string, string>
  presetScript?: string
  script?: string
  onScript: (s: string | undefined) => void
}) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const text = script ?? (presetScript ? expandScript(presetScript) : defaultScript(ctx))
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle')
  const [err, setErr] = useState('')
  const [run, setRun] = useState<GcsimRun | null>(null)
  const missing = unsupported(ctx)
  const lacking = ctx.members.flatMap((m) => [m.weapon.key, ...Object.keys(m.artifacts.sets)].filter((k) => GCSIM_LACKS.has(k)))
  const go = async () => {
    setState('loading'); setErr('')
    try {
      const duration = 40
      const s = await gcsimSample(gcsimConfig(ctx, text, { duration }), 1)
      setRun(parseRun(s, ctx.members.length, duration)); setState('idle')
    } catch (e) { setErr((e as Error).message); setState('error') }
  }
  return (
    <section className="gcsim-panel">
      <div className="actions-head">
        <b>{t('Rotation in gcsim', 'Ротация в gcsim')}</b>
        <span>{t('Write the actions in gcsim syntax and run them: gcsim (in your browser) simulates the rotation with this team and gear; damage per hit is gcsim\'s expected value. The first run downloads gcsim (~8 MB).',
          'Запишите действия в синтаксисе gcsim и запустите: gcsim (у вас в браузере) просчитает ротацию с этой командой и снаряжением; урон на удар — ожидаемый по gcsim. Первый запуск скачивает gcsim (~8 МБ).')}</span>
      </div>
      <p className="license">gcsim © gcsim contributors, <a href="https://github.com/genshinsim/gcsim/blob/b107b5dc5cb88977bed5270e5d83e64934730d4d/LICENSE" target="_blank" rel="noreferrer">AGPLv3</a>; {t('unmodified, built from', 'без изменений, собран из')} <a href="https://github.com/genshinsim/gcsim/tree/b107b5dc5cb88977bed5270e5d83e64934730d4d" target="_blank" rel="noreferrer">{t('source at b107b5d', 'исходников b107b5d')}</a> {t('by', 'скриптом')} <a href="https://github.com/leghoste/genshin-calc/blob/main/tools/build-gcsim.sh" target="_blank" rel="noreferrer">build-gcsim.sh</a>.</p>
      {missing.length > 0 && <p className="warn">{t('gcsim has no implementation of', 'В gcsim нет')}: {missing.map((k) => getCharacter(k).name[lang]).join(', ')}. {t('Their frames here are estimates; the run is not possible.', 'Для них здесь только оценочные кадры; прогон невозможен.')}</p>}
      {lacking.length > 0 && <p className="warn">{t('Not in gcsim (left out of the run)', 'Нет в gcsim (в прогоне не учтены)')}: {lacking.join(', ')}</p>}
      <textarea className="script" rows={Math.min(12, text.split('\n').length + 1)} value={text} spellCheck={false}
        onChange={(e) => onScript(e.target.value)} />
      <div className="row">
        <button className="primary" onClick={go} disabled={state === 'loading' || missing.length > 0}>{state === 'loading' ? t('Running…', 'Считаю…') : t('Run gcsim', 'Запустить gcsim')}</button>
        {script !== undefined && <button onClick={() => onScript(undefined)}>{t('↺ default script', '↺ скрипт по умолчанию')}</button>}
        {err && <span className="warn">{err}</span>}
      </div>
      {run && (
        <>
          <p className="gcsim-total"><b>{fmtInt(run.sim.total, lang)}</b> {t('damage', 'урона')} · {fmtInt(run.sim.dps, lang)} DPS · {ctx.members.map((m, i) => `${getCharacter(m.key).name[lang]} ${fmtInt(run.sim.byMember[i], lang)}`).join(' · ')}</p>
          <RotationTimeline team={{ ...ctx, active: run.rotation.active }} rotation={run.rotation} sim={run.sim} conds={[]} lang={lang} eleColor={eleColor} windows={run.windows} />
        </>
      )}
    </section>
  )
}
