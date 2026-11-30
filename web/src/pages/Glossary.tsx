// Glossary: the terms the calculator uses, with short explanations.
// Preview: a first set of terms to show the layout; the wording is a draft to be checked and extended.
import { useMemo, useState } from 'react'
import type { Lang } from '../core/engine/types'
import { PageHead, Panel } from './parts'

interface Term { id: string; term: Record<Lang, string>; aka?: string; text: Record<Lang, string>; see?: string[] }

const TERMS: Term[] = [
  { id: 'mv', term: { en: 'Motion value (MV)', ru: 'Множитель таланта (MV)' }, aka: 'MV',
    text: { en: 'The percentage in a talent\'s description: how much of a stat (ATK, HP, DEF or EM) one hit deals before any bonuses. "Base output" on the charts is MV × stat.', ru: 'Процент из описания таланта: какую долю стата (атаки, HP, защиты или МС) наносит один удар до всех бонусов. «Базовый аутпут» на графиках это MV × стат.' } },
  { id: 'rotation', term: { en: 'Rotation', ru: 'Ротация' },
    text: { en: 'The repeating sequence of actions a team performs: who uses Skill and Burst and when, who attacks on the field. Damage here is counted per rotation.', ru: 'Повторяющаяся последовательность действий отряда: кто и когда жмёт навык и взрыв стихии, кто бьёт на поле. Урон здесь считается за ротацию.' }, see: ['dps', 'uptime'] },
  { id: 'dps', term: { en: 'DPS', ru: 'DPS' },
    text: { en: 'Damage per second: the rotation\'s damage divided by its length. Lets you compare rotations of different length.', ru: 'Урон в секунду: урон ротации, делённый на её длительность. Позволяет сравнивать ротации разной длины.' }, see: ['rotation'] },
  { id: 'uptime', term: { en: 'Uptime', ru: 'Аптайм' },
    text: { en: 'The share of the rotation during which a buff is active. A buff with 60% uptime here counts at 60% of its value unless the timeline places it hit by hit.', ru: 'Доля ротации, в течение которой бафф активен. Бафф с аптаймом 60% учитывается здесь на 60% своей силы, если таймлайн не расставляет его по ударам.' }, see: ['snapshot'] },
  { id: 'snapshot', term: { en: 'Snapshot', ru: 'Снапшот' },
    text: { en: 'Some abilities remember the character\'s stats at the moment of the cast and keep them for their whole duration, even after a buff ends. Others read the stats anew on every hit.', ru: 'Некоторые способности запоминают статы персонажа в момент применения и держат их всё время действия, даже когда бафф уже закончился. Другие читают статы заново на каждом ударе.' } },
  { id: 'kqms', term: { en: 'KQM Standards (KQMS)', ru: 'Стандарты KQM (KQMS)' }, aka: 'KQMS',
    text: { en: 'A shared set of assumptions from KeqingMains for fair comparisons: the same artifact substat budget, enemy level and resistances for everyone. This site builds artifacts by it.', ru: 'Общий набор допущений от KeqingMains для честных сравнений: одинаковый бюджет сабстатов, уровень и сопротивления врага для всех. Артефакты на этом сайте собраны по нему.' }, see: ['liquid'] },
  { id: 'liquid', term: { en: 'Liquid rolls', ru: 'Свободные роллы' },
    text: { en: 'The part of the KQMS substat budget you may distribute freely between substats; the rest is fixed. "Optimise substats" searches for the best distribution.', ru: 'Часть бюджета сабстатов KQMS, которую можно распределять между сабстатами свободно; остальное зафиксировано. «Подобрать сабстаты» ищет лучшее распределение.' }, see: ['kqms'] },
  { id: 'icd', term: { en: 'Internal cooldown (ICD)', ru: 'Внутренний откат (ICD)' }, aka: 'ICD',
    text: { en: 'A hidden timer that stops an attack from applying its element on every hit. Because of it not every hit of a combo triggers a reaction.', ru: 'Скрытый таймер, который не даёт атаке накладывать стихию каждым ударом. Из-за него не каждый удар серии вызывает реакцию.' }, see: ['aura'] },
  { id: 'aura', term: { en: 'Aura', ru: 'Аура' },
    text: { en: 'The element currently sitting on an enemy. The next different element reacts with it and uses part of it up.', ru: 'Стихия, которая сейчас висит на враге. Следующая другая стихия вступает с ней в реакцию и расходует её часть.' }, see: ['icd', 'amp'] },
  { id: 'amp', term: { en: 'Amplifying reactions', ru: 'Усиливающие реакции' },
    text: { en: 'Vaporize and Melt: they multiply the damage of the hit that triggers them, so they scale with everything the hit scales with, plus Elemental Mastery.', ru: 'Пар и Таяние: умножают урон удара, который их вызвал, поэтому растут от всего, от чего растёт сам удар, плюс от мастерства стихий.' }, see: ['trans'] },
  { id: 'trans', term: { en: 'Transformative reactions', ru: 'Преобразующие реакции' },
    text: { en: 'Overloaded, Swirl, Bloom and the like: their damage depends on the trigger\'s level and Elemental Mastery, not on ATK or the talent, and normally cannot crit.', ru: 'Перегрузка, Рассеивание, Бутонизация и подобные: их урон зависит от уровня и мастерства стихий того, кто их вызвал, а не от атаки или таланта, и обычно не критует.' }, see: ['amp'] },
  { id: 'res', term: { en: 'Resistance (RES)', ru: 'Сопротивление (RES)' }, aka: 'RES',
    text: { en: 'The share of damage of an element an enemy ignores. Effects that lower it ("shred") matter more the higher the resistance is, and can take it below zero.', ru: 'Доля урона стихии, которую враг игнорирует. Эффекты, которые его снижают, тем ценнее, чем выше сопротивление, и могут увести его ниже нуля.' } },
]

