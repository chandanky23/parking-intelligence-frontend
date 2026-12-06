-- Optional community reports a driver chooses to share: "sign differs from the map", "machine broken",
-- "easy / hard to find a space" (when ending a parking) and live ones: "found a space", "full", "closed / roadworks". Street id + side + hour only (no coordinates, no history, no text).
-- Written and read only through the server (service key); RLS is on with no policies, so nobody else can touch it.
create table public.park_reports (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  user_id uuid references auth.users on delete cascade,
  visitor_day_hash text,
  place text not null check (place ~ '^[a-z0-9_-]{1,24}$'),
  side text check (side in ('l', 'r')),
  tag text not null check (tag in ('sign', 'machine', 'easy', 'hard', 'found', 'full', 'closed')),
  hour_berlin smallint check (hour_berlin between 0 and 23)
);
create index park_reports_place_idx on public.park_reports (place, created_at);
-- one voice per device (the hash changes daily), street and kind: a repeat tap changes nothing
create unique index park_reports_once_idx on public.park_reports (visitor_day_hash, place, tag) where visitor_day_hash is not null;
create index park_reports_visitor_idx on public.park_reports (visitor_day_hash, created_at) where visitor_day_hash is not null;
alter table public.park_reports enable row level security;

-- keep them 13 months, like the events and answers (GDPR storage limitation)
create or replace function public.apply_report_retention() returns void
language sql security definer set search_path = public as $$
  delete from park_reports where created_at < now() - interval '13 months';
$$;
revoke all on function public.apply_report_retention() from public, anon, authenticated;
select cron.schedule('di-report-retention', '35 3 * * *', $$select public.apply_report_retention()$$);

-- Streets where several different devices (hash changes daily, so "devices" = device-days) say the map or sign is wrong:
-- a weekly list to check against OpenStreetMap and fix at the source.
create or replace view public.report_hotspots as
select place, tag, count(distinct coalesce(visitor_day_hash, id::text)) as devices, max(created_at) as last_at
from public.park_reports
where created_at > now() - interval '30 days' and tag in ('sign', 'machine', 'closed')
group by place, tag
having count(distinct coalesce(visitor_day_hash, id::text)) >= 3
order by devices desc, last_at desc;
revoke all on public.report_hotspots from public, anon, authenticated;
