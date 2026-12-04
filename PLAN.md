# Driver Intelligence — Next.js Revamp Plan

> Single repo, single Vercel deployment (UI + API), Supabase (EU) for data + auth,
> packaged later as iOS/Android via Capacitor. Berlin first → Germany → EU.

Status: **Phase 1 built & verified locally; Supabase (Frankfurt) live** · Last updated: 2026-11-29

### Build status
- ✅ Next.js 16 app (UI + API in one repo), DE default + EN, design tokens ported
- ✅ Rules engine (`lib/rules`, 13 tests): Berlin time, German holidays, disc rounding, resident exemptions, temporary signs
- ✅ AI reader: `gemini-3.5-flash-lite` first (~1.5 s), escalates to `gemini-3.5-flash` when unsure, falls back if either is overloaded
- ✅ Scan → result → feedback → "I'll park here" → share (Google Maps / WhatsApp / native / copy) → `/spot` page
- ✅ Consent sheet, allow-listed analytics events, export + delete-my-data, privacy/imprint drafts
- ✅ Supabase project `driver-intelligence` (eu-central-1): schema + RLS applied, anonymous sign-ins on
- ✅ Retention job scheduled (pg_cron `di-retention`, tested); Turnstile CAPTCHA wired in code + `scripts/enable-captcha.sh` (needs your real Cloudflare keys)
- ✅ Reminders + Web Push: service worker, VAPID, `/api/reminders`, `/api/push/subscribe`, `/api/cron/reminders`, planner (5/15/30/60 min before, or 1/2/3 h timers), universal calendar-file fallback (`/api/ics`). Verified in real Chrome: subscribe → schedule → cron → notification shown. Scheduler for production: `scripts/schedule-reminders.sh <url>` (run after deploy)
- ✅ Sign guide (Schilder-Lexikon) at `/signs`: 28 entries verified against the official StVO text (Anlage 2/3, §§ 12–13), live "what applies at this time" check with a time picker, profile-aware; replaces `/demo` (redirect). Sign numbers are only shown when verified (`lib/signs/verified.ts`); the scanner now strips unverified numbers.
- ✅ Impressum/controller details come from `LEGAL_NAME`, `LEGAL_ADDRESS`, `LEGAL_EMAIL` env vars (not in git)
- ✅ Owner statistics views (`analytics.*` in Supabase), accuracy test harness (`npm run eval`, 54/54 on the synthetic set; real photos still needed), security headers, a11y fixes (contrast), iPhone install help (Safari/Chrome/in-app detection), silent push-subscription refresh, friendly "busy" error for Gemini quota (key is on the FREE tier: 15 requests/min per model)
- ✅ Cost cap: per-address (6/min, 60/day), per-user (20/day) and global (500/day) scan limits, IPv6 /64-aware; Gemini call log (`analytics.ai_daily`, `quota_hits`); shutter button centring fix
- ⏳ CAPTCHA: code + script ready, needs the user's Cloudflare Turnstile keys (see README)
- ✅ Nearby-parking data proof (Berlin): `npm run osm:build` turns OpenStreetMap + Berlin's official zone data (WFS, dl-de/zero) into 1,942 static geohash cell files (4.4 MB brotli for all of Berlin, ~17 KB per phone); tag→rules converter and `answerSides()` run on the device. 94,662 streets, 12,543 paid sides, 4,477 ticket machines; OSM zone numbers match the official zone in 99%, paid hours agree in ~90%. Gaps: 13,767 sides are mapped as separate bay areas (need bay→street association), `parking:*=no` means "no space mapped" (wording), official hours/prices should win over OSM on conflicts.
- ✅ Parking map (`/[lang]/nearby`): MapLibre + OpenFreeMap (positron, neutral base so the parking colours stand out). One thick coloured line per street side with white casing: green free, amber paid/conditions, violet residents, red no parking/stopping, slate dashed unclear, light dotted nothing mapped, white dots = sources disagree (check the sign). Time chips (now, +1/2/4 h, tomorrow 9:00), tap any street for both sides with price, requirements and when it changes, ticket machine, garages, scan link. Cells are static files in `public/parking` (nightly rebuild planned); position never leaves the device. Special bays (OSM, public access only): 413 disabled bays and 1,738 EV charging spots as small round markers from zoom 17 (chip toggle, default on); loading zones (0) and car-sharing (44) are too sparsely mapped to show; counts come only from tags, no badge claim.
- ✅ Offline map cache: `public/sw.js` keeps the street cells and base-map tiles you have already viewed (cells refreshed in the background, max ~600 cells and ~900 tiles); the app shell itself is not cached, so opening the app with no signal at all is not supported yet.
- ✅ Drive mode (phase 1 of crowd data): "Drive here" shows a driving route preview (OSM roads via an OSRM-compatible server through `/api/route`, set `ROUTING_URL` for your own; no live traffic) with time and distance; nothing starts until "Start". Then the phone is followed, the screen stays on (Wake Lock, only while the page is open), off-route reroutes, and arrival is detected on the device (`lib/drive/arrival.ts`). After ~2 min standing still, or after driving away, "Did you get a parking spot?" (yes/no, other free spots seen, reason, optional 140-char note) is stored in `park_outcomes` (street id + side, no coordinates; migration `20261202000000_park_outcomes.sql` must be applied) and a street shows "X of N found a spot" from 5 answers. Rewards/accounts are NOT built (idea only).
- ✅ Nightly map data refresh: `.github/workflows/refresh-parking-data.yml` (03:30 UTC + manual run) downloads Berlin, rebuilds the cells, refuses to publish if the result looks broken, and commits only when cells changed. No secrets, no database.
- ✅ Park here from the map: each parkable street side has a button that saves the spot (reminder, calendar file, share) and shows 🚗 on the map; "My car" chip flies back to it.
- ✅ Landing page simplified: Scan sign and Parking map as two big buttons with one line each, Upload photo and Sign guide as two smaller buttons, no example box.
- ✅ Address search on the map: `/api/geocode` asks Photon (komoot, OSM data) from our server so the visitor's IP is not passed on; Berlin results only, cached a day; results snap to the nearest street within 90 m. Privacy text updated (DE/EN).
- ✅ Map usage events (consent-aware, allow-listed): map_opened, map_location, map_street_checked (source, found, status, time option; ~150 m geohash only with location consent), map_time_changed, map_search (outcome + count only, never the text), map_legend_opened, map_error; park_here now says whether it came from the map or a scan.
- ✅ "Today" timeline on every street side in the map panel (24 h strip in the map colours, marker at the chosen time, screen-reader text). Built with the agent loop in `.claude/agents` (builder, tester, fixer) + `.claude/skills/feature-loop`: builder → tester (real browser) → fixer → retest; 2 rounds, PASS.
- ⏳ Next: ticket explainer (needs verified Berlin payment facts), real-photo accuracy test, then Phase 2 nearby map (OSM)
- ⏳ Before public launch: Gemini paid tier, fill legal placeholders, deploy to Vercel (fra1), Turnstile CAPTCHA on anonymous sign-in