export function Glossary({ lang }: { lang: Lang }) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const [q, setQ] = useState('')
  const [sel, setSel] = useState('mv')
  const sorted = useMemo(() => [...TERMS].sort((a, b) => a.term[lang].localeCompare(b.term[lang], lang)), [lang])
  const ql = q.trim().toLowerCase()
  const list = sorted.filter((x) => !ql || x.term.en.toLowerCase().includes(ql) || x.term.ru.toLowerCase().includes(ql) || x.text[lang].toLowerCase().includes(ql))
  const byId = (id: string) => TERMS.find((x) => x.id === id)

  return (
    <>
      <PageHead title={t('Glossary', 'Глоссарий')}
        lede={t('The words this calculator and the community use, explained briefly.', 'Слова, которыми пользуются этот калькулятор и сообщество, с короткими объяснениями.')}
        note={t('Preview of the section: a first dozen terms to show the layout. The wording is a draft.', 'Макет раздела: первая дюжина терминов, чтобы показать вёрстку. Формулировки черновые.')} />
      <div className="split-view glossary">
        <Panel className="term-list">
          <input className="picker-search" placeholder={t('Search terms', 'Поиск по терминам')} value={q} onChange={(e) => setQ(e.target.value)} />
          <ul>
            {list.map((x) => (
              <li key={x.id}><button className={sel === x.id ? 'on' : ''} onClick={() => { setSel(x.id); document.getElementById(`term-${x.id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }) }}>{x.term[lang]}</button></li>
            ))}
            {!list.length && <li className="empty-note">{t('No such term yet.', 'Такого термина пока нет.')}</li>}
          </ul>
        </Panel>
        <Panel className="terms">
          {list.map((x) => (
            <article key={x.id} id={`term-${x.id}`} className={sel === x.id ? 'on' : ''}>
              <h3>{x.term[lang]}</h3>
              <p>{x.text[lang]}</p>
              {x.see && (
                <p className="see">{t('See also', 'См. также')}: {x.see.map((id, i) => (
                  <span key={id}>{i > 0 && ', '}<a href={`#/glossary`} onClick={(e) => { e.preventDefault(); setQ(''); setSel(id); setTimeout(() => document.getElementById(`term-${id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 0) }}>{byId(id)?.term[lang]}</a></span>
                ))}</p>
              )}
            </article>
          ))}
        </Panel>
      </div>
    </>
  )
}
