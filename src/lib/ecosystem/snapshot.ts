/**
 * The ecosystem stats snapshot: the one JSON document the scheduled stats job
 * (scripts/ecosystem-snapshot.mjs) writes to R2 and the /ecosystem page reads.
 * See docs/ecosystem-stats.md.
 *
 * Privacy contract: nothing here identifies an app or gives one app's usage.
 * Every number is an aggregate across apps, and active-app counts use a short,
 * capped list of thresholds (see `activeApps`).
 */

/** One point in a time series. `date` is the last day of the period (UTC). */
export interface Point {
  date: string // YYYY-MM-DD
  value: number
}

/** A period's counts at each of a list of thresholds (aligned by index). */
export interface ThresholdPoint {
  date: string // YYYY-MM-DD, the last day of the period
  values: number[]
}

/** One threshold's series out of a list of `ThresholdPoint`s. */
export const atThreshold = (points: ThresholdPoint[], index: number): Point[] =>
  points.map((p) => ({ date: p.date, value: p.values[index] ?? 0 }))

export interface EcosystemSnapshot {
  version: 1
  generatedAt: string // ISO 8601
  /** True only for the fixture used while designing the page. */
  mock?: boolean
  /** Registrable domains left out of every count (e.g. Bluesky's own app). */
  excludedApps?: string[]
  /**
   * Active apps, counted at several activity thresholds so the page can let
   * readers choose one. An app is active in a day or week if at least
   * `thresholds[i]` distinct accounts signed in with it; `values[i]` is how
   * many apps that was.
   *
   * The thresholds are a short, capped list on purpose: counts at arbitrary
   * high thresholds would reveal the biggest apps' exact usage.
   */
  activeApps: {
    thresholds: number[] // ascending
    /** The threshold the page shows first. One of `thresholds`. */
    defaultThreshold: number
    daily: ThresholdPoint[]
    weekly: ThresholdPoint[]
  }
  /** Distinct accounts that signed in with any app, per week. */
  appAccountsWeekly: Point[]
}