---

## 0. Why this revamp

Today the product is split across three folders and two hosts:

| Folder | What it is | Host |
|---|---|---|
| `driver-intelligence/` | PRD + design brief (docs only) | — |
| `driver-intelligence-pwa/` | Vite + React 19 PWA, React Router, 8 screens, `tokens.css` design system | Vercel |
| `backend/` | Hono API: `POST /api/scan` → Gemini 2.5 Flash, `/health`, IP rate limit in KV | Cloudflare Workers |

Supabase schema exists (`users`, `scans`, `rate_limits`) but **nothing uses it**.

### Bugs found in the current code (fixed by the port)

1. **The model is never given the current date/time.** The prompt says "consider current day and time" but sends none, so the "now" verdict is a guess.
2. **Crop/rotate is ignored.** `Confirm` collects `cropBounds`/`rotation`; `Loading` sends the original blob.
3. **No client-side compression.** Phone photos are larger than the 2 MB server limit → `invalid_image`.
4. **Error codes are lost.** `api.service.ts` throws on `!response.ok`, so 429 becomes `network_error` and the limit screen never shows.
5. **Shared/reloaded results show mock data.** Result state lives only in router memory, and share uses `window.location.href`.
6. **There's a forced ~5 s delay on Loading** (hardcoded timeouts).
7. **The scan limit is inconsistent** (Home hardcodes 20/20, wrangler 20, `.env.example` 3).
8. **`@google/generative-ai` is deprecated**, and JSON is parsed by stripping code fences by hand.
9. CORS fallback returns `allowedOrigins[0]` for disallowed origins (harmless, but wrong).

---

## 1. Target architecture

```
Browser / Capacitor shell
   │  (client components, one api-client with configurable base URL)
   ▼
Next.js on Vercel (region fra1)
   ├─ app/*            UI (App Router)
   ├─ app/api/*        Route handlers (scan, spots, reminders, parking, events, me)
   └─ lib/*            ai, rules engine, supabase, privacy, share, push
   │
   ├──► Google Gemini (vision → structured sign rules) — PAID tier (see §6.6)
   ├──► Supabase (Frankfurt): Postgres + PostGIS, Auth (anonymous → magic link/Google/Apple), Storage, pg_cron
   ├──► OpenStreetMap Overpass + Berlin Open Data (nearby parking) — Phase 2
   └──► Web Push (VAPID) for reminders
```

### Core principle: **the model reads, code decides**
Gemini extracts *what the sign says* into a strict schema (`SignReading`).
A deterministic rules engine (`lib/rules`) checks that against **Europe/Berlin time, Berlin public holidays and the user's profile** (permit zone, EV, disabled badge) and returns:
`canParkNow`, `until`, `nextChange`, `requirements` (Parkscheibe, ticket, permit), `reason`.
Benefits: correct "until when", personalised verdicts, re-checking without another AI call, testable.

### Tech stack
| Concern | Choice |
|---|---|
| Framework | Next.js (latest stable, App Router) + TypeScript (strict) |
| Styling | Port existing `tokens.css` design system as-is (CSS modules) |
| Validation | Zod (shared between API + client) |
| AI | `@google/genai`, `gemini-2.5-flash`, `responseSchema` structured output |
| DB/Auth/Storage | Supabase (`@supabase/ssr`), region **eu-central-1** |
| Migrations | Supabase CLI SQL migrations in `supabase/migrations` |
| Time/holidays | `Intl`/`date-fns-tz` + `date-holidays` (DE-BE) |
| Push | `web-push` (VAPID); schedule via Supabase `pg_cron` → `/api/cron/reminders` |
| Maps (Phase 2) | MapLibre GL + OpenFreeMap/OSM tiles; Overpass API; Berlin Geoportal WFS |
| PWA | Web manifest + service worker (`@serwist/next`) |
| Native (Phase 4) | Capacitor (iOS/Android) |
| Tests | Vitest (rules engine, schemas), Playwright (scan flow) |

---

## 2. Folder structure

