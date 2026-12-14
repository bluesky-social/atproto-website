'use client'

import clsx from 'clsx'
import { useEffect, useState } from 'react'
import type { AppSummary, EcosystemSnapshot, Point, TrendingApp } from '@/lib/ecosystem/snapshot'
import fixture from '@/lib/ecosystem/fixture.json'
import {
  ColumnChart,
  Delta,
  LineChart,
  Sparkline,
  StatTile,
  formatDate,
  formatFull,
} from './charts'

// Where the stats job publishes the snapshot. When unset (local dev, design
// work), the page renders the mock fixture instead, behind a visible notice.
// It never falls back to the fixture when a URL is configured.
const SNAPSHOT_URL = process.env.NEXT_PUBLIC_ECOSYSTEM_SNAPSHOT_URL

type State =
  | { status: 'ready'; snapshot: EcosystemSnapshot }
  | { status: 'loading' }
  | { status: 'error' }

// One request per page load, shared by every section.
let request: Promise<EcosystemSnapshot> | null = null

function useSnapshot(): State {
  const [state, setState] = useState<State>(() =>
    SNAPSHOT_URL
      ? { status: 'loading' }
      : { status: 'ready', snapshot: fixture as EcosystemSnapshot },
  )
  useEffect(() => {
    if (!SNAPSHOT_URL) return
    request ??= fetch(SNAPSHOT_URL).then((r) => {
      if (!r.ok) throw new Error(`snapshot: HTTP ${r.status}`)
      return r.json()
    })
    let live = true
    request
      .then((snapshot) => live && setState({ status: 'ready', snapshot }))
      .catch(() => live && setState({ status: 'error' }))
    return () => {
      live = false
    }
  }, [])
  return state
}

/** Renders `children` with the snapshot, or a placeholder while it loads. */
function WithSnapshot({ children }: { children: (s: EcosystemSnapshot) => React.ReactNode }) {
  const state = useSnapshot()
  if (state.status === 'ready') return <>{children(state.snapshot)}</>
  return (
    <div className="not-prose my-6 rounded-2xl p-6 text-sm text-zinc-500 ring-1 ring-zinc-900/10 dark:text-zinc-400 dark:ring-white/10">
      {state.status === 'loading' ? 'Loading stats…' : 'These stats are unavailable right now.'}
    </div>
  )
}

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-full p-0.5 ring-1 ring-zinc-900/10 dark:ring-white/10">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={clsx(
            'rounded-full px-3 py-1 text-sm transition',
            value === o.value
              ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
              : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

const lastN = (points: Point[], n: number) => points.slice(Math.max(0, points.length - n))
const valueWeeksAgo = (points: Point[], weeks: number) =>
  points[points.length - 1 - weeks]?.value ?? 0

export function MockDataNotice() {
  return (
    <WithSnapshot>
      {(s) =>
        s.mock ? (
          <div className="not-prose my-6 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-900/10 dark:bg-amber-400/10 dark:text-amber-200 dark:ring-amber-400/20">
            <strong className="font-semibold">Mock data.</strong> Every number and app on this page is
            invented, for designing the layout. Nothing here reflects the real network.
          </div>
        ) : null
      }
    </WithSnapshot>
  )
}

type Grain = 'daily' | 'weekly'
type Range = '90' | '365' | 'all'

export function ActiveApps() {
  const [grain, setGrain] = useState<Grain>('weekly')
  const [range, setRange] = useState<Range>('365')
  return (
    <WithSnapshot>
      {(s) => {
        const weekly = s.activeApps.weekly
        const latest = weekly[weekly.length - 1]
        const source = grain === 'daily' ? s.activeApps.daily : weekly
        const perPoint = grain === 'daily' ? 1 : 7
        const visible = range === 'all' ? source : lastN(source, Math.ceil(Number(range) / perPoint))
        return (
          <div className="not-prose my-6">
            <div className="text-sm text-zinc-600 dark:text-zinc-400">
              Weekly active apps · week ending {formatDate(latest.date)}
            </div>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <div className="text-5xl font-semibold tracking-tight text-zinc-900 dark:text-white">
                {formatFull(latest.value)}
              </div>
              <Delta from={valueWeeksAgo(weekly, 52)} to={latest.value} period="vs a year ago" />
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <Segmented
                label="Period"
                value={grain}
                onChange={setGrain}
                options={[
                  { value: 'weekly', label: 'Weekly' },
                  { value: 'daily', label: 'Daily' },
                ]}
              />
              <Segmented
                label="Time range"
                value={range}
                onChange={setRange}
                options={[
                  { value: '90', label: '3 months' },
                  { value: '365', label: '1 year' },
                  { value: 'all', label: 'All' },
                ]}
              />
            </div>
            <div className="mt-4">
              <LineChart
                data={visible}
                unit="active apps"
                dateLabel={grain === 'daily' ? 'Day' : 'Week ending'}
                label={`${grain === 'daily' ? 'Daily' : 'Weekly'} active apps, ${formatDate(visible[0].date)} to ${formatDate(visible[visible.length - 1].date)}`}
              />
            </div>
          </div>
        )
      }}
    </WithSnapshot>
  )
}

