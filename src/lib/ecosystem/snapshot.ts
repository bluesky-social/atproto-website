/**
 * The ecosystem stats snapshot: the one JSON document the scheduled stats job
 * writes (to R2) and the /ecosystem page reads.
 *
 * Privacy contract: per-app numbers only ever appear as a band label
 * (`AccountsBand`), computed by the job. Raw per-app counts never leave the
 * pipeline, so they can't leak through this file.
 */

/** One point in a time series. `date` is the last day of the period (UTC). */
export interface Point {
  date: string // YYYY-MM-DD
  value: number
}

export const ACCOUNTS_BANDS = ['10–100', '100–1K', '1K–10K', '10K–100K', '100K+'] as const
export type AccountsBand = (typeof ACCOUNTS_BANDS)[number]

export interface AppSummary {
  /** Stable id: the app's registrable domain, e.g. `example.com`. */
  id: string
  name: string
  url: string
  /** Path or URL to a square icon. Optional; the page falls back to initials. */
  icon?: string
  category: string
  description: string
  /** First day the app crossed the activity threshold. */
  firstSeen: string // YYYY-MM-DD
}

export interface TrendingApp extends AppSummary {
  /** Weekly active accounts, as a band. */
  weeklyAccounts: AccountsBand
  /** Weekly active accounts over the last 4 weeks ÷ the 4 weeks before. */
  growth: number
  /** 12 weekly points, normalized to 0–1, for the card sparkline only. */
  trend: number[]
}

export interface EcosystemSnapshot {
  version: 1
  generatedAt: string // ISO 8601
  /** True for the fixture used while designing the page. */
  mock?: boolean
  /** Apps above the activity threshold (see methodology on the page). */
  activeApps: {
    daily: Point[]
    weekly: Point[]
  }
  /** Apps crossing the activity threshold for the first time, per week. */
  newAppsWeekly: Point[]
  /** Public network metrics, weekly, from the relay. */
  network: {
    pdsHosts: Point[]
    /** Accounts hosted on PDSes not operated by Bluesky. */
    independentAccounts: Point[]
    /** Accounts that have published at least one Lexicon schema record. */
    lexiconPublishers: Point[]
  }
  /** Long-form publishing, weekly. */
  publishing: {
    /** Standard.site document records on the network (cumulative). */
    documents: Point[]
    /** Clickthroughs to Standard.site documents from the Bluesky app. */
    clickthroughs: Point[]
  }
  trending: TrendingApp[]
  newApps: AppSummary[]
}
