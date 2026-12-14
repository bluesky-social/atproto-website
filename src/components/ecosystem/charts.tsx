'use client'

import clsx from 'clsx'
import { useRef, useState } from 'react'
import type { Point } from '@/lib/ecosystem/snapshot'

// One series hue, validated against both page surfaces (white / zinc-900).
// Text never uses it; it's only for marks.
export const VIZ_VARS =
  '[--series:#257de0] [--grid:#e4e4e7] [--surface:#ffffff] dark:[--series:#338ced] dark:[--grid:#27272a] dark:[--surface:#18181b]'

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })
const full = new Intl.NumberFormat('en')

export const formatCompact = (n: number) => compact.format(n)
export const formatFull = (n: number) => full.format(n)

export function formatDate(date: string, opts: Intl.DateTimeFormatOptions = {}) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
    ...opts,
  })
}

/** Rounds up to a clean axis maximum (1, 2, 2.5, 5, 10 × 10^n) and returns ticks. */
function niceTicks(max: number, count = 4) {
  if (max <= 0) return { top: 1, ticks: [0, 1] }
  const raw = max / count
  const mag = Math.pow(10, Math.floor(Math.log10(raw)))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag
  const top = Math.ceil(max / step) * step
  const ticks = []
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(v)
  return { top, ticks }
}

const W = 720
const PAD = { top: 12, right: 16, bottom: 28, left: 48 }

function useHover<T extends Element>() {
  const ref = useRef<T>(null)
  const [i, setI] = useState<number | null>(null)
  // Maps a pointer x to an index along the plot, in viewBox units.
  const track = (n: number, slot: 'point' | 'band') => (e: React.PointerEvent) => {
    const rect = ref.current?.getBoundingClientRect()
    if (!rect || n === 0) return
    const x = ((e.clientX - rect.left) / rect.width) * W
    const plotW = W - PAD.left - PAD.right
    const t = (x - PAD.left) / plotW
    const idx = slot === 'point' ? Math.round(t * (n - 1)) : Math.floor(t * n)
    setI(Math.max(0, Math.min(n - 1, idx)))
  }
  return { ref, i, setI, track }
}

function Axes({
  ticks,
  y,
  labels,
}: {
  ticks: number[]
  y: (v: number) => number
  labels: { x: number; text: string; anchor: 'start' | 'middle' | 'end' }[]
}) {
  return (
    <g className="fill-zinc-500 text-[11px] dark:fill-zinc-400">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth={1} />
          <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatCompact(t)}
          </text>
        </g>
      ))}
      {labels.map((l) => (
        <text key={l.text + l.x} x={l.x} y={y(0) + 20} textAnchor={l.anchor}>
          {l.text}
        </text>
      ))}
    </g>
  )
}

function Tooltip({ x, date, value, unit }: { x: number; date: string; value: number; unit: string }) {
  // x is a viewBox coordinate; position as a percentage so it tracks the SVG's scaled width.
  const pct = (x / W) * 100
  return (
    <div
      className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg bg-white px-3 py-2 text-xs shadow-md ring-1 ring-zinc-900/10 dark:bg-zinc-800 dark:ring-white/10"
      style={{ left: `clamp(4rem, ${pct}%, calc(100% - 4rem))` }}
    >
      <div className="text-zinc-500 dark:text-zinc-400">{date}</div>
      <div className="font-semibold text-zinc-900 dark:text-white">
        {formatFull(value)} {unit}
      </div>
    </div>
  )
}

