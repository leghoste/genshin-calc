import { useEffect, useRef } from 'react'
import uPlot from 'uplot'
import 'uplot/dist/uPlot.min.css'
import type { Lang } from '../core/engine/types'
import { fmtShort } from './i18n'

export interface Series {
  name: string
  color: string
  t: number[]
  y: (number | null)[]
  dashed?: boolean
}

/** Several runs on one time axis; runs may differ in length. */
export function TrendChart({ series, lang, height = 280 }: { series: Series[]; lang: Lang; height?: number }) {
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!el.current || !series.length) return
    const times = [...new Set(series.flatMap((s) => s.t))].sort((a, b) => a - b)
    const ys = series.map((s) => {
      const m = new Map(s.t.map((t, i) => [t, s.y[i]]))
      return times.map((t) => m.get(t) ?? null)
    })
    const opts: uPlot.Options = {
      width: el.current.clientWidth,
      height,
      legend: { show: series.length > 1 },
      cursor: { drag: { x: false, y: false } },
      scales: { x: { time: false } },
      axes: [
        { stroke: '#646b7e', grid: { stroke: '#d8cdb6', width: 1 }, ticks: { stroke: '#d8cdb6' }, values: (_u, v) => v.map((x) => `${x}${lang === 'ru' ? ' с' : 's'}`) },
        { stroke: '#646b7e', grid: { stroke: '#d8cdb6', width: 1 }, ticks: { stroke: '#d8cdb6' }, size: 64, values: (_u, v) => v.map((x) => fmtShort(x, lang)) },
      ],
      series: [
        {},
        ...series.map((s) => ({
          label: s.name, stroke: s.color, width: 2, dash: s.dashed ? [6, 4] : undefined, spanGaps: true,
          value: (_u: uPlot, v: number | null) => (v == null ? '–' : fmtShort(v, lang)),
        })),
      ],
    }
    const plot = new uPlot(opts, [times, ...ys] as uPlot.AlignedData, el.current)
    const ro = new ResizeObserver(() => el.current && plot.setSize({ width: el.current.clientWidth, height }))
    ro.observe(el.current)
    return () => { ro.disconnect(); plot.destroy() }
  }, [series, lang, height])
  return <div className="chart" ref={el} />
}
