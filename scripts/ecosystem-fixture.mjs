#!/usr/bin/env node

/**
 * Writes a MOCK ecosystem stats snapshot (src/lib/ecosystem/fixture.json) in
 * the shape of src/lib/ecosystem/snapshot.ts. The /ecosystem page shows it,
 * behind a "mock data" notice, whenever NEXT_PUBLIC_ECOSYSTEM_SNAPSHOT_URL is
 * unset (local dev, design work).
 *
 * Every number here is invented. The output is seeded, so re-running
 * produces the same file.
 *
 * Usage: node scripts/ecosystem-fixture.mjs [end date YYYY-MM-DD]
 */

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const OUT = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '../src/lib/ecosystem/fixture.json',
)
// A Sunday, so weekly points line up with the real job's weeks.
const END = new Date(`${process.argv[2] ?? '2026-12-13'}T00:00:00Z`)

// mulberry32: small seeded PRNG
let s = 20261214
const rand = () => {
  s |= 0
  s = (s + 0x6d2b79f5) | 0
  let t = Math.imul(s ^ (s >>> 15), 1 | s)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const noise = (amp) => 1 + (rand() * 2 - 1) * amp

const day = (offset) => {
  const d = new Date(END)
  d.setUTCDate(d.getUTCDate() + offset)
  return d.toISOString().slice(0, 10)
}

// A smooth growth curve from `from` to `to` over n points, with noise.
function series(n, step, from, to, { amp = 0.03, weekly = 0 } = {}) {
  const out = []
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    const base = from * Math.pow(to / from, t * t * 0.4 + t * 0.6)
    const dow = new Date(`${day(-(n - 1 - i) * step)}T00:00:00Z`).getUTCDay()
    const weekend = weekly && (dow === 0 || dow === 6) ? 1 - weekly : 1
    out.push({ date: day(-(n - 1 - i) * step), value: Math.round(base * weekend * noise(amp)) })
  }
  return out
}

// Same thresholds as scripts/ecosystem-snapshot.mjs. Each threshold keeps
// roughly this share of the apps at threshold 1 (shape taken from real data).
const THRESHOLDS = [1, 2, 3, 5, 10, 25, 50, 100, 250, 500, 1000]
const SHARE = [1, 0.45, 0.32, 0.24, 0.15, 0.1, 0.072, 0.052, 0.034, 0.024, 0.016]
const byThreshold = (points) =>
  points.map((p) => {
    const values = []
    for (const share of SHARE) {
      const v = Math.round(p.value * share * noise(0.02))
      // never more apps at a higher threshold
      values.push(values.length ? Math.min(v, values[values.length - 1]) : v)
    }
    return { date: p.date, values }
  })

const snapshot = {
  version: 1,
  generatedAt: `${day(0)}T06:00:00.000Z`,
  mock: true,
  activeApps: {
    thresholds: THRESHOLDS,
    defaultThreshold: 1,
    daily: byThreshold(series(365, 1, 900, 1400, { amp: 0.04, weekly: 0.12 })),
    weekly: byThreshold(series(104, 7, 1100, 2000, { amp: 0.025 })),
  },
  appAccountsWeekly: series(104, 7, 21000, 70000, { amp: 0.03 }),
}

fs.writeFileSync(OUT, JSON.stringify(snapshot, null, 2) + '\n')
console.log(`wrote ${path.relative(process.cwd(), OUT)}`)