```
revamp-parking-with-next/
├─ app/
│  ├─ layout.tsx, page.tsx            Home
│  ├─ scan/page.tsx                   Camera → confirm (crop/rotate) → analyse
│  ├─ result/[scanId]/page.tsx        Result (loaded from DB, reload-safe)
│  ├─ spot/page.tsx                   Public share page (state in URL, no login needed)
│  ├─ spots/page.tsx                  My saved spots
│  ├─ nearby/page.tsx                 Phase 2 map
│  ├─ ticket/page.tsx                 Ticket explainer (scan a Knöllchen)
│  ├─ help/towed/page.tsx             "My car is gone" flow
│  ├─ help/accident/page.tsx          Accident guide (EU accident statement)
│  ├─ guides/[slug]/page.tsx          Licence conversion, LEZ, vignettes, winter tyres…
│  ├─ profile/page.tsx                Permit zone, vehicle, EV, sticker, consent toggles
│  ├─ settings/, about/, privacy/, imprint/
│  └─ api/
│     ├─ scan/route.ts                POST image → SignReading → Verdict
│     ├─ spots/route.ts               save / list parking spots
│     ├─ reminders/route.ts           create / cancel reminders
│     ├─ push/subscribe/route.ts
│     ├─ cron/reminders/route.ts      called by pg_cron (secret-protected)
│     ├─ events/route.ts              consent-aware analytics ingest
│     ├─ me/export/route.ts           GDPR export (Art. 15/20)
│     ├─ me/delete/route.ts           GDPR erase (Art. 17)
│     ├─ parking/nearby/route.ts      Phase 2
│     └─ health/route.ts
├─ components/                        Ported screens' building blocks (Icon, SignVisual, VerdictCard…)
├─ lib/
│  ├─ ai/        client.ts, prompt.ts, schemas.ts (SignReading, TicketReading)
│  ├─ rules/     evaluate.ts, holidays.ts, berlin-time.ts, sign-catalog.ts (StVO codes)
│  ├─ supabase/  server.ts, client.ts, middleware.ts, types.ts (generated)
│  ├─ privacy/   consent.ts, geohash.ts, events.ts (allow-listed event names/props)
│  ├─ share/     links.ts (Google Maps, WhatsApp, Web Share, /spot URL codec)
│  ├─ push/      webpush.ts
│  ├─ image/     compress.ts (client: crop/rotate/resize to ~1600px JPEG)
│  ├─ ratelimit/ db-ratelimit.ts (atomic Postgres function)
│  └─ api-client.ts                   single fetch wrapper, typed errors, base URL from env
├─ supabase/
│  ├─ migrations/*.sql
│  └─ seed.sql
├─ public/ (icons, manifest)
├─ tests/
├─ capacitor.config.ts                Phase 4
├─ .env.example
└─ PLAN.md
```

---

## 3. Identity & auth

**Anonymous-first, optional upgrade.**

1. First visit → `supabase.auth.signInAnonymously()` → real `auth.users` row, no email. Session cookie is *strictly necessary* for the requested service (saved spots, limits).
2. The user can upgrade (link identity) via **email magic link**, **Google**, **Apple** (Apple is mandatory on iOS if any social login is offered). History carries over.
3. Signed-in users get higher daily scan limits and cross-device sync.
4. Anti-abuse: Supabase CAPTCHA (Turnstile) on anonymous sign-in, plus a per-user + hashed-IP rate limit.
5. Housekeeping: anonymous users inactive for 13 months are deleted automatically (cron).

---

## 4. Data model (Supabase / Postgres, RLS on every table)

```sql
-- profiles: 1:1 with auth.users. Minimal, opt-in fields only.
profiles(
  user_id uuid pk references auth.users on delete cascade,
  locale text default 'en',            -- en | de
  home_city text default 'berlin',
  resident_permit_zone text,           -- e.g. '23' (Berlin Parkzone) — nullable
  has_disabled_badge boolean default false,
  created_at timestamptz, updated_at timestamptz
)

vehicles(
  id uuid pk, user_id uuid fk,
  kind text,                           -- car | van | motorbike | camper
  fuel text,                           -- petrol | diesel | ev | hybrid | lpg
  emission_sticker text,               -- green | yellow | red | none (DE Umweltplakette)
  euro_norm text,                      -- for EU LEZ checks
  next_hu_due date,                    -- TÜV/HU
  first_aid_kit_expiry date,
  winter_tyres_alpine boolean,
  -- NO licence plate, NO VIN
  created_at timestamptz
)

consents(
  user_id uuid fk, purpose text,       -- analytics | ai_improvement | location_history | marketing
  granted boolean, policy_version text, updated_at timestamptz,
  primary key (user_id, purpose)
)

scans(
  id uuid pk, user_id uuid fk,
  kind text,                           -- parking_sign | ticket | temporary_sign | not_a_sign
  reading jsonb,                       -- SignReading (structured, no image)
  verdict jsonb,                       -- evaluated result at scan time
  sign_codes text[],                   -- StVO codes e.g. {'314','1040-30'}
  confidence text,
  geohash text,                        -- precision 6 (~1.2km) ONLY if location shared; never exact
  model text, latency_ms int,
  feedback text,                       -- correct | wrong | unclear
  created_at timestamptz
)
-- Images are NOT stored by default. If the user opts in ("help improve"), store in a
-- private bucket with a 30-day TTL, with licence plates/faces blurred before upload.

saved_spots(
  id uuid pk, user_id uuid fk, scan_id uuid fk null,
  location geography(Point,4326),      -- exact, because the user explicitly saved it
  street_name text, note text,
  parked_at timestamptz, valid_until timestamptz,
  share_token text unique,             -- for /spot links that don't expose user_id
  ended_at timestamptz,
  created_at timestamptz
)
-- auto-delete saved spots 30 days after ended_at

reminders(
  id uuid pk, user_id uuid fk, spot_id uuid fk null,
  kind text,                           -- parking_expiry | parkscheibe | temp_no_parking | hu_due | kit_expiry | licence_conversion | ticket_deadline
  fire_at timestamptz, payload jsonb, sent_at timestamptz, cancelled_at timestamptz
)

push_subscriptions(id uuid pk, user_id uuid fk, endpoint text unique, keys jsonb, created_at timestamptz)

tickets(                               -- Knöllchen tracker
  id uuid pk, user_id uuid fk, scan_id uuid fk,
  offence_code text, amount_eur numeric, issued_on date, pay_by date,
  status text,                          -- open | paid | objected
  -- NO plate, NO case number stored in clear text
  created_at timestamptz
)

events(                                -- analytics, see §6
  id bigserial pk,
  user_id uuid null,                   -- set ONLY with analytics consent
  session_id uuid,                     -- random per app session, rotated daily
  name text,                           -- allow-listed (see lib/privacy/events.ts)
  props jsonb,                         -- allow-listed keys only, validated by Zod
  geohash5 text,                       -- ~5km, only with consent
  device_class text,                   -- mobile | tablet | desktop (no raw UA)
  app_version text,
  created_at timestamptz
)

daily_aggregates(                      -- anonymous, kept long-term (§6.4)
  day date, metric text, dims jsonb, value bigint
)

usage_limits(user_or_ip_hash text, day date, count int, primary key(user_or_ip_hash, day))
-- incremented atomically via a SECURITY DEFINER function `consume_scan(key, limit)`

-- Phase 3
community_reports(id, user_id, location geography, kind, details jsonb, expires_at, created_at)
```

