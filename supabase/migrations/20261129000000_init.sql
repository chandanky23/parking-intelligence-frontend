-- Driver Intelligence — initial schema (Phase 1 + 1.5)
-- Privacy by design: no names, no emails in app tables, no raw IPs, no images by default.
-- Every user table is keyed by auth.users(id) with ON DELETE CASCADE → one call erases a user.

create extension if not exists postgis with schema extensions;

-- ── Profiles (opt-in, minimal) ────────────────────────────────────────────
create table public.profiles (
  user_id uuid primary key references auth.users on delete cascade,
  locale text not null default 'de' check (locale in ('de','en')),
  home_state text not null default 'BE',
  resident_zone text check (char_length(resident_zone) <= 20),
  ev boolean not null default false,
  disabled_badge boolean not null default false,
  vehicle text not null default 'car' check (vehicle in ('car','truck','bus','motorcycle','trailer','camper')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── Consent records (Art. 7(1) proof) ─────────────────────────────────────
create table public.consents (
  user_id uuid not null references auth.users on delete cascade,
  purpose text not null check (purpose in ('analytics','location_history','ai_improvement')),
  granted boolean not null,
  policy_version text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, purpose)
);

-- ── Scans: structured reading only, never the image ──────────────────────
create table public.scans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade,
  kind text not null,
  reading jsonb not null,
  status text not null,
  sign_codes text[] not null default '{}',
  confidence text not null,
  geohash text check (char_length(geohash) <= 7),
  model text,
  latency_ms int,
  feedback text check (feedback in ('correct','wrong')),
  created_at timestamptz not null default now()
);
create index scans_user_idx on public.scans (user_id, created_at desc);

-- ── Saved spots (user-initiated, exact location) ─────────────────────────
create table public.saved_spots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  scan_id uuid references public.scans on delete set null,
  location extensions.geography(point, 4326) not null,
  street_name text,
  note text check (char_length(note) <= 200),
  parked_at timestamptz not null default now(),
  valid_until timestamptz,
  ended_at timestamptz,
  share_token text unique default encode(extensions.gen_random_bytes(9), 'base64'),
  created_at timestamptz not null default now()
);
create index saved_spots_user_idx on public.saved_spots (user_id, parked_at desc);

-- ── Reminders + push ──────────────────────────────────────────────────────
create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  spot_id uuid references public.saved_spots on delete cascade,
  kind text not null check (kind in ('parking_expiry','parking_disc','temp_no_parking','rule_change','hu_due','kit_expiry','licence_conversion','ticket_deadline')),
  fire_at timestamptz not null,
  payload jsonb not null default '{}',
  sent_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now()
);
create index reminders_due_idx on public.reminders (fire_at) where sent_at is null and cancelled_at is null;

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  endpoint text not null unique,
  keys jsonb not null,
  created_at timestamptz not null default now()
);

-- ── Analytics events (allow-listed by the API) ───────────────────────────
-- user_id only with analytics consent; geohash only with location consent.
create table public.events (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users on delete cascade,
  visitor_day_hash text,          -- daily-rotating, cannot link across days
  name text not null,
  props jsonb not null default '{}',
  geohash text check (char_length(geohash) <= 7),
  device_class text,
  app_version text,
  created_at timestamptz not null default now()
);
create index events_name_time_idx on public.events (name, created_at);

-- ── Anonymous long-term aggregates (no user ids) ─────────────────────────
create table public.daily_aggregates (
  day date not null,
  metric text not null,
  dims jsonb not null default '{}',
  value bigint not null default 0,
  primary key (day, metric, dims)
);

-- ── Rate limiting ─────────────────────────────────────────────────────────
create table public.usage_limits (
  key text not null,
  day date not null,
  count int not null default 0,
  primary key (key, day)
);

create or replace function public.consume_scan(p_key text, p_day date, p_limit int)
returns int language plpgsql security definer set search_path = public as $$
declare used int;
begin
  insert into usage_limits (key, day, count) values (p_key, p_day, 1)
  on conflict (key, day) do update set count = usage_limits.count + 1
  returning count into used;
  if used > p_limit then return -1; end if;
  return p_limit - used;
end $$;
revoke all on function public.consume_scan(text, date, int) from public, anon, authenticated;

-- ── Row level security ───────────────────────────────────────────────────
alter table public.profiles enable row level security;
alter table public.consents enable row level security;
alter table public.scans enable row level security;
alter table public.saved_spots enable row level security;
alter table public.reminders enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.events enable row level security;          -- server-only (no policies)
alter table public.daily_aggregates enable row level security; -- server-only
alter table public.usage_limits enable row level security;     -- server-only

create policy "own profile" on public.profiles for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own consents" on public.consents for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own scans read" on public.scans for select using (user_id = (select auth.uid()));
create policy "own scans insert" on public.scans for insert with check (user_id = (select auth.uid()));
create policy "own scans feedback" on public.scans for update
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own spots" on public.saved_spots for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own reminders" on public.reminders for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own push subs" on public.push_subscriptions for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ── Retention (run daily via pg_cron, see README) ────────────────────────
create or replace function public.apply_retention()
returns void language plpgsql security definer set search_path = public as $$
begin
  -- roll raw events older than 13 months into anonymous daily counts, then delete
  insert into daily_aggregates (day, metric, dims, value)
  select created_at::date, 'event', jsonb_build_object('name', name), count(*)
  from events where created_at < now() - interval '13 months'
  group by 1, 2, 3
  on conflict (day, metric, dims) do update set value = daily_aggregates.value + excluded.value;
  delete from events where created_at < now() - interval '13 months';
  delete from saved_spots where ended_at is not null and ended_at < now() - interval '30 days';
  delete from usage_limits where day < current_date - 2;
  -- inactive anonymous users (no sign-in for 13 months) are removed with all their data
  delete from auth.users where is_anonymous and coalesce(last_sign_in_at, created_at) < now() - interval '13 months';
end $$;
revoke all on function public.apply_retention() from public, anon, authenticated;
