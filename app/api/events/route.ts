import { EVENT_SCHEMAS, eventEnvelope, type EventName } from "@/lib/analytics/events";
import { adminClient, currentUserId } from "@/lib/supabase/server";
import { dailyVisitorHash, deviceClass } from "@/lib/server/identity";

/**
 * Consent-aware analytics ingest.
 * - Unknown events / props are rejected (allow-list).
 * - user_id only with analytics consent; geohash only with location consent.
 * - Without consent we keep an anonymous, daily-rotating visitor hash (cookieless, legitimate interest).
 */
export async function POST(req: Request) {
  const env = eventEnvelope.safeParse(await req.json().catch(() => null));
  if (!env.success || !(env.data.name in EVENT_SCHEMAS)) return new Response(null, { status: 400 });
  const name = env.data.name as EventName;
  const props = EVENT_SCHEMAS[name].safeParse(env.data.props);
  if (!props.success) return new Response(null, { status: 400 });

  const sb = adminClient();
  if (!sb) {
    if (process.env.NODE_ENV === "development") console.log("[event]", name, props.data);
    return new Response(null, { status: 204 });
  }

  const { consent } = env.data;
  const userId = consent.analytics ? await currentUserId() : null;
  const { error } = await sb.from("events").insert({
    user_id: userId,
    visitor_day_hash: dailyVisitorHash(req),
    name,
    props: props.data,
    geohash: consent.location ? env.data.geohash : null,
    device_class: deviceClass(req),
    app_version: env.data.appVersion,
  });
  if (error) console.error("event insert failed", error.message);
  return new Response(null, { status: 204 });
}
