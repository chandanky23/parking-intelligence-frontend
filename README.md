# Driver Intelligence — Next.js (web + API in one app)

Scan a parking sign → AI reads it → a deterministic rules engine says **if, how and until when** you can park (Berlin time, German public holidays, your profile). German default, English available.

See `PLAN.md` for the full roadmap, data model, GDPR design and competitor analysis.

## Run locally
```bash
cp .env.example .env.local   # add GEMINI_API_KEY (Supabase optional for local dev)
npm install
npm run dev                  # http://localhost:3000 → redirects to /de
npm test                     # rules engine tests (vitest)
```
Without Supabase the app still works: results live in the tab, rate limits are in memory.

## Supabase (Frankfurt, eu-central-1)
1. Create the project, then copy URL + publishable key + secret key into `.env.local` / Vercel env.
2. Apply the schema: `npx supabase link --project-ref <ref> && npx supabase db push`
3. Auth → enable **Anonymous sign-ins** (+ CAPTCHA recommended).
4. Data retention is scheduled by a migration (pg_cron job `di-retention`, daily 03:15 UTC).
5. Reminders (after you have a deployed URL): `./scripts/schedule-reminders.sh https://<your-app>` makes Supabase call `/api/cron/reminders` every minute. Set `CRON_SECRET`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (=your URL) in Vercel.
6. Bot protection: create a Cloudflare Turnstile widget, put `NEXT_PUBLIC_TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY` in `.env.local`, run `./scripts/enable-captcha.sh`, and add the site key to Vercel env vars.

## Deploy (Vercel)
Import the folder as a project (framework: Next.js), set env vars from `.env.example`, function region `fra1`.

## Nearby parking data (Berlin)
`npm run osm:build` (needs `brew install osmium-tool`) downloads Berlin from Geofabrik, merges Berlin's official parking-zone data
(WFS, dl-de/zero-2.0) and writes static map cells to `public/parking/` (committed, served by the app; the map page is `/de/nearby`). `npm run osm:try` asks "can I park here?" for sample places.
The cells also carry public disabled bays and EV charging spots (OSM `parking_space=disabled|charging`, `capacity:disabled|charging`, `amenity=charging_station`), shown as round markers from zoom 17; loading zones and car-sharing are not shown (too few mapped).
Data: © OpenStreetMap contributors (ODbL; derived data files must stay open under the same licence).

## Cost cap (scan limits)
Four counters protect the AI bill; defaults need no configuration and can be overridden with env vars:
`IP_PER_MINUTE_LIMIT` (6), `IP_DAILY_LIMIT` (60), `DAILY_SCAN_LIMIT` (20 per user/visitor), `GLOBAL_DAILY_LIMIT` (500, everyone together).
Measured cost per scan on the paid tier is about 0.16 US cents on the fast model (2,365 input + 343 output tokens at
$0.30 / $2.50 per million; prices from third-party listings, verify on Google's pricing page); the strong model is ~4x and
is only used for unsure readings. 500 scans/day is therefore roughly $1.3/day worst case. Blocks show up as
`scan_failed` events (`too_fast`, `rate_limited`, `capacity`) and `[limits]` lines in the Vercel logs.

## Statistics (owner only)
Supabase Dashboard → SQL editor: `select * from analytics.daily;` (also `analytics.verdict_mix`, `top_signs`, `scan_errors`,
`consent_rates`, `devices`, `scan_quality`).
Gemini load and free-tier limit hits: `analytics.ai_daily` (peak calls in one minute, minutes that hit the limit), `analytics.ai_per_minute`, `analytics.quota_hits`.
Every quota hit is also a `[gemini] QUOTA HIT` warning in the Vercel runtime logs. Anonymous counts only; the schema is not exposed by the public API.

## Accuracy test for the scanner
```bash
npm run eval:make                      # builds 54 labelled test images (18 situations x clean/tilt/harsh) in eval/synthetic
npm run eval                           # scores them through the real reading pipeline (paced under the free-tier 15 req/min limit)
npm run eval -- --dir eval/real --init # your own photos: drafts eval/real/cases.json from the model; CORRECT it by hand
npm run eval -- --dir eval/real        # score your real photos
```
The synthetic set measures reading of panel text and rule logic plus image-quality robustness. It does NOT replace real photos.

## Legal details (Impressum / privacy controller)
Set `LEGAL_NAME`, `LEGAL_ADDRESS` (one line) and `LEGAL_EMAIL` in Vercel → Settings → Environment Variables, then redeploy (the legal pages are built at deploy time). Not stored in git.

## Structure
- `app/[lang]/*` – pages (static shells, client islands)
- `app/api/*` – scan, scans/[id], events (consent-aware), me (consent/profile/export/delete), health
- `lib/rules` – rules engine + Berlin time + German holidays (tested)
- `lib/ai` – Gemini structured-output reader (fast model → strong model escalation) + StVO prompt
- `lib/signs` – sign-guide catalogue (verified against the StVO) and the verified-number allow-list
- `lib/i18n` – de/en dictionaries, legal drafts (fill placeholders in `legal.ts`!)
- `supabase/migrations` – schema with RLS, rate-limit function, retention
