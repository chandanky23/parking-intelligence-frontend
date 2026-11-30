-- Reminders: atomic claiming of due rows (safe if the cron endpoint overlaps), plus a per-spot lookup index.
create index if not exists reminders_spot_idx on public.reminders ((payload->>'spotId')) where sent_at is null and cancelled_at is null;

create or replace function public.claim_due_reminders(p_limit int default 50)
returns setof public.reminders language sql security definer set search_path = public as $$
  update reminders r set sent_at = now()
  where r.id in (
    select id from reminders
    where fire_at <= now() and sent_at is null and cancelled_at is null
    order by fire_at
    limit p_limit
    for update skip locked
  )
  returning r.*;
$$;
revoke all on function public.claim_due_reminders(int) from public, anon, authenticated;