RLS: users can only `select/insert/update/delete` their own rows; `events` is insert-only via the API; `daily_aggregates` has no user access.

---

## 5. Feature catalogue & phasing

Legend: 👤 = needs a profile (anonymous is enough) · 🔐 = benefits from a real login · 🌍 = scope

### Phase 1 — Port + foundation (MVP on Vercel)
| Feature | Notes |
|---|---|
| Scan a parking sign → explanation + "can I park **now**, until when" | Structured output + rules engine; recognises German StVO catalogue + common EU signs; "not a traffic sign" answer |
| Crop/rotate/compress on the device | Fixes bugs #2, #3 |
| Result page that survives reloads | `/result/[scanId]` from DB |
| Feedback (correct / wrong) | Stored on `scans.feedback`, which is the signal for AI quality later |
| Anonymous auth, profile, consents | §3 |
| Rate limit per user/IP-hash in Postgres | Replaces Cloudflare KV |
| Privacy-first analytics events | §6 |
| Privacy policy, imprint, consent sheet, export/delete | Required before launch |
| EN/DE | Fix the non-working toggle |

### Phase 1.5 — Park & remember
| Feature | 👤/🔐 | Notes |
|---|---|---|
| **"I'll park here"** → save spot (exact location, user-initiated) | 👤 | Reverse geocode the street name (Nominatim, with an attributed user-agent) |
| Share: Google Maps link (`maps/search/?api=1&query=lat,lng`), WhatsApp (`wa.me/?text=`), Web Share, copy | — | Google Maps link lets the user save the pin in Maps |
| Public `/spot?t=<share_token>` page | — | Countdown "parking valid for 40 min", OG image |
| **Personalised verdicts** (resident zone, EV, disabled badge) | 👤 | "Residents only" → "Yes, **you** can (zone 23)" |
| **Expiry reminders** (paid end, Parkscheibe max time, residents-only begins) | 👤 | Web Push; iOS needs the PWA installed (16.4+) |
| **Temporary no-parking sign** scan → reminder before it starts | 👤 | Berlin moving/construction signs; typical ~3-day lead time |
| **Ticket explainer** (scan a Knöllchen): offence, amount, deadline, pay/object how | 🔐 optional | Same pipeline, `TicketReading` schema; general info, not legal advice |

### Phase 2 — Nearby parking map
| Feature | Notes |
|---|---|
| Location permission → map around the user | MapLibre + OSM tiles |
| Streets nearby with parking rules | OSM `parking:left/right/both`, `…:restriction`, `…:fee`, `…:maxstay`, `…:zone` via Overpass; cached per tile |
| Official Berlin paid-parking zones (hours, prices) | Berlin Geoportal / Open Data (WFS) |
| Ticket machines | OSM `vending=parking_tickets` |
| "For **you**, now": allowed / paid / residents / until | Same rules engine + profile |
| Car parks & garages | OSM `amenity=parking`, optional Google Places later |
| EV charging points + charging-only bays | Bundesnetzagentur Ladesäulenregister (open data) |
| Likelihood score (never a guarantee) | Phase 1–2 anonymous aggregates feed it later |
| Navigate | Deep link to Google Maps / Apple Maps |

### Phase 2.5 — Driver toolkit (mostly content + light profile)
| Feature | 🌍 | 👤/🔐 |
|---|---|---|
| **"My car is gone"** (towed vs stolen; Berlin: ask the police where it was towed; what it costs) | Berlin → DE | — |
| **Low emission zones**: Berlin Umweltzone (inside S-Bahn ring, green sticker); EU: FR Crit'Air, IT ZTL, BE LEZ registration, ES ZBE, NL, AT… "Can **my car** enter?" | Berlin → EU | 👤 vehicle |
| **Vignettes/tolls when crossing borders** (AT, CH, CZ, SK, SI, HU…) + per-country checklist (speed limits, mandatory kit) | EU | 👤 vehicle |
| **Vehicle deadlines**: HU/TÜV, situational winter tyres (Alpine symbol required; M+S alone no longer counts since Oct 2024), first-aid kit expiry | DE | 🔐 |
| **Licence guide for expats**: non-EU licence validity (~6 months after registration) and conversion; old-licence exchange deadlines | Berlin → DE | 👤 reminder |
| **Accident guide**: step by step, European Accident Statement, photos, what to exchange | EU | 🔐 (photos in private storage) |

### Phase 3 — Community & AI
| Feature | Notes |
|---|---|
| Community reports ("spot free", "sign wrong", "temporary sign here") | 🔐, reputation, moderation, expiry |
| AI "where to look first" using anonymous aggregates (street × hour) | §6.4 |
| Personal assistant ("you usually park in Kreuzberg after 19:00…") | Only with `ai_improvement` consent |

### Phase 4 — Native
Capacitor iOS/Android shell: camera, geolocation, native push, share sheet. The API stays on Vercel. Allow the `capacitor://localhost` / `https://localhost` origins in CORS.

### Explicitly NOT doing
- Speed-camera warnings (using them while driving is illegal in DE, §23 (1c) StVO).
- Taking payments for parking (deep-link to the official/partner apps instead).
- Presenting output as legal advice (always "verify the sign").

---

## 6. Privacy, GDPR & analytics design

