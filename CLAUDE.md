# MyPace Performance — Athlete Monitor

Next.js + Supabase athlete-monitoring app for MyPace Performance (sprint/speed coaching,
Breda NL). Replaces an earlier Claude-artifact version that failed on publish
(`window.storage` errors) — this is a fully standalone deployment with a real database.

## Architecture

- **Framework**: Next.js 14 (App Router), plain JavaScript (no TypeScript), React 18.
- **Styling**: Tailwind CSS, inline utility classes only (no component library). Brand
  colors defined in `tailwind.config.js`: dark navy background (`bg` `#0B1B24`), teal
  panels (`panel` `#10333A`), lime accent (`lime` `#C7F23D`), grey-blue subtext
  (`subtext` `#7E9296`), light text (`fg` `#EEF3F1`).
- **Database**: Supabase (Postgres), accessed directly from the browser via
  `@supabase/supabase-js` (`lib/supabaseClient.js`). No server-side API routes — every
  page is a client component that calls `lib/api.js` functions directly against
  Supabase.
- **Hosting**: Vercel, connected to GitHub repo
  [wichernijkamp92/athletemonitor](https://github.com/wichernijkamp92/athletemonitor),
  branch `main`.
- **Charts**: `recharts` (RPE/load bar chart, welzijn line chart).
- **Auth**: none. Client-side PIN gates only (`components/PinGate.jsx`), unlocked once
  per role per browser session (`sessionStorage`). Coach PIN `2901`, athlete PIN `5678`
  (shared by all athletes). This is intentional — low-stakes data (no names, only
  initials), see "Design decisions" below.

### Deployment quirk — use the deploy hook

The GitHub→Vercel webhook integration has repeatedly stopped firing silently (no error,
no build, just nothing) after a period of normal operation. **After every `git push`,
also trigger a deploy manually** via the Vercel deploy hook to be safe:

```bash
curl -s -X POST "https://api.vercel.com/v1/integrations/deploy/prj_ZxZWcKNscMwAFULZMoH3nLLy0cfH/Ui0nKA1Yhm"
```

If deploys silently stop working again: check `vercel.com/mpp9/athletemonitor/deployments`
for a missing deployment, then reconnect the Git integration in Vercel project settings
(Settings → Git → Disconnect, then reconnect) — this has fixed it twice so far.

Also note: on this Windows dev machine, Node.js is installed but not always on `PATH` in
a fresh shell — prefix commands with `export PATH="/c/Program Files/nodejs:$PATH"` if
`node`/`npm` aren't found.

## Design decisions

- **No accounts, no names.** Athletes identify with initials (max 4 chars) only, stored
  in `localStorage` per device (`components/InitialsLock.jsx`). This is a deliberate
  privacy choice, not a limitation to "fix" later.
- **RLS is open (`using (true)`) for every table.** There's no login system to scope
  policies to, so Postgres RLS is enabled but permissive. If real auth is ever added,
  this is the first thing to tighten.
- **Coach plans, athlete logs — but athletes can also self-serve.** Originally sessions
  were coach-only; later extended so athletes can create their own sessions
  (`sessions.created_by = 'athlete'`, `owner_initials`) for unsupervised training. These
  are only visible to their owner and to the coach (never to other athletes).
- **RPE/Welzijn/PR's are all editable and deletable after the fact**, not just
  write-once. Early versions only allowed create-then-view; feedback showed athletes
  need to correct mistakes without deleting-and-redoing. Deleting an RPE/welzijn entry
  removes only that entry, never the underlying session/day.
- **Structured exercise logging exists but is hidden from the coach Overzicht.** The
  data model supports full ladder/pyramid workouts with per-rep target values (see
  below), but the coach explicitly asked to hide the resulting detail views from
  `OverviewDashboard` for now ("mag aan de achterkant opgeslagen blijven") — the data is
  still logged and stored, just not rendered there yet. Future work may re-surface it.
- **Flat table + series grouping, not a pivoted grid.** An early version of the
  exercise-logging UI pivoted repetitions into columns per distance/reps. The coach
  found this hard to read and asked for a simple vertical table (one row per
  rep/set) with a visible "Serie N" divider between rounds instead — this is
  `round_number` on `session_exercise_targets`, purely a display grouping, not used in
  any calculation.
- **Ad-hoc logging exists everywhere**, not just for coach-planned exercises: an athlete
  can add an entirely unplanned exercise+result to any session (`addAdHocExercise` in
  `lib/api.js`), or add one extra rep/set to an existing planned exercise
  (`addSessionExerciseTarget`). This covers sessions with no structure at all and
  independent training the coach never set up.
- **Never look ahead.** Athletes only ever see sessions up to and including today
  (`fetchSessionsInRange` is bounded above by `todayStr()`), even if the coach has
  planned weeks in advance. This is intentional, not a bug.
- **Testing convention**: use a clearly fake initials combo (e.g. "ZZ") when testing in
  production, not a real-looking one — real-looking test data pollutes the coach's
  Overzicht for that "athlete". Cleanup is now possible (see delete buttons on
  RPE/Welzijn/PR's) but avoiding it is better.

## Data model & business logic

Full schema lives in `supabase/schema.sql`, written as one idempotent script (safe to
re-run; new fields are added via `alter table ... add column if not exists` migrations
appended to the same file rather than separate migration files).

### Core tables
- `sessions` — coach- or athlete-created training/competition sessions. Key fields:
  `date`, `label` (Ochtend/Middag/Avond), `duration` (minutes), `type`
  (`training`/`wedstrijd`), `training_focus` (acceleratie/speed/speed_endurance/
  ext_tempos/aeroob/krachttraining), `content` (free text), `created_by` +
  `owner_initials`.
- `rpe_entries` — one per athlete per session. `rpe` (1–10), `athlete_note` (free text
  for exceptions, e.g. "only did 1x3x70 instead of 2x").
- `wellness_entries` — one per athlete per day. `soreness`/`stress`/`fatigue` (1–5 each).
- `records` — atleet-managed PR's/test results. `type`
  (`wedstrijd`/`sprint`/`mas`/`sj`/`cmj`/`dj`), plus type-specific fields (`season`,
  `event`, `distance`, `start_type`, `height`, `box_height` for DJ, `duration`).
- `session_exercises` — optional structured exercise attached to a session. `kind`
  (`sprint`/`strength`), `name`, `sets` (informational row count).
- `session_exercise_targets` — one row per rep/set within an exercise: `position`
  (ordering, matches `exercise_logs.set_number`), `round_number` (series grouping,
  display-only), plus `target_distance`/`target_time`/`intensity_pct` (sprint) or
  `target_reps`/`target_weight` (strength), `rest_note`.
- `exercise_logs` — what the athlete actually did per rep/set. `value_time`,
  `value_weight`, `reps_completed`. Upserted on `(session_exercise_id, initials,
  set_number)` so corrections overwrite rather than duplicate.

### Calculations (`lib/calculations.js`)

- **Training load** = `rpe × session.duration`.
- **ACWR** (acute:chronic workload ratio): acute = sum of load in the last 7 days;
  chronic = sum of load in the last 28 days ÷ 4 (avg per week). ACWR = acute/chronic,
  but only shown once there's a full 4-week window of history (`hasFullWindow`) —
  otherwise `null`/"—". Status bands: `> 1.5` = "hoog" (risk), `< 0.8` = "laag", else
  "oke".
- **MSS** (max sprint speed) = fastest `distance/duration` among `sprint` records with
  `start_type = 'vliegend'` only (flying start — race starts intentionally excluded, not
  a pure top-speed measure).
- **MAS** (maximal aerobic speed) = `distance/duration` of the most recent `mas`-type
  record ("Time Trial" in the UI; internal type stays `mas`).
- **ASR** (anaerobic speed reserve) = `MSS − MAS`, only shown if both exist.
- **PB tracking**: sprint PBs = lowest duration per unique `distance`+`start_type`;
  wedstrijd PBs = lowest duration per unique `season`+`event`; jump PBs (sj/cmj/dj) =
  highest `height`.
- **Exercise-performance flagging** (built, currently unused since that section is
  hidden from Overzicht — see design decisions): compares an athlete's latest session's
  average value for an exercise+distance/reps combo against the average of *prior*
  sessions (never against other athletes, never against other reps within the same
  session) — this logic lives in the git history of `components/OverviewDashboard.jsx`
  if it's ever restored.

## File structure

```
app/
  rpe/page.js          Athlete: RPE + exercise logging + own-session CRUD (largest page)
  welzijn/page.js       Athlete: welzijn per day, editable/deletable
  prs/page.js           Athlete: PR's, editable/deletable, self-report
  sessies/page.js        Coach: session planning incl. ExerciseEditor
  overzicht/page.js      Coach: per-athlete dashboard (OverviewDashboard.jsx)
components/
  PinGate.jsx           Role-based PIN lock (sessionStorage)
  InitialsLock.jsx       Athlete initials lock (localStorage)
  ExerciseEditor.jsx     Coach's exercise/series builder (pattern generator + table)
  ScalePicker.jsx        Colored 1-10 / 1-5 button scales (RPE, welzijn)
  ButtonGroup.jsx        Generic single-select button row
  ConfirmDialog.jsx       Shared delete-confirmation modal
  OverviewDashboard.jsx   Coach dashboard
lib/
  api.js                All Supabase queries (only place that touches the DB)
  calculations.js        ACWR/MSS/MAS/ASR/PB pure functions
  colors.js              RPE/welzijn color-scale interpolation
  date.js                Date helpers (local-timezone "today", daysAgo, addDays)
  constants.js            PINs, labels, enums
supabase/schema.sql      Full schema as one idempotent script (tables + migrations + RLS)
```

## Status

### Done
- All 5 tabs (RPE, Welzijn, PR's, Sessies, Overzicht) built and working, in Dutch, on
  brand.
- Full CRUD (create/edit/delete) for RPE, welzijn, PR's, sessions — including athlete's
  own sessions.
- Structured exercise logging: coach plans ladders/pyramids/straight sets with per-row
  targets and series grouping; athlete logs actual results in the same table shape,
  plus ad-hoc logging for anything unplanned.
- ACWR, MSS/MAS/ASR, PB tracking all implemented and verified against real data.
- Deployed to production at https://athletemonitor.vercel.app, verified end-to-end
  multiple times (coach creates session → athlete logs RPE/results/PR → coach sees it).

### Known gaps / deliberately deferred
- **Coach Overzicht doesn't show exercise-log detail** (times/weights per rep) —
  intentionally hidden per coach request; data is fully captured and ready to
  re-surface when there's a concrete plan for how to present it.
- **No team-level/aggregate view for the coach** — discussed and deliberately not
  built: a raw team average was judged more likely to mislead (different athletes'
  baselines aren't comparable) than help. If revisited, lean towards a compliance-style
  table (who hasn't logged, who's flagged) rather than a single averaged number.
  See git history for the fuller discussion/reasoning if this comes back up.
- No automated tests exist. Verification has been manual (browser-driven, via the
  Claude Code browser tools) after each change.
- `.env.local` (Supabase URL + anon key) is local-only, not committed — see
  `.env.local.example`. Same two vars must exist in Vercel's project env vars.
