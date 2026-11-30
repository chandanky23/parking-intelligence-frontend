-- Read-only statistics for the owner. Lives in its own schema that the public API does not expose;
-- read it in the Supabase dashboard (SQL editor): select * from analytics.daily;
-- Only anonymous counts: no user ids are returned.
create schema if not exists analytics;
revoke all on schema analytics from public, anon, authenticated;

create or replace view analytics.daily as
select
  (e.created_at at time zone 'Europe/Berlin')::date                                           as day,
  count(distinct e.visitor_day_hash)                                                           as visitors,
  count(*) filter (where e.name = 'app_opened')                                                as app_opens,
  count(*) filter (where e.name = 'scan_started')                                              as scans_started,
  count(*) filter (where e.name = 'scan_completed')                                            as scans_completed,
  count(*) filter (where e.name = 'scan_failed')                                               as scans_failed,
  round(100.0 * count(*) filter (where e.name = 'scan_completed')
        / nullif(count(*) filter (where e.name = 'scan_started'), 0), 1)                       as scan_success_pct,
  count(*) filter (where e.name = 'scan_feedback' and e.props->>'value' = 'correct')           as thumbs_up,
  count(*) filter (where e.name = 'scan_feedback' and e.props->>'value' = 'wrong')             as thumbs_down,
  count(*) filter (where e.name = 'park_here')                                                 as parked,
  count(*) filter (where e.name = 'spot_shared')                                               as shared,
  count(*) filter (where e.name = 'reminder_set' and e.props->>'channel' = 'push')             as reminders_push,
  count(*) filter (where e.name = 'reminder_set' and e.props->>'channel' = 'calendar')         as reminders_calendar,
  count(*) filter (where e.name = 'sign_opened')                                               as guide_cards_opened,
  round((percentile_cont(0.5)  within group (order by (e.props->>'latencyMs')::numeric)
        filter (where e.name = 'scan_completed'))::numeric)                                    as scan_ms_p50,
  round((percentile_cont(0.95) within group (order by (e.props->>'latencyMs')::numeric)
        filter (where e.name = 'scan_completed'))::numeric)                                    as scan_ms_p95
from public.events e
group by 1
order by 1 desc;

create or replace view analytics.verdict_mix as
select (created_at at time zone 'Europe/Berlin')::date as day, props->>'status' as verdict, count(*) as scans
from public.events where name = 'scan_completed'
group by 1, 2 order by 1 desc, 3 desc;

create or replace view analytics.top_signs as
select code, count(*) as times_seen
from public.events e, lateral jsonb_array_elements_text(coalesce(e.props->'signCodes', '[]'::jsonb)) as code
where e.name = 'scan_completed'
group by 1 order by 2 desc;

create or replace view analytics.scan_errors as
select (created_at at time zone 'Europe/Berlin')::date as day, props->>'code' as error, count(*) as n
from public.events where name = 'scan_failed'
group by 1, 2 order by 1 desc, 3 desc;

create or replace view analytics.consent_rates as
select
  count(*) as people_asked,
  round(100.0 * count(*) filter (where (props->>'analytics')::boolean) / nullif(count(*), 0), 1) as analytics_pct,
  round(100.0 * count(*) filter (where (props->>'location')::boolean)  / nullif(count(*), 0), 1) as location_pct,
  round(100.0 * count(*) filter (where (props->>'ai')::boolean)        / nullif(count(*), 0), 1) as ai_training_pct
from public.events where name = 'consent_set';

create or replace view analytics.devices as
select device_class, count(distinct visitor_day_hash) as visitor_days
from public.events group by 1 order by 2 desc;

-- Scan quality from the scans table (what the model returned), by day and model
create or replace view analytics.scan_quality as
select
  (created_at at time zone 'Europe/Berlin')::date as day,
  model,
  count(*) as scans,
  round(100.0 * count(*) filter (where confidence = 'high') / count(*), 1) as high_confidence_pct,
  count(*) filter (where feedback = 'correct') as thumbs_up,
  count(*) filter (where feedback = 'wrong')   as thumbs_down,
  round(avg(latency_ms)) as avg_ms
from public.scans group by 1, 2 order by 1 desc, 3 desc;
