#!/usr/bin/env bash
# Turns on Cloudflare Turnstile for Supabase anonymous sign-in, using the keys from .env.local.
# Usage: add NEXT_PUBLIC_TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY to .env.local, then: ./scripts/enable-captcha.sh
set -euo pipefail
cd "$(dirname "$0")/.."
set -a; . ./.env.local; set +a
: "${NEXT_PUBLIC_TURNSTILE_SITE_KEY:?Add NEXT_PUBLIC_TURNSTILE_SITE_KEY to .env.local}"
: "${TURNSTILE_SECRET_KEY:?Add TURNSTILE_SECRET_KEY to .env.local}"
case "$TURNSTILE_SECRET_KEY" in
  1x0000*|2x0000*|3x0000*) echo "That is a Cloudflare TEST secret (accepts everything). Use a real one."; exit 1 ;;
esac
export SUPABASE_AUTH_CAPTCHA_SECRET="$TURNSTILE_SECRET_KEY"   # read by config.jsonc via env(); never written to a file
python3 -I - <<'PY'
import re
p = "supabase/config.jsonc"
s = open(p).read()
s = re.sub(r'("captcha":\s*\{\s*"enabled":\s*)false', r'\1true', s)
open(p, "w").write(s)
PY
npx supabase config push --yes
echo "CAPTCHA enabled. Also add NEXT_PUBLIC_TURNSTILE_SITE_KEY to your Vercel env vars and redeploy."
