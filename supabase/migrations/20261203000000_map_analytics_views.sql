-- Owner statistics for the parking map, drive mode and the "did you get a spot?" answers.
-- Same rules as analytics_views: own schema, not exposed by the API, anonymous counts only. Read in the SQL editor:
--   select * from analytics.map_daily;   select * from analytics.drive_funnel;   select * from analytics.outcome_summary;

create or replace view analytics.map_daily as
select
  (e.created_at at time zone 'Europe/Berlin')::date                                            as day,
  count(distinct e.visitor_day_hash) filter (where e.name = 'map_opened')                       as map_visitors,
  count(*) filter (where e.name = 'map_opened')                                                 as map_opens,
  count(*) filter (where e.name = 'map_location' and e.props->>'result' = 'ok')                 as location_ok,
  count(*) filter (where e.name = 'map_location' and e.props->>'result' = 'denied')             as location_denied,
  count(*) filter (where e.name = 'map_street_checked')                                         as streets_checked,
  count(*) filter (where e.name = 'map_street_checked' and e.props->>'source' = 'tap')          as checked_by_tap,
  count(*) filter (where e.name = 'map_street_checked' and e.props->>'source' = 'search')       as checked_by_search,
  count(*) filter (where e.name = 'map_street_checked' and e.props->>'source' = 'locate')       as checked_by_location,
  count(*) filter (where e.name = 'map_street_checked' and e.props->>'found' = 'false')         as no_street_found,
  count(*) filter (where e.name = 'map_time_changed')                                           as time_chip_taps,
  count(*) filter (where e.name = 'map_search')                                                 as searches,
  count(*) filter (where e.name = 'map_special_bay_tapped')                                     as special_bay_taps,
  count(*) filter (where e.name = 'map_why_opened')                                             as why_opened,
  count(*) filter (where e.name = 'pay_explainer_opened')                                       as pay_explainer_opened,
  count(*) filter (where e.name = 'map_details_closed')                                         as card_closed,
  count(*) filter (where e.name = 'map_details_reopened')                                       as card_reopened,
  count(*) filter (where e.name = 'park_here' and e.props->>'source' = 'map')                   as park_here_from_map,
  count(*) filter (where e.name = 'map_error')                                                  as map_errors
from public.events e
where e.name like 'map\_%' or e.name in ('pay_explainer_opened', 'park_here')
group by 1
order by 1 desc;

-- what the checked streets looked like (answer mix by status)
create or replace view analytics.map_status_mix as
select (created_at at time zone 'Europe/Berlin')::date as day, props->>'status' as status, count(*) as checks
from public.events where name = 'map_street_checked'
group by 1, 2 order by 1 desc, 3 desc;

-- drive mode: how far people get
create or replace view analytics.drive_funnel as
select
  (e.created_at at time zone 'Europe/Berlin')::date                                       as day,
  count(*) filter (where e.name = 'drive_previewed')                                      as previews,
  count(*) filter (where e.name = 'drive_previewed' and e.props->>'ok' = 'false')         as preview_failed,
  count(*) filter (where e.name = 'drive_started')                                        as started,
  count(*) filter (where e.name = 'drive_arrived')                                        as arrived,
  count(*) filter (where e.name = 'outcome_sent')                                         as answered,
  count(*) filter (where e.name = 'outcome_sent' and e.props->>'found' = 'yes')           as found_spot,
  count(*) filter (where e.name = 'drive_ended' and e.props->>'how' = 'button')           as ended_by_button,
  count(*) filter (where e.name = 'drive_ended' and e.props->>'how' = 'left')             as drove_on,
  round(100.0 * count(*) filter (where e.name = 'drive_started')
        / nullif(count(*) filter (where e.name = 'drive_previewed' and e.props->>'ok' = 'true'), 0), 1) as start_pct,
  round(100.0 * count(*) filter (where e.name = 'outcome_sent')
        / nullif(count(*) filter (where e.name = 'drive_arrived'), 0), 1)                 as answer_pct
from public.events e
where e.name like 'drive\_%' or e.name = 'outcome_sent'
group by 1
order by 1 desc;

-- the answers themselves (park_outcomes): overall and by reason
create or replace view analytics.outcome_summary as
select
  (created_at at time zone 'Europe/Berlin')::date                                  as day,
  count(*)                                                                         as answers,
  count(*) filter (where found = 'yes')                                            as found_spot,
  count(*) filter (where found = 'no')                                             as no_spot,
  round(100.0 * count(*) filter (where found = 'yes') / count(*), 1)               as found_pct,
  count(*) filter (where via = 'left')                                             as asked_later,
  round(avg(waited_s) filter (where found = 'yes'))                                as avg_wait_s_found,
  count(*) filter (where note is not null)                                         as with_note
from public.park_outcomes
group by 1 order by 1 desc;

create or replace view analytics.outcome_reasons as
select reason, count(*) as n
from public.park_outcomes where found = 'no' and reason is not null
group by 1 order by 2 desc;

-- by hour of day (Berlin): when is it easy or hard?
create or replace view analytics.outcome_by_hour as
select hour_berlin as hour, count(*) as answers,
       round(100.0 * count(*) filter (where found = 'yes') / count(*), 1) as found_pct
from public.park_outcomes group by 1 order by 1;

-- streets with at least 3 answers (the app itself shows a street's number from 5 answers on)
create or replace view analytics.outcome_by_street as
select place, count(*) as answers,
       round(100.0 * count(*) filter (where found = 'yes') / count(*), 1) as found_pct,
       mode() within group (order by reason) filter (where found = 'no') as top_reason
from public.park_outcomes group by 1 having count(*) >= 3 order by 2 desc;

