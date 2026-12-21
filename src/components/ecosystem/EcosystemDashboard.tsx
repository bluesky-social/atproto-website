'use client'

import clsx from 'clsx'
import { useEffect, useState } from 'react'
import { atThreshold, type EcosystemSnapshot, type Point } from '@/lib/ecosystem/snapshot'
import fixture from '@/lib/ecosystem/fixture.json'
import { Delta, LineChart, formatDate, formatFull } from './charts'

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
            <strong className="font-semibold">Mock data.</strong> Every number on this page is invented, for
            designing the layout. Nothing here reflects the real network.
          </div>
        ) : null
      }
    </WithSnapshot>
  )
}

type Grain = 'daily' | 'weekly'
type Range = '90' | '365' | 'all'

function ThresholdSlider({
  thresholds,
  index,
  onChange,
}: {
  thresholds: number[]
  index: number
  onChange: (i: number) => void
}) {
  const label = (t: number) => `${formatFull(t)} account${t === 1 ? '' : 's'}`
  return (
    <div className="mt-6">
      <label htmlFor="active-apps-threshold" className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-zinc-600 dark:text-zinc-400">Count an app once it has at least</span>
        <span className="font-semibold text-zinc-900 dark:text-white">{label(thresholds[index])}</span>
      </label>
      <input
        id="active-apps-threshold"
        type="range"
        min={0}
        max={thresholds.length - 1}
        step={1}
        value={index}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-valuetext={`at least ${label(thresholds[index])}`}
        className="mt-2 w-full accent-zinc-900 dark:accent-white"
      />
      <div aria-hidden className="mt-1 flex justify-between text-xs text-zinc-500 dark:text-zinc-400">
        <span>{formatFull(thresholds[0])}</span>
        <span>{formatFull(thresholds[thresholds.length - 1])}</span>
      </div>
    </div>
  )
}

export function ActiveApps() {
  const [grain, setGrain] = useState<Grain>('weekly')
  const [range, setRange] = useState<Range>('365')
  // Index into the snapshot's thresholds; null until the reader moves the slider.
  const [picked, setPicked] = useState<number | null>(null)
  return (
    <WithSnapshot>
      {(s) => {
        const { thresholds, defaultThreshold } = s.activeApps
        const at = picked ?? Math.max(0, thresholds.indexOf(defaultThreshold))
        const minAccounts = thresholds[at]
        const weekly = atThreshold(s.activeApps.weekly, at)
        const latest = weekly[weekly.length - 1]
        const source = grain === 'daily' ? atThreshold(s.activeApps.daily, at) : weekly
        const perPoint = grain === 'daily' ? 1 : 7
        const visible = range === 'all' ? source : lastN(source, Math.ceil(Number(range) / perPoint))
        return (
          <div className="not-prose my-6">
            <div className="text-sm text-zinc-600 dark:text-zinc-400">
              Weekly active Atmosphere apps with {formatFull(minAccounts)}+ account{minAccounts === 1 ? '' : 's'} · week
              ending {formatDate(latest.date)}
            </div>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <div className="text-5xl font-semibold tracking-tight text-zinc-900 dark:text-white">
                {formatFull(latest.value)}
              </div>
              <Delta from={valueWeeksAgo(weekly, 52)} to={latest.value} period="vs a year ago" />
            </div>
            <ThresholdSlider thresholds={thresholds} index={at} onChange={setPicked} />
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
                unit="active Atmosphere apps"
                dateLabel={grain === 'daily' ? 'Day' : 'Week ending'}
                label={`${grain === 'daily' ? 'Daily' : 'Weekly'} active Atmosphere apps, ${formatDate(visible[0].date)} to ${formatDate(visible[visible.length - 1].date)}`}
              />
            </div>
          </div>
        )
      }}
    </WithSnapshot>
  )
}

export function AppAccounts() {
  return (
    <WithSnapshot>
      {(s) => {
        const weekly = s.appAccountsWeekly
        const latest = weekly[weekly.length - 1]
        const visible = lastN(weekly, 52)
        return (
          <div className="not-prose my-6">
            <div className="text-sm text-zinc-600 dark:text-zinc-400">
              Accounts using Atmosphere apps · week ending {formatDate(latest.date)}
            </div>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <div className="text-5xl font-semibold tracking-tight text-zinc-900 dark:text-white">
                {formatFull(latest.value)}
              </div>
              <Delta from={valueWeeksAgo(weekly, 52)} to={latest.value} period="vs a year ago" />
            </div>
            <div className="mt-6">
              <LineChart
                data={visible}
                unit="accounts"
                dateLabel="Week ending"
                label={`Accounts that signed in with at least one Atmosphere app each week, ${formatDate(visible[0].date)} to ${formatDate(latest.date)}`}
              />
            </div>
          </div>
        )
      }}
    </WithSnapshot>
  )
}

const COMMUNITY_STATS: { name: string; by?: string; href: string; description: string }[] = [
  {
    name: "Kuba's Stats",
    href: 'https://blue.mackuba.eu/stats/',
    description: 'How decentralized the network is becoming: accounts and activity on PDSes beyond Bluesky.',
  },
  {
    name: "Jaz' Stats",
    href: 'https://bsky.jazco.dev/stats',
    description: 'How often people post, like and follow, with history going back to the start of the network.',
  },
  {
    name: 'UFOs',
    by: 'Microcosm',
    href: 'https://ufos.microcosm.blue/',
    description: 'New, popular and trending Lexicons used by apps across the network.',
  },
  {
    name: 'Lexicon Garden',
    by: 'Nick Gerakines',
    href: 'https://lexicon.garden/',
    description: 'New, popular and trending Lexicons used by apps across the network, plus tools to browse and validate them.',
  },
]

/** Links to community-run stats sites. Static: doesn't depend on the snapshot. */
export function CommunityStats() {
  return (
    <div className="not-prose my-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
      {COMMUNITY_STATS.map((site) => (
        <a
          key={site.href}
          href={site.href}
          className="group flex flex-col gap-2 rounded-2xl p-4 ring-1 ring-zinc-900/10 transition hover:bg-zinc-50 dark:ring-white/10 dark:hover:bg-white/5"
        >
          <div>
            <div className="font-semibold text-zinc-900 group-hover:underline dark:text-white">
              {site.name} <span aria-hidden="true">↗</span>
            </div>
            {site.by && <div className="text-xs text-zinc-500 dark:text-zinc-400">by {site.by}</div>}
          </div>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{site.description}</p>
          <div className="mt-auto text-xs text-zinc-500 dark:text-zinc-400">{new URL(site.href).host}</div>
        </a>
      ))}
    </div>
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
