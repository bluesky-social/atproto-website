#!/usr/bin/env node

/**
 * Builds the ecosystem stats snapshot (the shape in src/lib/ecosystem/snapshot.ts)
 * and publishes it to R2, where the /ecosystem page fetches it at runtime. Runs
 * daily in GitHub Actions (.github/workflows/ecosystem-snapshot.yml); publishing
 * data never involves a site build or deploy. Overview: docs/ecosystem-stats.md.
 *
 * Everything in it comes from OAuth sign-in events in BigQuery: active apps
 * (daily and weekly, at several activity thresholds) and weekly accounts using
 * apps.
 *
 * Incremental: the job reads the published snapshot back and only recomputes
 * the most recent days and weeks, plus any gap since the last run. It rebuilds
 * the full history on the first run, when THRESHOLDS change, or with --full.
 *
 * Usage:
 *   node --env-file-if-exists=.env scripts/ecosystem-snapshot.mjs [--full] [--dry-run] [--out file]
 *
 *   --full     recompute the whole history instead of the recent window
 *   --dry-run  don't upload (use --out to look at the result)
 *   --out      also write the snapshot JSON to this local path
 *
 * Environment:
 *   ECOSYSTEM_EVENTS_TABLE   BigQuery table of sign-in events, as project.dataset.table.
 *                            Required. Kept out of the repo on purpose.
 *   ECOSYSTEM_BQ_PROJECT     project that runs (and pays for) the query job.
 *                            Default: bskysocial
 *   ECOSYSTEM_DEFAULT_THRESHOLD
 *                            threshold the page shows first; one of THRESHOLDS.
 *                            Default: 1 (every app)
 *   ECOSYSTEM_SNAPSHOT_URL   public URL (or local path) of the published snapshot,
 *                            read back for incremental runs.
 *                            Default: $R2_PUBLIC_BASE/ecosystem/snapshot.json
 *   CLOUDFLARE_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET,
 *   R2_PUBLIC_BASE           where to upload (not needed with --dry-run)
 *
 * BigQuery auth uses Application Default Credentials: `gcloud auth
 * application-default login` locally, a service account in CI.
 */

import fs from 'fs'
import { parseArgs } from 'util'

/**
 * Minimum distinct accounts for an app to count as active in a day or week.
 * The page has a slider over these. Keep the list short and capped: counts at
 * arbitrary high thresholds would reveal the biggest apps' exact usage (the
 * highest threshold one app clears IS its account count). Changing this list
 * triggers a full rebuild on the next run.
 */
const THRESHOLDS = [1, 2, 3, 5, 10, 25, 50, 100, 250, 500, 1000]

/**
 * Registrable domains never counted as apps. Bluesky's own app doesn't sign in
 * over OAuth today, but if it ever does, it would swamp "accounts using apps".
 */
const EXCLUDED_APPS = ['bsky.app']

const DAILY_DAYS = 365
const WEEKLY_WEEKS = 104
// Recompute this much even on incremental runs, so late-arriving events and
// a partially ingested last day settle.
const RECOMPUTE_DAYS = 14
const RECOMPUTE_WEEKS = 2
const PREFIX = 'ecosystem'
// Refuse a query that would scan more than this (bytes). A full rebuild is ~400 GB.
const MAX_BYTES_BILLED = String(1e12)

const { values: args } = parseArgs({
  options: {
    full: { type: 'boolean', default: false },
    'dry-run': { type: 'boolean', default: false },
    out: { type: 'string' },
  },
})

// --- config ------------------------------------------------------------------

const env = (k) => process.env[k]?.trim() || undefined

function fail(msg) {
  console.error(`ecosystem-snapshot: ${msg}`)
  process.exit(1)
}

const TABLE = env('ECOSYSTEM_EVENTS_TABLE')
if (!TABLE || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(TABLE)) {
  fail('set ECOSYSTEM_EVENTS_TABLE to the events table, as project.dataset.table')
}
const BQ_PROJECT = env('ECOSYSTEM_BQ_PROJECT') ?? 'bskysocial'
const DEFAULT_THRESHOLD = Number(env('ECOSYSTEM_DEFAULT_THRESHOLD') ?? 1)
if (!THRESHOLDS.includes(DEFAULT_THRESHOLD)) {
  fail(`ECOSYSTEM_DEFAULT_THRESHOLD must be one of ${THRESHOLDS.join(', ')}`)
}

const R2_PUBLIC_BASE = env('R2_PUBLIC_BASE')?.replace(/\/$/, '')
const SNAPSHOT_URL =
  env('ECOSYSTEM_SNAPSHOT_URL') ?? (R2_PUBLIC_BASE ? `${R2_PUBLIC_BASE}/${PREFIX}/snapshot.json` : undefined)

// --- dates (all UTC, YYYY-MM-DD) ---------------------------------------------

