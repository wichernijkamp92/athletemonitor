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
-- "krachttraining" is later toegevoegd aan de toegestane waarden.
alter table sessions add column if not exists training_focus text;
alter table sessions drop constraint if exists sessions_training_focus_check;
alter table sessions add constraint sessions_training_focus_check
  check (training_focus is null or training_focus in ('acceleratie', 'speed', 'speed_endurance', 'ext_tempos', 'aeroob', 'krachttraining'));

-- ============================================================
-- Migratie: boxhoogte bij Drop Jump (toegevoegd na de eerste versie van dit schema)
-- ============================================================
-- Alleen relevant bij records.type = 'dj' - de hoogte van de box waarvandaan wordt
-- afgesprongen, naast het bestaande "height"-veld (de bereikte spronghoogte). Idempotent.
alter table records add column if not exists box_height numeric;

-- ============================================================
-- Migratie: atleet-aangemaakte sessies + gestructureerde oefeningen
-- ============================================================
-- created_by/owner_initials: een atleet mag nu ook zelf een sessie loggen. Coach-sessies
-- (created_by='coach') blijven zichtbaar voor alle atleten; atleet-sessies alleen voor
-- de eigenaar (owner_initials) - de coach ziet wel alles terug in het Sessies-overzicht.
alter table sessions add column if not exists created_by text not null default 'coach';
alter table sessions drop constraint if exists sessions_created_by_check;
alter table sessions add constraint sessions_created_by_check check (created_by in ('coach', 'athlete'));
alter table sessions add column if not exists owner_initials text;

-- session_exercises: optionele, door de coach gedefinieerde oefeningen binnen een sessie
-- (naast het bestaande vrije "content"-veld). "sets" is het aantal te loggen regels:
-- bij sprint is dat het aantal herhalingen (elk met een eigen tijd), bij kracht het
-- aantal sets (elk met een eigen gewicht + gehaalde reps).
create table if not exists session_exercises (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions(id) on delete cascade,
  position integer not null default 0,
  name text not null,
  kind text not null check (kind in ('sprint', 'strength')),
  sets integer not null check (sets > 0),
  target_reps integer,
  target_distance numeric,
  target_time numeric,
  target_weight numeric,
  rest_note text,
  created_at timestamptz not null default now()
);

-- Migratie: richttijd bij sprint-oefeningen (toegevoegd na de eerste versie van deze
-- tabel) - optionele streeftijd, symmetrisch met target_weight bij kracht. Idempotent.
alter table session_exercises add column if not exists target_time numeric;

-- exercise_logs: wat de atleet daadwerkelijk heeft gelogd per set/herhaling.
-- Eén rij per (oefening, atleet, setnummer) - upsert bij het opslaan zodat een atleet
-- een eerder gelogde waarde ook kan corrigeren.
create table if not exists exercise_logs (
  id uuid primary key default gen_random_uuid(),
  session_exercise_id uuid not null references session_exercises(id) on delete cascade,
  initials text not null,
  set_number integer not null,
  value_time numeric,
  value_weight numeric,
  reps_completed integer,
  created_at timestamptz not null default now(),
  unique (session_exercise_id, initials, set_number)
);

alter table session_exercises enable row level security;
alter table exercise_logs enable row level security;

drop policy if exists "session_exercises_all" on session_exercises;
create policy "session_exercises_all" on session_exercises for all using (true) with check (true);

drop policy if exists "exercise_logs_all" on exercise_logs;
create policy "exercise_logs_all" on exercise_logs for all using (true) with check (true);

create index if not exists idx_session_exercises_session on session_exercises(session_id);
create index if not exists idx_exercise_logs_session_exercise on exercise_logs(session_exercise_id);
create index if not exists idx_exercise_logs_initials on exercise_logs(initials);