### 6.1 Key legal facts
- **Pseudonymous ≠ anonymous.** An anonymous Supabase UUID that links a user's events is still **personal data** (GDPR Recital 26). GDPR applies, and we comply with it instead of trying to avoid it.
- **IP addresses are personal data** (CJEU *Breyer*). Never store raw IPs; use a salted daily hash for rate limiting only.
- **German TDDDG §25**: storing or reading anything on the device (cookies, localStorage, IDs) needs **consent** unless strictly necessary for the service the user asked for. Auth session = necessary. Analytics ID = **consent**.
- **Location** isn't an Art. 9 special category but is high-risk. Systematic location tracking is on the German DSK DPIA "must" list → do a **DPIA** before Phase 2 location features.
- **EU AI Act Art. 50** transparency: tell users the result is AI-generated. These features are minimal/limited risk.

### 6.2 Legal basis per data type
| Data | Basis | Consent? |
|---|---|---|
| Scan request, verdict, saved spots, reminders | Art. 6(1)(b) — needed to provide the service | No |
| Rate-limit counter (hashed IP / user id) | Art. 6(1)(f) — abuse prevention | No |
| Aggregate counters without ID (scans/day, verdict mix) | Anonymous → outside GDPR | No |
| Per-user analytics events (`events.user_id`) | Art. 6(1)(a) | **Yes** (`analytics`) |
| Using a user's history to train/personalise AI | Art. 6(1)(a) | **Yes** (`ai_improvement`) |
| Location history beyond saved spots | Art. 6(1)(a) | **Yes** (`location_history`) |
| Storing sign photos | Art. 6(1)(a) | **Yes**, 30-day TTL, blurred |

### 6.3 Event pipeline (clean by construction)
- **Allow-list**: `lib/privacy/events.ts` defines every event name + its Zod props schema. Anything else is rejected at `/api/events`. No free text, no raw coordinates, no UA string, no IP.
- **Consent gate**: without `analytics` consent, the API stores the event **without `user_id` and without geohash** (it only increments anonymous counters).
- **Coarse location**: geohash precision 5 (~5 km) in events; exact coordinates only in `saved_spots`, which the user created on purpose.
- **Retention**: raw `events` 13 months → rolled into `daily_aggregates` → deleted. Saved spots 30 days after ended. Inactive anonymous users 13 months.
- **Logging**: no request bodies or images in logs; `console` calls go through a redacting logger. Vercel log retention stays short.
- **User rights**: `/api/me/export` (JSON of all rows), `/api/me/delete` (cascade delete via `auth.users`).
- Initial events: `app_opened`, `scan_started`, `scan_completed{verdict, sign_codes, confidence, latency_ms}`, `scan_feedback{value}`, `park_here`, `spot_shared{channel}`, `reminder_set{kind}`, `reminder_fired`, `profile_updated{fields_changed}`, `guide_viewed{slug}`, `nearby_opened`.

### 6.4 The "data graph" for future AI — two layers
1. **User layer (pseudonymous, consented, deletable):** profile → vehicles → scans → spots → reminders → events. Relational Postgres is enough (no graph DB needed). Powers personal features.
2. **World layer (truly anonymous, kept long-term):** e.g. `street_segment × weekday × hour → scans, % allowed, % wrong-feedback, saved-spot count`, published only when **k ≥ 10 distinct users** per cell, with no user ids. This is the valuable dataset for "parking likelihood" and sign-quality AI, and once properly anonymised it is outside GDPR.

### 6.5 Launch checklist (legal)
- [ ] Privacy policy (EN/DE), imprint (Impressum), AI-output disclaimer
- [ ] Consent sheet with separate toggles: analytics, AI improvement, location history
- [ ] Record of processing activities (Art. 30)
- [ ] Legitimate-interest assessment for rate limiting
- [ ] DPAs signed: Supabase, Vercel, Google
- [ ] DPIA before Phase 2 location features
- [ ] Have a privacy lawyer review before public launch (this plan is not legal advice)

### 6.5a Consent UX ("Help build Berlin's parking map")
Context: a free, non-commercial test app shared publicly (e.g. on LinkedIn). GDPR still applies; there is no hobby exemption for a public app.

- **No consent wall.** Consent is only valid if it is freely given (Art. 7(4), EDPB 05/2020: cookie walls are not valid consent). The app works fully in "Essentials" mode.
- **First-launch sheet**, two equally prominent buttons: **"Yes, help improve"** (accepts all) and **"Essentials only"**. "Customise" opens three toggles:
  1. `analytics`: usage events linked to an anonymous ID, to understand how the app is used
  2. `location_history`: precise scan/park locations stored to build street-level data (busy streets, parking patterns)
  3. `ai_improvement`: scan photos + results + feedback may be used to evaluate and train AI models that power the app
- Explain the value plainly ("your scans help map which Berlin streets are parkable and when"). Note 16+ (DE age of digital consent).
- The choice itself is stored in a first-party cookie/localStorage (strictly necessary, no consent needed for that) **and** in `consents` with timestamp + `policy_version` (Art. 7(1) proof).
- Withdrawing is one toggle in Settings, as easy as giving consent. Withdrawal stops future collection; per-user data can be deleted.
- Re-ask only when the policy version changes.

| | Essentials only | Accepted |
|---|---|---|
| Scan works, image sent to Gemini (paid tier, no Google training) to answer | ✅ | ✅ |
| Nearby map uses location for the request | ✅ transient, not stored | ✅ stored |
| Saved spots / reminders | ✅ (user-initiated) | ✅ |
| Anonymous counters (no ID): scan count, verdict, sign codes, ~5 km area | ✅ | ✅ |
| Cookieless daily visitor + funnel stats (server-side `hash(ip+ua+daily salt)`, nothing stored on the device, legitimate interest, Plausible-style) | ✅ | ✅ |
| Events linked to anonymous user ID (journeys, retention) | ❌ | ✅ |
| Precise location stored for street dataset | ❌ | ✅ |
| Photos/results kept for AI training & eval | ❌ | ✅ |

AI disclosure on every result: "Sign reading by AI. Street/parking data from OpenStreetMap & Berlin Open Data. Always verify the sign."

