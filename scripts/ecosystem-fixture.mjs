#!/usr/bin/env node

/**
 * Writes a MOCK ecosystem stats snapshot (src/lib/ecosystem/fixture.json) in
 * the shape of src/lib/ecosystem/snapshot.ts, for designing the /ecosystem
 * page before the real stats job exists.
 *
 * Every number and app here is invented. The output is seeded, so re-running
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
function series(n, step, from, to, { amp = 0.03, weekly = 0, round = true } = {}) {
  const out = []
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    const base = from * Math.pow(to / from, t * t * 0.4 + t * 0.6)
    const dow = new Date(`${day(-(n - 1 - i) * step)}T00:00:00Z`).getUTCDay()
    const weekend = weekly && (dow === 0 || dow === 6) ? 1 - weekly : 1
    const v = base * weekend * noise(amp)
    out.push({ date: day(-(n - 1 - i) * step), value: round ? Math.round(v) : v })
  }
  return out
}

const cumulative = (n, from, to) => {
  const out = series(n, 7, from, to, { amp: 0 })
  // keep it monotonic
  for (let i = 1; i < out.length; i++) out[i].value = Math.max(out[i].value, out[i - 1].value)
  return out
}

const trend = (growth) => {
  const pts = []
  let v = 1
  for (let i = 0; i < 12; i++) {
    v *= Math.pow(growth, 1 / 6) * noise(0.06)
    pts.push(v)
  }
  const lo = Math.min(...pts)
  const hi = Math.max(...pts)
  return pts.map((p) => +((p - lo) / (hi - lo || 1)).toFixed(3))
}

const apps = [
  ['matinee.example', 'Matinee', 'Film', 'Reviews, lists, and diaries for film lovers', '1K–10K', 2.4, -120],
  ['fulltime.example', 'Fulltime', 'Sports', 'Scores, schedules, and fan chatter by team', '10K–100K', 1.9, -300],
  ['inkwell.example', 'Inkwell', 'Publishing', 'A newsletter and blog platform', '10K–100K', 1.4, -400],
  ['setlist.example', 'Setlist', 'Music', 'Share what you are listening to, live', '1K–10K', 1.8, -90],
  ['switchback.example', 'Switchback', 'Fitness', 'Log rides and runs, follow friends', '1K–10K', 1.6, -200],
  ['darkroom.example', 'Darkroom', 'Photos', 'Photo sharing with full-resolution originals', '10K–100K', 1.3, -500],
  ['rsvp.example', 'RSVP', 'Events', 'Events and invitations', '100–1K', 2.9, -40],
  ['patchwork.example', 'Patchwork', 'Developer tools', 'Code collaboration on atproto', '1K–10K', 1.5, -250],
]

const newApps = [
  ['stacks.example', 'Stacks', 'Books', 'Track what you read and swap recommendations', -6],
  ['pantry.example', 'Pantry', 'Food', 'Recipes you can fork and remix', -9],
  ['tidepool.example', 'Tidepool', 'Community', 'Small, invite-only groups', -13],
  ['marginalia.example', 'Marginalia', 'Publishing', 'Annotations and highlights for the web', -17],
  ['wayfarer.example', 'Wayfarer', 'Travel', 'Trip logs and maps', -22],
  ['quorum.example', 'Quorum', 'Developer tools', 'Polls and lightweight voting', -27],
]

const summary = ([id, name, category, description], firstSeenOffset) => ({
  id,
  name,
  url: `https://${id}`,
  category,
  description,
  firstSeen: day(firstSeenOffset),
})

const snapshot = {
  version: 1,
  generatedAt: `${day(0)}T06:00:00.000Z`,
  mock: true,
  activeApps: {
    daily: series(365, 1, 310, 980, { amp: 0.04, weekly: 0.12 }),
    weekly: series(104, 7, 260, 1540, { amp: 0.025 }),
  },
  newAppsWeekly: series(104, 7, 18, 74, { amp: 0.22 }),
  network: {
    pdsHosts: series(104, 7, 1900, 5100, { amp: 0.01 }),
    independentAccounts: series(104, 7, 41000, 168000, { amp: 0.01 }),
    lexiconPublishers: series(104, 7, 60, 1240, { amp: 0.02 }),
  },
  publishing: {
    documents: cumulative(104, 9000, 412000),
    clickthroughs: series(104, 7, 3000, 96000, { amp: 0.08 }),
  },
  trending: apps
    .map(([id, name, category, description, band, growth, first]) => ({
      ...summary([id, name, category, description], first),
      weeklyAccounts: band,
      growth,
      trend: trend(growth),
    }))
    .sort((a, b) => b.growth - a.growth),
  newApps: newApps.map(([id, name, category, description, first]) =>
    summary([id, name, category, description], first),
  ),
}

fs.writeFileSync(OUT, JSON.stringify(snapshot, null, 2) + '\n')
console.log(`wrote ${path.relative(process.cwd(), OUT)}`)