const addDays = (date, n) => {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
const maxDate = (a, b) => (a > b ? a : b)
const minDate = (a, b) => (a < b ? a : b)

const today = new Date().toISOString().slice(0, 10)
// Only complete days and weeks. Weeks run Monday to Sunday and are dated by
// their Sunday, matching `date` in the snapshot (the last day of the period).
const lastDay = addDays(today, -1)
const lastSunday = addDays(lastDay, -new Date(`${lastDay}T00:00:00Z`).getUTCDay())
const dailyStart = addDays(lastDay, -(DAILY_DAYS - 1))
const weeklyStart = addDays(lastSunday, -(WEEKLY_WEEKS - 1) * 7) // a Sunday

// --- previous snapshot -------------------------------------------------------

async function loadPrevious() {
  if (!SNAPSHOT_URL) return null
  // A local path works too, for testing an incremental run.
  if (!/^https?:/.test(SNAPSHOT_URL)) return JSON.parse(fs.readFileSync(SNAPSHOT_URL, 'utf8'))
  const r = await fetch(SNAPSHOT_URL, { cache: 'no-store' })
  if (r.status === 404 || r.status === 403) return null // first run
  if (!r.ok) fail(`couldn't read the previous snapshot (${SNAPSHOT_URL}): HTTP ${r.status}`)
  return r.json()
}

const prev = await loadPrevious()

// Reuse the previous series only if it's real data computed the same way.
const reusable =
  !args.full &&
  prev &&
  !prev.mock &&
  Array.isArray(prev.appAccountsWeekly) &&
  JSON.stringify(prev.activeApps?.thresholds) === JSON.stringify(THRESHOLDS) &&
  JSON.stringify(prev.excludedApps) === JSON.stringify(EXCLUDED_APPS)

// Recompute from the recent window, or from the day after the last point we
// have if the job hasn't run for a while, whichever is earlier.
const resumeFrom = (points, start, recompute, step) => {
  if (!reusable || !points?.length) return start
  const afterLast = addDays(points[points.length - 1].date, step)
  return maxDate(start, minDate(recompute, afterLast))
}
const dailyFrom = resumeFrom(prev?.activeApps?.daily, dailyStart, addDays(lastDay, -(RECOMPUTE_DAYS - 1)), 1)
// The Sunday ending the first week to recompute, and the Monday it starts.
const weeklyFrom = resumeFrom(
  prev?.activeApps?.weekly,
  weeklyStart,
  addDays(lastSunday, -(RECOMPUTE_WEEKS - 1) * 7),
  7,
)
const weeklyFromMonday = addDays(weeklyFrom, -6)

// --- BigQuery ----------------------------------------------------------------

// Apps are OAuth clients grouped by registrable domain, so an app's web and
// mobile clients count once. Local development clients are excluded.
//
// One pass over the events serves everything: dedupe to (day, app, account)
// first, then count accounts per app per day and per week and count apps at
// each threshold, plus distinct accounts per week across all apps. Only
// created_at, oauth_client_id and user_did are read.
const QUERY = `
WITH day_accounts AS (
  SELECT DISTINCT day, app, user_did
  FROM (
    SELECT
      DATE(created_at) AS day,
      COALESCE(NET.REG_DOMAIN(oauth_client_id), oauth_client_id) AS app,
      user_did
    FROM \`${TABLE}\`
    WHERE created_at >= TIMESTAMP(@scan_start)
      AND created_at < TIMESTAMP_ADD(TIMESTAMP(@last_day), INTERVAL 1 DAY)
      AND oauth_client_id IS NOT NULL
      AND NOT STARTS_WITH(oauth_client_id, 'http://localhost')
      AND NOT STARTS_WITH(oauth_client_id, 'http://127.0.0.1')
  )
  WHERE app NOT IN UNNEST(@excluded_apps)
),
per_app AS (
  SELECT 'daily' AS grain, day AS period_end, app, COUNT(*) AS accounts
  FROM day_accounts
  WHERE day >= @daily_from
  GROUP BY period_end, app
  UNION ALL
  SELECT 'weekly', DATE_ADD(DATE_TRUNC(day, WEEK(MONDAY)), INTERVAL 6 DAY), app, COUNT(DISTINCT user_did)
  FROM day_accounts
  WHERE day BETWEEN @weekly_from AND @last_sunday
  GROUP BY 2, app
),
counts AS (
  SELECT grain, period_end, i, COUNTIF(accounts >= t) AS apps
  FROM per_app CROSS JOIN UNNEST(@thresholds) AS t WITH OFFSET AS i
  GROUP BY grain, period_end, i
)
SELECT * FROM (
  SELECT grain, FORMAT_DATE('%F', period_end) AS date, ARRAY_AGG(apps ORDER BY i) AS vals
  FROM counts
  GROUP BY grain, period_end
  UNION ALL
  SELECT 'accounts', FORMAT_DATE('%F', DATE_ADD(DATE_TRUNC(day, WEEK(MONDAY)), INTERVAL 6 DAY)), [COUNT(DISTINCT user_did)]
  FROM day_accounts
  WHERE day BETWEEN @weekly_from AND @last_sunday
  GROUP BY 2
)
ORDER BY grain, date`

const { BigQuery } = await import('@google-cloud/bigquery')
const bq = new BigQuery({ projectId: BQ_PROJECT })
const [job] = await bq.createQueryJob({
  query: QUERY,
  params: {
    scan_start: minDate(dailyFrom, weeklyFromMonday),
    last_day: lastDay,
    daily_from: dailyFrom,
    weekly_from: weeklyFromMonday,
    last_sunday: lastSunday,
    thresholds: THRESHOLDS,
    excluded_apps: EXCLUDED_APPS,
  },
  types: { thresholds: ['INT64'], excluded_apps: ['STRING'] },
  location: 'US',
  maximumBytesBilled: MAX_BYTES_BILLED,
})
const [rows] = await job.getQueryResults()
const [meta] = await job.getMetadata()
const gb = Number(meta.statistics?.totalBytesProcessed ?? 0) / 1e9
console.log(`query: ${rows.length} rows, ${gb.toFixed(1)} GB processed`)

const fresh = { daily: [], weekly: [], accounts: [] }
for (const r of rows) {
  const values = r.vals.map(Number)
  fresh[r.grain].push(r.grain === 'accounts' ? { date: r.date, value: values[0] } : { date: r.date, values })
}

/** Previous points (if reusable) overlaid with fresh ones, trimmed to the window. */
function merge(old, recent, start, end) {
  const byDate = new Map()
  if (reusable) for (const p of old ?? []) byDate.set(p.date, p)
  for (const p of recent) byDate.set(p.date, p)
  return [...byDate.values()]
    .filter((p) => p.date >= start && p.date <= end)
    .sort((a, b) => a.date.localeCompare(b.date))
}

// --- assemble ----------------------------------------------------------------

const snapshot = {
  version: 1,
  generatedAt: new Date().toISOString(),
  excludedApps: EXCLUDED_APPS,
  activeApps: {
    thresholds: THRESHOLDS,
    defaultThreshold: DEFAULT_THRESHOLD,
    daily: merge(prev?.activeApps?.daily, fresh.daily, dailyStart, lastDay),
    weekly: merge(prev?.activeApps?.weekly, fresh.weekly, weeklyStart, lastSunday),
  },
  appAccountsWeekly: merge(prev?.appAccountsWeekly, fresh.accounts, weeklyStart, lastSunday),
}

const { daily: d, weekly: w } = snapshot.activeApps
const accounts = snapshot.appAccountsWeekly
if (!d.length || !w.length || !accounts.length) fail('a series came back empty; not publishing')
const at = THRESHOLDS.indexOf(DEFAULT_THRESHOLD)
console.log(
  `active apps (≥${DEFAULT_THRESHOLD} accounts): ${d.at(-1).values[at]} on ${d.at(-1).date}, ` +
    `${w.at(-1).values[at]} in the week ending ${w.at(-1).date}; ` +
    `${accounts.at(-1).value} accounts using apps that week ` +
    `(${d.length} days, ${w.length} weeks, ${reusable ? 'incremental' : 'full rebuild'})`,
)

// The weekly file also carries accounts using apps, by week.
const accountsByWeek = new Map(accounts.map((p) => [p.date, p.value]))
const csv = (points, dateCol, extra) =>
  [
    [dateCol, ...THRESHOLDS.map((t) => `apps_min_${t}_accounts`), ...(extra ? [extra.name] : [])].join(','),
    ...points.map((p) => [p.date, ...p.values, ...(extra ? [extra.get(p.date) ?? ''] : [])].join(',')),
  ].join('\n') + '\n'
const files = {
  'snapshot.json': { body: JSON.stringify(snapshot), type: 'application/json' },
  'active-apps-daily.csv': { body: csv(d, 'date'), type: 'text/csv' },
  'active-apps-weekly.csv': {
    body: csv(w, 'week_ending', { name: 'accounts_using_apps', get: (date) => accountsByWeek.get(date) }),
    type: 'text/csv',
  },
}

if (args.out) {
  fs.writeFileSync(args.out, JSON.stringify(snapshot, null, 2) + '\n')
  console.log(`wrote ${args.out}`)
}

if (args['dry-run']) {
  console.log('dry run: not uploading')
  process.exit(0)
}

// --- upload ------------------------------------------------------------------

const required = ['CLOUDFLARE_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET']
const missing = required.filter((k) => !env(k))
if (missing.length) fail(`set ${missing.join(', ')} to upload (or pass --dry-run)`)

const { S3Client, PutObjectCommand } = await import('@aws-sdk/client-s3')
const s3 = new S3Client({
  region: 'auto', // R2 ignores it, the SDK requires it
  endpoint: `https://${env('CLOUDFLARE_ACCOUNT_ID')}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: env('R2_ACCESS_KEY_ID'), secretAccessKey: env('R2_SECRET_ACCESS_KEY') },
})
try {
  for (const [name, { body, type }] of Object.entries(files)) {
    const Key = `${PREFIX}/${name}`
    await s3.send(
      new PutObjectCommand({
        Bucket: env('R2_BUCKET'),
        Key,
        Body: body,
        ContentType: `${type}; charset=utf-8`,
        CacheControl: 'public, max-age=300',
      }),
    )
    console.log(`uploaded ${R2_PUBLIC_BASE ? `${R2_PUBLIC_BASE}/${Key}` : Key}`)
  }
} finally {
  s3.destroy()
}
