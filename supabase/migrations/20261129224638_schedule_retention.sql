-- Daily data retention (GDPR storage limitation): see public.apply_retention() in the init migration.
-- Runs 03:15 UTC every day. cron.schedule() with an existing job name updates it, so this is re-runnable.
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule('di-retention', '15 3 * * *', $$select public.apply_retention()$$);