### 6.6 AI provider note
Google's Gemini API terms: free-tier prompts/images **may be used by Google to improve its products**, and the terms restrict free-tier use for apps serving users in the EEA/UK/CH. **Use the paid tier** (data not used for training) and list Google as a processor. Verify the current terms at setup.

---

## 7. API contracts (Phase 1)

`POST /api/scan` — body `{ image: dataURL (≤1.5MB), locale, location?: {lat,lng} }` (location only used transiently for geohash/holiday state)
→ `200 { scanId, reading: SignReading, verdict: Verdict }`
→ errors `{ error: { code: 'invalid_image'|'not_a_sign'|'blurry'|'rate_limited'|'server_error', message } }` with correct HTTP status.

```ts
SignReading = {
  isTrafficSign: boolean,
  signs: Array<{
    stvoCode?: string,            // '283','286','314','315','325.1','1020-32',…
    type: 'no_stopping'|'no_parking'|'parking'|'resident_parking'|'parking_disc'|'paid'|'loading'|'ev_charging'|'disabled'|'taxi'|'temporary'|'other',
    rules: Array<{
      days?: ('mo'|'tu'|'we'|'th'|'fr'|'sa'|'su'|'holiday')[],
      from?: 'HH:MM', to?: 'HH:MM',
      maxStayMinutes?: number,
      requires?: ('parking_disc'|'ticket'|'resident_permit'|'ev_charging'|'disabled_badge')[],
      permitZone?: string,
      vehicleTypes?: string[],
      validFromDate?: string, validToDate?: string,   // temporary signs
    }>,
    arrows?: 'left'|'right'|'both'|'none',
    rawText: string,
  }>,
  warnings: string[],
  confidence: 'low'|'medium'|'high',
}

Verdict = {
  status: 'allowed'|'allowed_with_conditions'|'not_allowed'|'residents_only'|'unclear',
  canParkNow: boolean|null,
  until?: ISODateTime, nextChange?: { at: ISODateTime, to: Verdict['status'] },
  requirements: string[],
  headline: string, explanation: string, advice: string,
  personalised: boolean,
}
```

---

## 8. Environment variables

```
GEMINI_API_KEY=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=          # server only
NEXT_PUBLIC_API_BASE_URL=           # empty on web; absolute URL for Capacitor
NEXT_PUBLIC_VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
CRON_SECRET=
IP_HASH_SALT=                       # rotated daily via derivation
DAILY_SCAN_LIMIT_ANON=10
DAILY_SCAN_LIMIT_USER=30
TURNSTILE_SECRET_KEY=
```

Vercel: Functions region `fra1`; max request body 4.5 MB (we send ≤1.5 MB).

---

## 9. Milestones

**M1 — Scaffold (Phase 1)**
- [ ] Next.js + TS strict, ESLint, Vitest, tokens.css ported, PWA manifest
- [ ] Supabase project (Frankfurt) + migrations 001 (profiles, consents, scans, usage_limits, events, daily_aggregates) + RLS
- [ ] Anonymous auth middleware

**M2 — Scan pipeline**
- [ ] `lib/ai` with `@google/genai` + responseSchema + StVO-aware prompt with explicit Berlin date/time/holiday context
- [ ] `lib/rules` evaluator + tests (Mo–Fr 9–18, holidays, Parkscheibe 2h, resident zones, overnight ranges, temporary dates)
- [ ] `/api/scan` with rate limit, typed errors, scan persisted
- [ ] Port Home, Camera, Confirm (real crop/rotate/compress), Loading (no fake delay), Result, Error, Settings, About

**M3 — Privacy & launch**
- [ ] Consent sheet, `/api/events` allow-list, export/delete, privacy/imprint pages
- [ ] Deploy to Vercel, smoke test on iOS Safari + Android Chrome

**M4 — Phase 1.5** spots, share, `/spot`, personalised profile, push reminders, temp-sign reminders, ticket explainer

**M5 — Phase 2** nearby map (DPIA first)

**M6 — Phase 2.5** toolkit guides & vehicle deadlines

**M7 — Phase 3/4** community, AI aggregates, Capacitor apps

---

## 10a. Competitive landscape (checked 2026-11-29)

| Player | What they do | Berlin street rules? | Our answer |
|---|---|---|---|
| Sign-scanner apps: Can I Park Here AI, ParkClear, ParkBuddy, Parky.AI, ParkSnap, Parkello, **Parkis** | Photo → yes/no + why. Mostly US/CA/UK/AU, native, often paid. Parkis mentions parking discs and has a map | No German depth (StVO, Anwohner zones, holidays) | StVO-aware reading + deterministic "until when" in Berlin time/holidays, **personalised** (resident zone, EV, badge), reminders, free, web, EN/DE for expats |
| ChatGPT / Gemini / Google Lens | Can explain a sign photo | No | One tap, time-aware, rules engine, save/share/remind. Not a generic chat |
| SpotAngels | Crowdsourced street-parking rules map | North America + London only | We build the Berlin version on OSM + Senate data |
| Google Maps | "Parking difficulty" forecast (some DE cities), garages | No street rules | Deep-link to Google Maps for navigation/saving |
| OSM Verkehrswende Berlin | Volunteers mapped Berlin street parking; Senate 2022/23 survey imported into OSM; analysis maps (Neukölln, Xhain) | Yes, as **data**, not a consumer app | **Our main data source** for the nearby map (Phase 2) |
| Payment apps: EasyPark, Parkster, PARCO, others (provider varies by city) | Pay street parking | Pay, not explain | Deep-link "pay here"; we don't take payments |
| Parkopedia, ampido | Off-street car parks, prices, booking | No | Show OSM car parks; optionally deep-link to ampido |
| ADAC Drive | Fuel prices, charging, garages, route, tolls/vignettes, LEZ, speed limits, "where I parked" | No | **Don't compete** on fuel/tolls/vignettes; only bring LEZ/vignette info in when it touches parking/trips |

