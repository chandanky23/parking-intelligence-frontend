-- "Did you get a spot?" answers from drivers. Street id + side only (no coordinates, no tracks).
-- Written and read only through the server (service key); RLS is on with no policies, so nobody else can touch it.
create table public.park_outcomes (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  user_id uuid references auth.users on delete cascade,
  visitor_day_hash text,
  place text not null check (place ~ '^[a-z0-9_-]{1,24}$'),
  side text check (side in ('l', 'r')),
  found text not null check (found in ('yes', 'no')),
  via text not null check (via in ('prompt', 'left')),
  waited_s integer check (waited_s between 0 and 3600),
  spots_seen text check (spots_seen in ('none', 'few', 'some', 'many')),
  reason text check (reason in ('full', 'ban', 'paid', 'residents', 'blocked', 'far', 'changed')),
  kind text check (kind in ('car', 'disabled', 'ev', 'other')),
  note text check (char_length(note) <= 140),
  hour_berlin smallint check (hour_berlin between 0 and 23)
);
create index park_outcomes_place_idx on public.park_outcomes (place, created_at);
alter table public.park_outcomes enable row level security;

-- keep them 13 months, like the events (GDPR storage limitation): extend the daily retention job
create or replace function public.apply_outcome_retention() returns void
language sql security definer set search_path = public as $$
  delete from park_outcomes where created_at < now() - interval '13 months';
$$;
revoke all on function public.apply_outcome_retention() from public, anon, authenticated;
select cron.schedule('di-outcome-retention', '25 3 * * *', $$select public.apply_outcome_retention()$$);
