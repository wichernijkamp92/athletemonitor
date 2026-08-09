-- MyPace Performance - Athlete Monitor
-- Voer dit script één keer uit in de Supabase SQL editor van je project
-- (Project > SQL Editor > New query > plak dit script > Run).

create extension if not exists "pgcrypto";

-- ============================================================
-- sessions (coach-beheerd)
-- ============================================================
create table if not exists sessions (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  label text,
  duration integer not null,
  type text not null check (type in ('training', 'wedstrijd')),
  content text,
  created_at timestamptz not null default now()
);

-- ============================================================
-- rpe_entries
-- ============================================================
create table if not exists rpe_entries (
  id uuid primary key default gen_random_uuid(),
  initials text not null,
  date date not null,
  rpe integer not null check (rpe between 1 and 10),
  session_id uuid not null references sessions(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ============================================================
-- wellness_entries
-- ============================================================
create table if not exists wellness_entries (
  id uuid primary key default gen_random_uuid(),
  initials text not null,
  date date not null,
  soreness integer not null check (soreness between 1 and 5),
  stress integer not null check (stress between 1 and 5),
  fatigue integer not null check (fatigue between 1 and 5),
  created_at timestamptz not null default now()
);

-- ============================================================
-- records (PR's / testresultaten, atleet-beheerd)
-- ============================================================
create table if not exists records (
  id uuid primary key default gen_random_uuid(),
  initials text not null,
  date date not null,
  type text not null check (type in ('wedstrijd', 'sprint', 'mas', 'sj', 'cmj', 'dj')),
  season text check (season in ('indoor', 'outdoor')),
  event text,
  distance numeric,
  start_type text check (start_type in ('staand', 'vliegend')),
  height numeric,
  duration numeric,
  created_at timestamptz not null default now()
);

-- ============================================================
-- Migratie: trainingsfocus (toegevoegd na de eerste versie van dit schema)
-- ============================================================
-- Alleen relevant bij sessions.type = 'training'. Idempotent: kan veilig opnieuw
-- gedraaid worden, ook op een database waar sessions al bestaat en data bevat.
alter table sessions add column if not exists training_focus text;
alter table sessions drop constraint if exists sessions_training_focus_check;
alter table sessions add constraint sessions_training_focus_check
  check (training_focus is null or training_focus in ('acceleratie', 'speed', 'speed_endurance', 'ext_tempos', 'aeroob'));

-- ============================================================
-- Migratie: boxhoogte bij Drop Jump (toegevoegd na de eerste versie van dit schema)
-- ============================================================
-- Alleen relevant bij records.type = 'dj' - de hoogte van de box waarvandaan wordt
-- afgesprongen, naast het bestaande "height"-veld (de bereikte spronghoogte). Idempotent.
alter table records add column if not exists box_height numeric;

-- ============================================================
-- Indexen
-- ============================================================
create index if not exists idx_rpe_initials on rpe_entries(initials);
create index if not exists idx_rpe_date on rpe_entries(date);
create index if not exists idx_rpe_session on rpe_entries(session_id);
create index if not exists idx_wellness_initials on wellness_entries(initials);
create index if not exists idx_wellness_date on wellness_entries(date);
create index if not exists idx_records_initials on records(initials);
create index if not exists idx_sessions_date on sessions(date);

-- ============================================================
-- Row Level Security
-- ============================================================
-- Deze app heeft bewust geen echte authenticatie: toegang wordt geregeld met een
-- client-side pincode (coach: 2901, atleten: 5678) en gebruikers identificeren zich
-- alleen met initialen, geen persoonsgegevens. Daarom staat RLS hier open voor de
-- 'anon' rol (de rol die de anon key gebruikt) - er is geen login-systeem om policies
-- op user id te baseren. Als je dit later wilt aanscherpen, is dit de plek om policies
-- specifieker te maken.
alter table sessions enable row level security;
alter table rpe_entries enable row level security;
alter table wellness_entries enable row level security;
alter table records enable row level security;

drop policy if exists "sessions_all" on sessions;
create policy "sessions_all" on sessions for all using (true) with check (true);

drop policy if exists "rpe_all" on rpe_entries;
create policy "rpe_all" on rpe_entries for all using (true) with check (true);

drop policy if exists "wellness_all" on wellness_entries;
create policy "wellness_all" on wellness_entries for all using (true) with check (true);

drop policy if exists "records_all" on records;
create policy "records_all" on records for all using (true) with check (true);