**Positioning:** "Can **I** park **here**, **now**, and until when, plus the nearest street where I can," for Berlin first. Nobody consumer-facing does street-level rules for Berlin.

**Priority changes from this research:**
- Phase 2 nearby street map = the main differentiator. Start the OSM data spike in parallel with Phase 1.5.
- Deprioritise the EU toolkit items ADAC already covers (vignettes, tolls, fuel); keep the Berlin-specific ones (towed car, temporary signs, tickets, licence conversion).
- Digital parking disc: a phone screen is **not** a legal Parkscheibe in DE (electronic discs need approved devices). We only **remind**.
- Add **demo mode** in Phase 1 (sample Berlin signs from `test_images/`) so LinkedIn visitors outside Berlin can try it.

## 10b. Curated feature list (best of the competitors → Berlin → Germany → EU)

Approach: take each competitor's strongest idea, rebuild it on **open data + our rules engine**, launch in Berlin, then add countries through "country packs".

Scope columns: **B** = Berlin, **DE** = Germany, **EU** = FR, NL, AT, PL, ES, PT, … · ✅ planned · ◐ partial/beta · — not yet

### A. Understand the sign
| # | Feature | Inspired by | Our version | B | DE | EU | Phase |
|---|---|---|---|---|---|---|---|
| A1 | Photo → "can I park now, until when" | All sign scanners | StVO-aware reading + deterministic rules engine (local time, holidays) | ✅ | ✅ | ◐ beta | 1 |
| A2 | Multiple signs + supplementary panels in one photo | Parky.AI | Combine main sign + Zusatzzeichen (arrows, times, vehicle types) | ✅ | ✅ | ◐ | 1 |
| A3 | Exceptions: loading zones, street cleaning, market days, taxi, EV-only | ParkClear | Extra sign types in schema + rules | ✅ | ✅ | ◐ | 1 |
| A4 | Personalised verdict ("**you** can, zone 23") | none of them | Profile: resident zone, EV, disabled badge, vehicle type | ✅ | ✅ | ✅ | 1.5 |
| A5 | Many languages | Parkello (30+) | EN/DE first, then TR, AR, PL, UK, RU, ES, FR, PT (Berlin communities + expansion) | ✅ | ✅ | ✅ | 1.5 |
| A6 | Scan via WhatsApp (send a photo, get an answer) | ParkSnap | WhatsApp Cloud API bot on the same `/api/scan` | — | — | — | 3 (cost check) |

### B. Park & remember
| # | Feature | Inspired by | Our version | B | DE | EU | Phase |
|---|---|---|---|---|---|---|---|
| B1 | "Where I parked" + countdown | Google Maps, ADAC Drive, SpotAngels | Saved spot with `valid_until` from the verdict | ✅ | ✅ | ✅ | 1.5 |
| B2 | Parking disc reminder | Parkis (digital disc) | **Reminder only.** A phone screen isn't a legal Parkscheibe; shows the correct disc time (rounded up to the next half hour) | ✅ | ✅ | ◐ (FR/AT/ES blue zones) | 1.5 |
| B3 | Alerts before parking ends / rules change | Payment apps | Push 15/5 min before `until` or `nextChange` | ✅ | ✅ | ✅ | 1.5 |
| B4 | Share / save spot | Google Maps | Maps link, WhatsApp, `/spot` page | ✅ | ✅ | ✅ | 1.5 |
| B5 | "Pay here" | EasyPark, Parkster, PARCO… | Deep link to the provider(s) licensed in that city/zone; we never take payment | ◐ | ◐ | ◐ | 2 |

### C. Find parking
| # | Feature | Inspired by | Our version | B | DE | EU | Phase |
|---|---|---|---|---|---|---|---|
| C1 | Street-rules map (each side: allowed / paid / residents / times / max stay) | SpotAngels + OSM Verkehrswende | OSM `parking:*` tags + official zone data, coloured for **you, now** | ✅ | ◐ by city coverage | ◐ via national open data | 2 |
| C2 | Nearest legal street from where I stand | — | Rank nearby segments by distance + "allowed for me until ≥ X" | ✅ | ◐ | ◐ | 2 |
| C3 | Ticket machines | — | OSM `vending=parking_tickets` | ✅ | ◐ | ◐ | 2 |
| C4 | Car parks: price, hours, live occupancy | Parkopedia | OSM `amenity=parking` + national DATEX II feeds (DE Mobilithek, etc.) | ✅ | ✅ | ◐ | 2 |
| C5 | Book a private / garage spot | ampido | Deep link only | ◐ | ◐ | — | 3 |
| C6 | EV charging + charging-bay rules, prices/occupancy | ADAC Drive, Berlin 2026 charging map | BNetzA Ladesäulenregister + Berlin data; "can I park in this charging bay?" | ✅ | ✅ | ◐ | 2 |
| C7 | Parking likelihood by street × hour | Google "parking difficulty" | Built from **our** anonymous aggregates (k ≥ 10) + consented events | ◐ | — | — | 3 |
| C8 | Community reports: "leaving my spot", "sign wrong", "temporary sign here" | SpotAngels crowdsourcing | Expiring reports, reputation, moderation | ✅ | ◐ | — | 3 |

### D. Avoid fines & trouble
| # | Feature | Inspired by | Our version | B | DE | EU | Phase |
|---|---|---|---|---|---|---|---|
| D1 | Temporary no-parking / event / street works alerts | SpotAngels street-cleaning alerts | Scan the temporary sign → reminder; later city roadworks/events data | ✅ | ✅ | ◐ | 1.5 |
| D2 | Ticket explainer + deadline tracking | Extends the scanners | Scan the ticket → offence, amount, pay-by, how to object | ✅ | ✅ | ◐ | 1.5 |
| D3 | "My car is gone" (towed vs stolen) | — | Guided flow per city | ✅ | ✅ | ◐ | 2.5 |
| D4 | Low emission zone check | ADAC Drive | DE Umweltzone, FR Crit'Air/ZFE, NL milieuzones, ES ZBE/DGT labels, BE LEZ… for **my car** | ✅ | ✅ | ✅ | 2.5 |