-- ============================================================
-- Migratie: per-herhaling/set doelwaarden (ladders/piramides)
-- ============================================================
-- Vervangt het idee van "1 gedeelde afstand/gewicht voor alle herhalingen" door een
-- losse rij per herhaling/set, zodat bv. een sprintladder (50-60-70-90m) of een
-- krachtpiramide (10x40, 8x50, 6x60, 4x70) met eigen doelwaarde per rij kan. "position"
-- komt overeen met exercise_logs.set_number.
create table if not exists session_exercise_targets (
  id uuid primary key default gen_random_uuid(),
  session_exercise_id uuid not null references session_exercises(id) on delete cascade,
  position integer not null,
  target_distance numeric,
  target_time numeric,
  intensity_pct numeric,
  target_reps integer,
  target_weight numeric,
  rest_note text,
  created_at timestamptz not null default now(),
  unique (session_exercise_id, position)
);

alter table session_exercise_targets enable row level security;
drop policy if exists "session_exercise_targets_all" on session_exercise_targets;
create policy "session_exercise_targets_all" on session_exercise_targets for all using (true) with check (true);

create index if not exists idx_session_exercise_targets_exercise on session_exercise_targets(session_exercise_id);

-- Backfill: bestaande oefeningen (van vóór deze migratie) hebben nog geen rijen in
-- session_exercise_targets - genereer voor hen 'sets' identieke rijen uit de oude
-- vlakke target_* kolommen, zodat ze in de nieuwe weergave gewoon blijven werken.
insert into session_exercise_targets
  (session_exercise_id, position, target_distance, target_time, target_reps, target_weight, rest_note)
select se.id, gs.pos, se.target_distance, se.target_time, se.target_reps, se.target_weight, se.rest_note
from session_exercises se
cross join lateral generate_series(1, se.sets) as gs(pos)
where not exists (
  select 1 from session_exercise_targets t where t.session_exercise_id = se.id
);

-- ============================================================
-- Migratie: series/ronde-nummer per doelwaarde + notitieveld bij RPE
-- ============================================================
-- round_number groepeert rijen in een oefening tot series (bv. "2x 3x70m" = 2 series
-- van 3 rijen) - puur voor weergave (een visuele knip tussen series), telt niet mee in
-- enige berekening. Default 1 zodat bestaande data gewoon als "1 serie" wordt getoond.
alter table session_exercise_targets add column if not exists round_number integer not null default 1;

-- athlete_note: vrij notitieveld per RPE-invulling (bv. "maar 1x 3x70 gedaan i.p.v. 2x"),
-- los van de sessie-inhoud die de coach vooraf invult.
alter table rpe_entries add column if not exists athlete_note text;

-- ============================================================
-- Migratie: slaapuren bij welzijn
-- ============================================================
-- sleep_hours: door de atleet zelf ingevulde geschatte uren slaap, via een schuifbalk van
-- 5 t/m 10 uur in stappen van 0,5u. 5 = "5u of minder", 10 = "10u of meer" (open uiteinden
-- in de UI, opgeslagen als het grensgetal). Los van soreness/stress/fatigue omdat het geen
-- 1-5 score is maar een geschat aantal uren.
alter table wellness_entries add column if not exists sleep_hours numeric;

-- ============================================================
-- Migratie: aanwezigheid per sessie/atleet
-- ============================================================
-- Sommige atleten doen een geplande sessie niet (ziekte, blessure, planningswijziging).
-- Een expliciet "niet gedaan"-vinkje maakt onderscheid tussen "nog niet ingevuld" en
-- "bewust overgeslagen" - er wordt alleen een rij aangemaakt als een atleet een sessie
-- actief als niet-gedaan markeert. Geen rij betekent gewoon "onbekend/normaal", zoals nu.
create table if not exists session_attendance (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions(id) on delete cascade,
  initials text not null,
  attended boolean not null default false,
  created_at timestamptz not null default now(),
  unique (session_id, initials)
);

alter table session_attendance enable row level security;
drop policy if exists "session_attendance_all" on session_attendance;
create policy "session_attendance_all" on session_attendance for all using (true) with check (true);

create index if not exists idx_session_attendance_initials on session_attendance(initials);
create index if not exists idx_session_attendance_session on session_attendance(session_id);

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
