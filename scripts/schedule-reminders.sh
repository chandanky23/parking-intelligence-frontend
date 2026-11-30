#!/usr/bin/env bash
# Makes Supabase call /api/cron/reminders every minute (pg_cron + pg_net). Run AFTER deploying.
# Usage: ./scripts/schedule-reminders.sh https://your-app.vercel.app
# The CRON_SECRET from .env.local is stored in Supabase Vault (never printed, never in the cron command text).
set -euo pipefail
cd "$(dirname "$0")/.."
URL="${1:?Usage: $0 https://your-deployed-url}"
case "$URL" in https://*) ;; *) echo "URL must start with https://"; exit 1 ;; esac
URL="${URL%/}"
set -a; . ./.env.local; set +a
: "${CRON_SECRET:?CRON_SECRET missing in .env.local}"
export SUPABASE_DB_PASSWORD
SQL="$(mktemp)"; trap 'rm -f "$SQL"' EXIT
cat > "$SQL" <<SQLEOF
create extension if not exists pg_net;
delete from vault.secrets where name = 'di_cron_secret';
select vault.create_secret('${CRON_SECRET}', 'di_cron_secret');
select cron.unschedule(jobid) from cron.job where jobname = 'di-reminders';
select cron.schedule('di-reminders', '* * * * *', \$cmd\$
  select net.http_get(
    url := '${URL}/api/cron/reminders',
    headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'di_cron_secret')),
    timeout_milliseconds := 10000
  )
\$cmd\$);
SQLEOF
npx supabase db query --remote --yes -f "$SQL" >/dev/null
echo "Scheduled: Supabase now calls ${URL}/api/cron/reminders every minute."
echo "Remember to set CRON_SECRET, VAPID keys and VAPID_SUBJECT (=${URL}) in the Vercel environment variables."