### E. Trips & car (low priority: ADAC Drive is strong here)
| # | Feature | Inspired by | Our version | B | DE | EU | Phase |
|---|---|---|---|---|---|---|---|
| E1 | Vehicle deadlines (HU/TÜV, winter tyres, first-aid kit) | — | Reminders from vehicle profile | ✅ | ✅ | — | 2.5 |
| E2 | Licence conversion guide (expats) | — | Content + reminder | ✅ | ✅ | ◐ | 2.5 |
| E3 | Vignettes/tolls when crossing borders | ADAC Drive | Short checklist per country, links to official digital vignettes | — | — | ✅ | 3 |
| E4 | Fuel prices | ADAC Drive, Clever Tanken | Tankerkönig (MTS-K open data), only if users ask | — | ◐ | — | 3 (optional) |
| E5 | Accident guide (European Accident Statement) | — | Guided flow + photos | ✅ | ✅ | ✅ | 3 |

### Country packs (how we scale beyond Berlin)
Each country = `lib/rules/countries/<cc>/`: sign catalogue + prompt hints, holiday calendar (`date-holidays`, incl. regional), local concepts, and data adapters behind one `ParkingSegment` interface. **Scanning launches everywhere as beta. The nearby map turns on per city only once its data covers ≥ 70% of streets.**

| Country | Key local concepts | Candidate open data (verify in data spike) |
|---|---|---|
| 🇩🇪 Germany | Parkscheibe, Bewohnerparken, Parkraumbewirtschaftung, Umweltzone, state holidays | OSM (Berlin strong, other cities patchy), Mobilithek (national access point, DATEX II), MobiData BW, city open-data portals |
| 🇫🇷 France | Zone bleue (European disc), stationnement payant/résident, Crit'Air & ZFE | transport.data.gouv.fr (national access point), Paris Open Data (parking places & tariff zones) |
| 🇳🇱 Netherlands | Blauwe zone, vergunninghouders, zone codes for paid parking | **RDW Open Data Parkeren** (national areas, tariffs, times), probably the best in the EU |
| 🇦🇹 Austria | Kurzparkzone (all of Vienna), Parkpickerl, Parkschein/Handyparken | Vienna OGD (short-stay zones, Parkpickerl areas) |
| 🇵🇱 Poland | SPP paid zones (Strefa Płatnego Parkowania) | Warsaw open data, national access point |
| 🇪🇸 Spain | Madrid SER (blue/green), Barcelona Àrea Verda/Blava, ZBE + DGT labels | Madrid & Barcelona open data, DGT national access point |
| 🇵🇹 Portugal | Lisbon EMEL zones | Lisboa Aberta open data |

EU-wide lever: under the ITS Directive, every member state runs a **National Access Point** for parking/traffic data. That's one adapter pattern per country instead of per city.

## 10. Decisions
- ✅ Supabase: **new project in eu-central-1 (Frankfurt)**
- ✅ Domain: **none yet, use the Vercel URL** (`*.vercel.app`). Apple login is deferred until there's a domain (magic link + Google only).
- ✅ Purpose: free, non-commercial test app, shared on LinkedIn. Analytics are used only to improve the app.
- ✅ Consent: opt-in banner, no wall (§6.5a)
- ⏳ Gemini paid tier billing account
- ⏳ Who is listed in the imprint / as data controller (the owner, as a private person)

## Driver-pain features (2026-12-04, from German driver complaints)
- ✅ **Machine broken?** (`lib/content/machine.ts`, `components/MachineHelp.tsx`): on a paid street card. Rules of thumb with sources (a machine is broken only if it really fails, ~150 m is a guideline not a law, disc only if no working machine within reach, handwritten note does not count), the free Berlin hotline 0800 990 990 1, and the next three machines with distance. We never claim a machine works or not.
- ✅ **Parking disc helper** (`lib/content/disc.ts`, `components/DiscHelper.tsx`): a drawn disc with the arrow at the next half hour, plus the four rules that cost fines (blue-white only, next half hour, no turning forward, readable). Shown on scan results and map cards that need a disc. Source: ADAC.
- ✅ **Proof photos** (`lib/client/proof.ts`, `components/ProofPanel.tsx`): sign / ticket / machine / car photos with date, time and (with location consent) place burned in. IndexedDB on the phone only, 30 days, max 24, shareable. The time is the phone's clock: a memory aid, not an official record (stated in the UI). In Park here, the spot page and the machine help.
- Reminders before expiry already existed (ReminderPanel).

## Holiday, height, walk, cost and saved places (2026-12-04)
- ✅ **Holiday banner** (`lib/content/holiday.ts`): home and map (map follows the chosen time). Says many paid hours don't apply, not all; bans can still apply.
- ✅ **Garage height limits**: `maxheight` from car parks and their entrances (nearest car park within 30 m, lowest value). 153 of 1,543 garages had one on 2026-12-04; nothing is shown when unknown.
- ✅ **Walk back to the car** (`components/WalkBack.tsx`, `/api/route?mode=foot`): own map, foot route, live distance. Replaces the Google directions button.
- ✅ **Machine or app cost** (`lib/content/fees.ts`): providers' Germany-wide published fees as of 2026-12-04; re-check them now and then. PayByPhone publishes none.
- ✅ **Saved places** (`lib/osm/places.ts`, `components/SavedPlaces.tsx`): on the device only, max 5, zone changes shown when the app is opened. No push (that would need places stored on the server).

## My places (2026-12-04), step 1 of 3
- ✅ Favourites (max 20, renameable) and parking history (max 200, 20 per scroll step) on `/[lang]/places`, on the device only. History is written on "Park here"; duration only when the driver ends parking.
- ⏭ Step 2: map filters (Favourites, Recent last 20, Only mine). Step 3: one-tap tags when ending parking, shared only with consent.
