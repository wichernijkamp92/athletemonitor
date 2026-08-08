# MyPace Performance — Athlete Monitor

Next.js (App Router) webapp voor RPE, welzijn en persoonlijke records van atleten,
met een coach-overzicht. Backend: Supabase (Postgres). Hosting: Vercel.

## 1. Node.js installeren

Deze app heeft Node.js (LTS, 18+) nodig. Download en installeer via https://nodejs.org
(kies de LTS-versie). Controleer daarna in een nieuwe terminal:

```bash
node -v
npm -v
```

## 2. Dependencies installeren

```bash
npm install
```

## 3. Supabase-project opzetten

1. Maak een gratis account/project op https://supabase.com.
2. Ga naar **SQL Editor** in je project en plak de inhoud van [`supabase/schema.sql`](supabase/schema.sql).
   Klik **Run**. Dit maakt de tabellen `sessions`, `rpe_entries`, `wellness_entries` en
   `records` aan, met bijbehorende Row Level Security policies.
3. Ga naar **Project Settings > API** en kopieer:
   - **Project URL**
   - **anon public key**
4. Kopieer `.env.local.example` naar `.env.local` en vul beide waarden in:

```bash
cp .env.local.example .env.local
```

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

## 4. Lokaal draaien

```bash
npm run dev
```

Open http://localhost:3000. De app opent standaard op het RPE-tabblad.

- **Coach-pincode**: `2901` (Sessies, Overzicht)
- **Atleten-pincode**: `5678` (RPE, Welzijn, PR's)

## 5. Deployen naar Vercel

1. Zet dit project in een git-repo (GitHub/GitLab/Bitbucket).
2. Maak een nieuw project aan op https://vercel.com en koppel de repo.
3. Zet in Vercel (Project Settings > Environment Variables) dezelfde variabelen als in
   `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Deploy. Elke push naar de hoofdbranch deployt automatisch opnieuw.

## Projectstructuur

```
app/
  rpe/page.js         RPE invullen (atleet)
  welzijn/page.js      Welzijn invullen (atleet)
  prs/page.js          Persoonlijke records (atleet)
  sessies/page.js       Sessiebeheer (coach)
  overzicht/page.js     Dashboard per atleet (coach)
components/
  PinGate.jsx          Pincode-vergrendeling per rol (sessionStorage)
  InitialsLock.jsx      Initialen vastzetten/ontgrendelen (localStorage)
  OverviewDashboard.jsx Coach-dashboard met grafieken en tabellen
  ConfirmDialog.jsx     Bevestigingsdialoog voor verwijderen
lib/
  supabaseClient.js    Supabase-client (leest env vars)
  api.js               Alle database-calls
  calculations.js      ACWR, MSS/MAS/ASR, persoonlijke records
  date.js              Datumhelpers
  constants.js         Pincodes, types, labels
supabase/
  schema.sql           Tabellen + RLS policies
```

## Bekend gedrag / ontwerpkeuzes

- Geen echte authenticatie: de pincodes zijn client-side en bewust laagdrempelig
  (geen persoonsgegevens, alleen initialen).
- RLS staat open voor de `anon`-rol omdat er geen login-systeem is om policies op te
  baseren.
- ACWR wordt pas getoond zodra er minstens 4 weken (28 dagen) aan RPE-historie is.
