-- CapyCoins SciOly Rocks & Minerals Schema Migration (001)
-- Additive and idempotent. Prefixes every object with scioly_.
-- Does NOT modify public.profiles, partner_sites, partner_credits, giveaway_credits, or any bot_* table.
-- Ships with rewards_enabled = false until the project owner reviews and enables reward amounts.

begin;

-- 1. Identification attempts (per photo and per specimen)
create table if not exists public.scioly_id_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  client_attempt_id text not null check (length(client_attempt_id) between 6 and 120),
  subject text not null check (subject in ('minerals', 'rocks')),
  specimen_id text not null,
  photo_index integer not null check (photo_index >= 0),
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  correct boolean not null,
  outcome text not null check (outcome in ('correct', 'wrong', 'skipped', 'revealed')),
  response_ms integer not null default 0 check (response_ms >= 0),
  hints_used integer not null default 0 check (hints_used >= 0),
  attempted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (user_id, client_attempt_id)
);

create index if not exists idx_scioly_id_attempts_user_time
  on public.scioly_id_attempts (user_id, attempted_at desc);
create index if not exists idx_scioly_id_attempts_specimen
  on public.scioly_id_attempts (subject, specimen_id);

-- 2. Flashcard review log
create table if not exists public.scioly_flashcard_reviews (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  card_id text not null,
  subject text not null check (subject in ('minerals', 'rocks')),
  specimen_id text not null,
  trait text not null,
  rating smallint not null check (rating between 1 and 4),
  reviewed_at timestamptz not null default now()
);

create index if not exists idx_scioly_flashcard_reviews_user_time
  on public.scioly_flashcard_reviews (user_id, reviewed_at desc);

-- 3. Per-card FSRS scheduling state
create table if not exists public.scioly_card_states (
  user_id uuid not null references auth.users(id) on delete cascade,
  card_id text not null,
  subject text not null check (subject in ('minerals', 'rocks')),
  specimen_id text not null,
  trait text not null,
  stability double precision not null default 0,
  difficulty double precision not null default 0,
  elapsed_days double precision not null default 0,
  scheduled_days integer not null default 0,
  reps integer not null default 0,
  lapses integer not null default 0,
  state text not null check (state in ('new', 'learning', 'review', 'relearning')),
  due_at timestamptz not null default now(),
  last_reviewed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, card_id)
);

create index if not exists idx_scioly_card_states_due
  on public.scioly_card_states (user_id, due_at asc);

-- 4. User study settings
create table if not exists public.scioly_user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  settings_json jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 5. Server-issued challenges (NO client read/write access; Edge Function only)
create table if not exists public.scioly_challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mode text not null check (mode in ('identification', 'flashcard')),
  subject text not null check (subject in ('minerals', 'rocks')),
  target_id text not null,
  photo_index integer,
  difficulty text,
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  graded_correct boolean
);

create index if not exists idx_scioly_challenges_user_issued
  on public.scioly_challenges (user_id, issued_at desc);

-- 6. Reward events ledger (NO client read/write access; Edge Function only)
create table if not exists public.scioly_reward_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  challenge_id uuid unique references public.scioly_challenges(id) on delete set null,
  activity_key text not null,
  subject text,
  target_id text,
  photo_index integer,
  amount_cents integer not null check (amount_cents >= 0),
  request_id text not null unique check (length(request_id) between 8 and 100),
  status text not null check (status in ('pending', 'paid', 'already_paid', 'failed', 'skipped')),
  error_detail text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_scioly_reward_events_user_day
  on public.scioly_reward_events (user_id, created_at desc);
create index if not exists idx_scioly_reward_events_photo_cooldown
  on public.scioly_reward_events (user_id, subject, target_id, photo_index, created_at desc);

-- 7. Reward configuration table (NO client access; editable in SQL Editor without redeployment)
create table if not exists public.scioly_reward_config (
  activity_key text primary key,
  rewards_enabled boolean not null default false,
  amount_cents integer not null default 0 check (amount_cents >= 0),
  per_user_daily_cap_cents integer not null default 500 check (per_user_daily_cap_cents >= 0),
  same_photo_cooldown_minutes integer not null default 60 check (same_photo_cooldown_minutes >= 0),
  hint_multiplier numeric(4,2) not null default 0.50 check (hint_multiplier >= 0 and hint_multiplier <= 1),
  min_elapsed_ms integer not null default 1200 check (min_elapsed_ms >= 0),
  description text not null default '',
  updated_at timestamptz not null default now()
);

-- Seed proposed default values with rewards_enabled = false (Part 10.3)
insert into public.scioly_reward_config
  (activity_key, rewards_enabled, amount_cents, per_user_daily_cap_cents, same_photo_cooldown_minutes, hint_multiplier, min_elapsed_ms, description)