function DataTable({ data, unit, dateLabel }: { data: Point[]; unit: string; dateLabel: string }) {
  return (
    <details className="mt-2 text-sm">
      <summary className="cursor-pointer text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200">
        Show as a table
      </summary>
      <div className="mt-2 max-h-64 overflow-y-auto rounded-lg ring-1 ring-zinc-900/10 dark:ring-white/10">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 bg-zinc-50 dark:bg-zinc-800">
            <tr>
              <th className="px-3 py-2 font-medium">{dateLabel}</th>
              <th className="px-3 py-2 text-right font-medium capitalize">{unit}</th>
            </tr>
          </thead>
          <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
            {[...data].reverse().map((d) => (
              <tr key={d.date} className="border-t border-zinc-900/5 dark:border-white/5">
                <td className="px-3 py-1.5">{formatDate(d.date)}</td>
                <td className="px-3 py-1.5 text-right">{formatFull(d.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

function edgeLabels(data: Point[], x: (i: number) => number) {
  if (!data.length) return []
  const fmt = (d: string) => formatDate(d, { day: undefined })
  const mid = Math.floor((data.length - 1) / 2)
  return [
    { x: x(0), text: fmt(data[0].date), anchor: 'start' as const },
    { x: x(mid), text: fmt(data[mid].date), anchor: 'middle' as const },
    { x: x(data.length - 1), text: fmt(data[data.length - 1].date), anchor: 'end' as const },
  ]
}

/** A single-series line chart with an area wash, crosshair, and tooltip. */
export function LineChart({
  data,
  label,
  unit,
  height = 240,
  dateLabel = 'Date',
}: {
  data: Point[]
  label: string
  unit: string
  height?: number
  dateLabel?: string
}) {
  const { ref, i, setI, track } = useHover<SVGSVGElement>()
  const n = data.length
  const { top, ticks } = niceTicks(Math.max(...data.map((d) => d.value), 0))
  const plotW = W - PAD.left - PAD.right
  const x = (idx: number) => PAD.left + (n > 1 ? (idx / (n - 1)) * plotW : plotW / 2)
  const y = (v: number) => PAD.top + (1 - v / top) * (height - PAD.top - PAD.bottom)
  const line = data.map((d, idx) => `${idx ? 'L' : 'M'}${x(idx).toFixed(1)},${y(d.value).toFixed(1)}`).join('')
  const area = n ? `${line}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z` : ''
  const hovered = i === null ? null : data[i]

  return (
    <figure className={clsx('not-prose relative', VIZ_VARS)}>
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${height}`}
        className="h-auto w-full touch-none"
        role="img"
        aria-label={label}
        onPointerMove={track(n, 'point')}
        onPointerLeave={() => setI(null)}
      >
        <Axes ticks={ticks} y={y} labels={edgeLabels(data, x)} />
        <path d={area} fill="var(--series)" fillOpacity={0.1} />
        <path d={line} fill="none" stroke="var(--series)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {n > 0 && i === null && (
          <circle cx={x(n - 1)} cy={y(data[n - 1].value)} r={4} fill="var(--series)" stroke="var(--surface)" strokeWidth={2} />
        )}
        {hovered && i !== null && (
          <g>
            <line x1={x(i)} x2={x(i)} y1={PAD.top} y2={y(0)} stroke="currentColor" className="text-zinc-400" strokeWidth={1} />
            <circle cx={x(i)} cy={y(hovered.value)} r={5} fill="var(--series)" stroke="var(--surface)" strokeWidth={2} />
          </g>
        )}
      </svg>
      {hovered && i !== null && (
        <Tooltip x={x(i)} date={formatDate(hovered.date)} value={hovered.value} unit={unit} />
      )}
      <DataTable data={data} unit={unit} dateLabel={dateLabel} />
    </figure>
  )
}

/** A single-series column chart: ≤24px columns, 4px rounded tops, per-column hover. */
export function ColumnChart({
  data,
  label,
  unit,
  height = 200,
  dateLabel = 'Week ending',
}: {
  data: Point[]
  label: string
  unit: string
  height?: number
  dateLabel?: string
}) {
  const { ref, i, setI, track } = useHover<SVGSVGElement>()
  const n = data.length
  const { top, ticks } = niceTicks(Math.max(...data.map((d) => d.value), 0))
  const plotW = W - PAD.left - PAD.right
  const band = n ? plotW / n : plotW
  const barW = Math.min(24, Math.max(2, band - 2)) // 2px surface gap between neighbors
  const cx = (idx: number) => PAD.left + band * idx + band / 2
  const y = (v: number) => PAD.top + (1 - v / top) * (height - PAD.top - PAD.bottom)
  const r = Math.min(4, barW / 2)
  const bar = (idx: number, v: number) => {
    const x0 = cx(idx) - barW / 2
    const y0 = y(v)
    const base = y(0)
    const rr = Math.min(r, base - y0)
    return `M${x0},${base}V${y0 + rr}Q${x0},${y0} ${x0 + rr},${y0}H${x0 + barW - rr}Q${x0 + barW},${y0} ${x0 + barW},${y0 + rr}V${base}Z`
  }
  const hovered = i === null ? null : data[i]

  return (
    <figure className={clsx('not-prose relative', VIZ_VARS)}>
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${height}`}
        className="h-auto w-full touch-none"
        role="img"
        aria-label={label}
        onPointerMove={track(n, 'band')}
        onPointerLeave={() => setI(null)}
      >
        <Axes ticks={ticks} y={y} labels={edgeLabels(data, cx)} />
        {data.map((d, idx) => (
          <path
            key={d.date}
            d={bar(idx, d.value)}
            fill="var(--series)"
            fillOpacity={i === null || i === idx ? 1 : 0.45}
          />
        ))}
      </svg>
      {hovered && i !== null && (
        <Tooltip x={cx(i)} date={`Week ending ${formatDate(hovered.date)}`} value={hovered.value} unit={unit} />
      )}
      <DataTable data={data} unit={unit} dateLabel={dateLabel} />
    </figure>
  )
}

/** A tiny trend line: de-emphasized, with the latest point in the accent. */
export function Sparkline({ values, className }: { values: number[]; className?: string }) {
  const w = 120
  const h = 32
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  const x = (i: number) => 4 + (i / Math.max(1, values.length - 1)) * (w - 8)
  const y = (v: number) => 4 + (1 - (v - lo) / (hi - lo || 1)) * (h - 8)
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('')
  const last = values.length - 1
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={clsx('h-8 w-[120px]', VIZ_VARS, className)} aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" className="text-zinc-300 dark:text-zinc-600" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      {last >= 0 && <circle cx={x(last)} cy={y(values[last])} r={4} fill="var(--series)" stroke="var(--surface)" strokeWidth={2} />}
    </svg>
  )
}

/** Signed percentage change between two values, as text plus an arrow. */
export function Delta({ from, to, period }: { from: number; to: number; period: string }) {
  if (!from) return null
  const pct = ((to - from) / from) * 100
  const up = pct >= 0
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 text-sm font-medium',
        up ? 'text-emerald-700 dark:text-emerald-400' : 'text-zinc-500 dark:text-zinc-400',
      )}
    >
      <span aria-hidden="true">{up ? '↑' : '↓'}</span>
      {up ? '+' : '−'}
      {Math.abs(pct).toFixed(0)}% <span className="font-normal text-zinc-500 dark:text-zinc-400">{period}</span>
    </span>
  )
}

/** Stat tile: label, value, optional delta, optional sparkline. */
export function StatTile({
  label,
  series,
  compareWeeksAgo = 12,
  note,
}: {
  label: string
  series: Point[]
  compareWeeksAgo?: number
  note?: string
}) {
  const last = series[series.length - 1]?.value ?? 0
  const prev = series[series.length - 1 - compareWeeksAgo]?.value ?? 0
  return (
    <div className="rounded-2xl p-4 ring-1 ring-zinc-900/10 dark:ring-white/10">
      <div className="text-sm text-zinc-600 dark:text-zinc-400">{label}</div>
      <div className="mt-1 flex items-end justify-between gap-2">
        <div className="text-2xl font-semibold text-zinc-900 dark:text-white">{formatCompact(last)}</div>
        <Sparkline values={series.slice(-12).map((p) => p.value)} />
      </div>
      <div className="mt-1">
        <Delta from={prev} to={last} period={`vs ${compareWeeksAgo} weeks ago`} />
      </div>
      {note && <div className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">{note}</div>}
    </div>
  )
}
