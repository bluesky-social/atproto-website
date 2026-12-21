# Ecosystem stats (/ecosystem)

The `/ecosystem` page shows how the atproto ecosystem is growing. Its numbers
come from one JSON file, the **snapshot**, which a scheduled job publishes to
R2. The page fetches the snapshot in the browser, so new data never needs a
commit, a site build or a deploy.

```
BigQuery (sign-in events) ──► scripts/ecosystem-snapshot.mjs ──► R2: ecosystem/snapshot.json ──► /ecosystem (browser fetch)
                               (GitHub Actions, daily 06:30 UTC)    ecosystem/active-apps-*.csv
```

| Piece | Where |
|---|---|
| Snapshot format (the contract between the job and the page) | `src/lib/ecosystem/snapshot.ts` |
| Job that builds and uploads it | `scripts/ecosystem-snapshot.mjs` (`npm run ecosystem:snapshot`) |
| Schedule | `.github/workflows/ecosystem-snapshot.yml` |
| Page and charts | `src/app/[locale]/ecosystem/en.mdx`, `src/components/ecosystem/` |
| Mock data for design work | `scripts/ecosystem-fixture.mjs` → `src/lib/ecosystem/fixture.json` (`npm run ecosystem:fixture`) |

## What's on the page

The page is deliberately short. It shows the two things only Bluesky's
sign-in data can show, and links to community-run stats sites for everything
else (daily activity, record types, Lexicons):

1. **Active apps**, daily and weekly, with a threshold slider.
2. **Accounts using apps**: distinct accounts that signed in to at least one
   app each week.
3. **More stats from the community**: link cards, a static list in
   `CommunityStats` in `EcosystemDashboard.tsx`.

Both charts come from the same BigQuery query. When the page uses the mock
fixture (no `NEXT_PUBLIC_ECOSYSTEM_SNAPSHOT_URL`), it shows a "mock data"
notice.

## How it's counted

- An **app** is an OAuth client, grouped by registrable domain
  (`NET.REG_DOMAIN`), so an app's web and mobile clients count once. That
  includes scheduling tools and integrations (Hootsuite, IFTTT, Discord…), not
  just atproto-native apps. Localhost and 127.0.0.1 development clients are
  left out, and so is everything in `EXCLUDED_APPS` (Bluesky's own
  `bsky.app`, which would swamp "accounts using apps" if it ever moved to
  OAuth). Changing that list triggers a full rebuild.
- Don't publish accounts using apps as a share of *all* sign-ins. The
  denominator (several million accounts a week, mostly the Bluesky app) is
  effectively a Bluesky activity figure.
- An app is **active** in a day or week if at least N distinct accounts signed
  in with it. Weeks run Monday to Sunday, dated by the Sunday.
- The job counts apps at each threshold in `THRESHOLDS` (1 up to 1,000), and
  the page has a slider over them. `ECOSYSTEM_DEFAULT_THRESHOLD` (default 1, every app)
  picks where the slider starts.
- **Privacy:** the threshold list stops at 1,000 on purpose. A count at an
  arbitrary high threshold would reveal the biggest apps' exact usage, since
  the highest threshold one app still clears *is* its account count. Don't
  add uncapped or fine-grained high thresholds.

## Cost and incremental runs

Counting distinct accounts scans the events table's `created_at`,
`oauth_client_id` and `user_did` columns, about 3.6 GB per week of data.

- A **daily run** reads the published snapshot back and recomputes only the
  last 14 days and 2 weeks (plus any gap if runs were missed): about 7 GB.
- A **full rebuild** (two years) scans about 400 GB. It happens on the first
  run, when `THRESHOLDS` changes, or when you pass `--full` (also a checkbox
  on the workflow's manual "Run workflow" button).
- Each query refuses to scan more than 1 TB.

## Running it locally

1. `gcloud auth login` and `gcloud auth application-default login`, as an
   account that can run BigQuery jobs in `bskysocial` and read the events table.
2. In `.env`, set `ECOSYSTEM_EVENTS_TABLE` (ask the data or SRE team for the
   table name; it's kept out of this public repo) and, to upload, the `R2_*`
   values described in `.env.example`.
3. Run:
   ```sh
   npm run ecosystem:snapshot -- --dry-run --out snapshot.json   # look, don't upload
   npm run ecosystem:snapshot                                   # build and upload
   ```

To point a local dev server at the real snapshot, set
`NEXT_PUBLIC_ECOSYSTEM_SNAPSHOT_URL` to its public URL in `.env` and restart.
Without it the page uses the mock fixture.

## One-time setup for the scheduled job

1. **Service account for CI.** It needs `roles/bigquery.jobUser` on
   `bskysocial` and read access to the events table. Run jobs in `bskysocial`,
   not `bskysocial-agent`: that project is on BigQuery Standard Edition, which
   refuses to query any table with column-level policy tags (the events table
   has one, on `ip`), even when the query doesn't read that column. The
   workflow authenticates with workload identity federation, so no key is
   stored in GitHub.
2. **GitHub repository settings** (Settings → Secrets and variables → Actions):
   - Variables: `GCP_WORKLOAD_IDENTITY_PROVIDER`, `GCP_SERVICE_ACCOUNT`,
     `R2_PUBLIC_BASE`, and optionally `ECOSYSTEM_BQ_PROJECT`,
     `ECOSYSTEM_DEFAULT_THRESHOLD`
   - Secrets: `ECOSYSTEM_EVENTS_TABLE`, `CLOUDFLARE_ACCOUNT_ID`,
     `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`
3. **CORS on the R2 bucket**, so browsers on atproto.com (and preview and
   local origins) may `GET` the snapshot from the R2 public domain.
4. **Cloudflare Pages:** set `NEXT_PUBLIC_ECOSYSTEM_SNAPSHOT_URL` to the
   snapshot's public URL, for production and preview. It's read at build time,
   so this one change needs a redeploy; data updates after that don't.

## Gotchas

- `bq` on Windows (`bq.cmd`) truncates a multi-line query at the first newline,
  and stdin piping is unreliable from both PowerShell and Git Bash. Pass
  queries as one line, or just use the Node script.
- The page only ever shows real data when `NEXT_PUBLIC_ECOSYSTEM_SNAPSHOT_URL`
  is set. If that fetch fails it shows "unavailable" instead of falling back
  to mock data.