export function NewAppsChart() {
  return (
    <WithSnapshot>
      {(s) => {
        const data = lastN(s.newAppsWeekly, 52)
        const total = data.slice(-4).reduce((a, p) => a + p.value, 0)
        return (
          <div className="not-prose my-6">
            <div className="text-sm text-zinc-600 dark:text-zinc-400">
              <span className="font-semibold text-zinc-900 dark:text-white">{formatFull(total)}</span> new
              apps in the last 4 weeks
            </div>
            <div className="mt-3">
              <ColumnChart data={data} unit="new apps" label="New apps each week, over the last year" />
            </div>
          </div>
        )
      }}
    </WithSnapshot>
  )
}

function AppIcon({ app }: { app: AppSummary }) {
  if (app.icon)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={app.icon} alt="" className="h-10 w-10 rounded-xl" />
  return (
    <div
      aria-hidden="true"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-sm font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
    >
      {app.name.slice(0, 2)}
    </div>
  )
}

function growthLabel(g: number) {
  return `${g >= 10 ? Math.round(g) : g.toFixed(1)}× in 4 weeks`
}

function TrendingCard({ app }: { app: TrendingApp }) {
  return (
    <a
      href={app.url}
      className="group flex flex-col gap-3 rounded-2xl p-4 ring-1 ring-zinc-900/10 transition hover:bg-zinc-50 dark:ring-white/10 dark:hover:bg-white/5"
    >
      <div className="flex items-center gap-3">
        <AppIcon app={app} />
        <div className="min-w-0">
          <div className="truncate font-semibold text-zinc-900 group-hover:underline dark:text-white">{app.name}</div>
          <div className="text-xs text-zinc-500 dark:text-zinc-400">{app.category}</div>
        </div>
      </div>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">{app.description}</p>
      <div className="mt-auto flex items-end justify-between gap-2">
        <div className="text-xs text-zinc-500 dark:text-zinc-400">
          <div className="font-medium text-emerald-700 dark:text-emerald-400">↑ {growthLabel(app.growth)}</div>
          <div>{app.weeklyAccounts} weekly accounts</div>
        </div>
        <Sparkline values={app.trend} />
      </div>
    </a>
  )
}

export function TrendingApps() {
  return (
    <WithSnapshot>
      {(s) => (
        <div className="not-prose my-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {s.trending.map((app) => (
            <TrendingCard key={app.id} app={app} />
          ))}
        </div>
      )}
    </WithSnapshot>
  )
}

export function NewThisMonth() {
  return (
    <WithSnapshot>
      {(s) => (
        <ul className="not-prose my-6 divide-y divide-zinc-900/5 rounded-2xl ring-1 ring-zinc-900/10 dark:divide-white/5 dark:ring-white/10">
          {s.newApps.map((app) => (
            <li key={app.id}>
              <a href={app.url} className="flex items-center gap-3 p-4 transition hover:bg-zinc-50 dark:hover:bg-white/5">
                <AppIcon app={app} />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-zinc-900 dark:text-white">{app.name}</div>
                  <div className="truncate text-sm text-zinc-600 dark:text-zinc-400">{app.description}</div>
                </div>
                <div className="hidden text-right text-xs text-zinc-500 sm:block dark:text-zinc-400">
                  <div>{app.category}</div>
                  <div>since {formatDate(app.firstSeen, { year: undefined })}</div>
                </div>
              </a>
            </li>
          ))}
        </ul>
      )}
    </WithSnapshot>
  )
}

export function NetworkStats() {
  return (
    <WithSnapshot>
      {(s) => (
        <div className="not-prose my-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatTile label="PDS hosts" series={s.network.pdsHosts} />
            <StatTile label="Accounts on independent PDSes" series={s.network.independentAccounts} />
            <StatTile label="Accounts publishing Lexicons" series={s.network.lexiconPublishers} />
          </div>
          <div className="mt-6 text-sm text-zinc-600 dark:text-zinc-400">Accounts on independent PDSes</div>
          <div className="mt-2">
            <LineChart
              data={lastN(s.network.independentAccounts, 52)}
              unit="accounts"
              dateLabel="Week ending"
              label="Accounts hosted on PDSes not operated by Bluesky, weekly, over the last year"
            />
          </div>
        </div>
      )}
    </WithSnapshot>
  )
}

export function PublishingStats() {
  return (
    <WithSnapshot>
      {(s) => (
        <div className="not-prose my-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <StatTile label="Standard.site documents" series={s.publishing.documents} />
            <StatTile
              label="Weekly clickthroughs to articles"
              series={s.publishing.clickthroughs}
              note="From link previews in the Bluesky app"
            />
          </div>
          <div className="mt-6 text-sm text-zinc-600 dark:text-zinc-400">Weekly clickthroughs to articles</div>
          <div className="mt-2">
            <ColumnChart
              data={lastN(s.publishing.clickthroughs, 52)}
              unit="clickthroughs"
              label="Weekly clickthroughs from the Bluesky app to Standard.site articles, over the last year"
            />
          </div>
        </div>
      )}
    </WithSnapshot>
  )
}

export function UpdatedAt() {
  return (
    <WithSnapshot>
      {(s) => (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Last updated {formatDate(s.generatedAt.slice(0, 10))}.
        </p>
      )}
    </WithSnapshot>
  )
}
