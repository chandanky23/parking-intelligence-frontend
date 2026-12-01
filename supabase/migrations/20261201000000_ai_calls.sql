-- Log of every request to Gemini (no image, no user id): lets the owner see load and free-tier quota hits.
create table public.ai_calls (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  model text not null,
  stage text not null check (stage in ('fast','strong')),
  outcome text not null check (outcome in ('ok','quota','timeout','error','bad_output')),
  latency_ms int
);
create index ai_calls_created_idx on public.ai_calls (created_at);
alter table public.ai_calls enable row level security; -- server only (service key), no policies

-- keep 90 days (extends the existing retention job)
create or replace function public.apply_retention()
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into daily_aggregates (day, metric, dims, value)
  select created_at::date, 'event', jsonb_build_object('name', name), count(*)
  from events where created_at < now() - interval '13 months'
  group by 1, 2, 3
  on conflict (day, metric, dims) do update set value = daily_aggregates.value + excluded.value;
  delete from events where created_at < now() - interval '13 months';
  delete from saved_spots where ended_at is not null and ended_at < now() - interval '30 days';
  delete from usage_limits where day < current_date - 2;
  delete from ai_calls where created_at < now() - interval '90 days';
  delete from auth.users where is_anonymous and coalesce(last_sign_in_at, created_at) < now() - interval '13 months';
end $$;

create or replace view analytics.ai_per_minute as
select
  date_trunc('minute', created_at at time zone 'Europe/Berlin') as minute_berlin,
  model,
  count(*) as calls,
  count(*) filter (where outcome = 'ok') as ok,
  count(*) filter (where outcome = 'quota') as quota_hits,
  count(*) filter (where outcome in ('error', 'timeout', 'bad_output')) as other_failures
from public.ai_calls group by 1, 2 order by 1 desc, 2;

create or replace view analytics.ai_daily as
with per_min as (
  select date_trunc('minute', created_at) as m, model, count(*) as c,
         count(*) filter (where outcome = 'quota') as q
  from public.ai_calls group by 1, 2
)
select
  (m at time zone 'Europe/Berlin')::date as day,
  model,
  sum(c)::int as calls,
  sum(q)::int as quota_hits,
  max(c)::int as peak_calls_in_one_minute,
  count(*) filter (where q > 0)::int as minutes_that_hit_the_limit
from per_min group by 1, 2 order by 1 desc, 2;

create or replace view analytics.quota_hits as
select created_at at time zone 'Europe/Berlin' as at_berlin, model, stage, latency_ms
from public.ai_calls where outcome = 'quota' order by created_at desc limit 500;