values
  ('mineral_id_correct', false, 15, 500, 60, 0.50, 1200, 'Correct mineral photo identification (0.15 CC; halved if hint used; 60m same-photo cooldown)'),
  ('rock_id_correct', false, 15, 500, 60, 0.50, 1200, 'Correct rock photo identification (0.15 CC; halved if hint used; 60m same-photo cooldown)'),
  ('flashcard_correct', false, 10, 500, 60, 1.00, 1000, 'Correct server-graded flashcard (0.10 CC; self-rated flip cards earn 0)'),
  ('practice_set_10', false, 50, 500, 0, 1.00, 0, 'Bonus every 10 server-verified correct answers in rolling 24h (0.50 CC)'),
  ('milestone_25_specimens', false, 200, 500, 0, 1.00, 0, 'One-time milestone for 25 unique specimens correctly identified (2.00 CC)'),
  ('milestone_75_specimens', false, 500, 500, 0, 1.00, 0, 'One-time milestone for 75 unique specimens correctly identified (5.00 CC)')
on conflict (activity_key) do nothing;

-- ============================================================
-- Row Level Security (RLS) on EVERY scioly_* table
-- ============================================================
alter table public.scioly_id_attempts enable row level security;
alter table public.scioly_flashcard_reviews enable row level security;
alter table public.scioly_card_states enable row level security;
alter table public.scioly_user_settings enable row level security;
alter table public.scioly_challenges enable row level security;
alter table public.scioly_reward_events enable row level security;
alter table public.scioly_reward_config enable row level security;

-- Revoke broad privileges from anon; grant only least-privilege authenticated access on learning tables
revoke all on public.scioly_id_attempts from anon, authenticated;
revoke all on public.scioly_flashcard_reviews from anon, authenticated;
revoke all on public.scioly_card_states from anon, authenticated;
revoke all on public.scioly_user_settings from anon, authenticated;
revoke all on public.scioly_challenges from anon, authenticated;
revoke all on public.scioly_reward_events from anon, authenticated;
revoke all on public.scioly_reward_config from anon, authenticated;

grant select, insert on public.scioly_id_attempts to authenticated;
grant select, insert on public.scioly_flashcard_reviews to authenticated;
grant select, insert, update on public.scioly_card_states to authenticated;
grant select, insert, update on public.scioly_user_settings to authenticated;

-- User-owned policies using (select auth.uid())
drop policy if exists scioly_id_attempts_own_select on public.scioly_id_attempts;
create policy scioly_id_attempts_own_select on public.scioly_id_attempts
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists scioly_id_attempts_own_insert on public.scioly_id_attempts;
create policy scioly_id_attempts_own_insert on public.scioly_id_attempts
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists scioly_flashcard_reviews_own_select on public.scioly_flashcard_reviews;
create policy scioly_flashcard_reviews_own_select on public.scioly_flashcard_reviews
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists scioly_flashcard_reviews_own_insert on public.scioly_flashcard_reviews;
create policy scioly_flashcard_reviews_own_insert on public.scioly_flashcard_reviews
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists scioly_card_states_own_select on public.scioly_card_states;
create policy scioly_card_states_own_select on public.scioly_card_states
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists scioly_card_states_own_insert on public.scioly_card_states;
create policy scioly_card_states_own_insert on public.scioly_card_states
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists scioly_card_states_own_update on public.scioly_card_states;
create policy scioly_card_states_own_update on public.scioly_card_states
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists scioly_user_settings_own_select on public.scioly_user_settings;
create policy scioly_user_settings_own_select on public.scioly_user_settings
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists scioly_user_settings_own_insert on public.scioly_user_settings;
create policy scioly_user_settings_own_insert on public.scioly_user_settings
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists scioly_user_settings_own_update on public.scioly_user_settings;
create policy scioly_user_settings_own_update on public.scioly_user_settings
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Intentionally ZERO policies on scioly_challenges, scioly_reward_events, and scioly_reward_config
-- so anon and authenticated roles cannot read or write them directly.

-- Anonymous aggregate difficulty helper (Part 7.4 option a: exposes ONLY aggregate counts >= 20 attempts, zero per-user data)
create or replace function public.scioly_get_specimen_aggregates(p_subject text)
returns table (
  specimen_id text,
  total_attempts bigint,
  correct_attempts bigint,
  median_ms double precision
)
language sql
stable
security definer
set search_path = public
as $$
  select
    a.specimen_id,
    count(*) as total_attempts,
    count(*) filter (where a.correct) as correct_attempts,
    percentile_cont(0.5) within group (order by a.response_ms) as median_ms
  from public.scioly_id_attempts a
  where a.subject = p_subject
    and a.outcome in ('correct', 'wrong')
  group by a.specimen_id
  having count(*) >= 20;
$$;

revoke all on function public.scioly_get_specimen_aggregates(text) from public;
grant execute on function public.scioly_get_specimen_aggregates(text) to anon, authenticated;

commit;
