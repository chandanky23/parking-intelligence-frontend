import { z } from "zod";
import { currentUserId, userClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/server/http";

const MAX_PENDING = 10;
const HORIZON_MS = 8 * 24 * 60 * 60_000;

const body = z.object({
  spotId: z.uuid(),
  lang: z.enum(["de", "en"]),
  items: z
    .array(
      z.object({
        kind: z.enum(["parking_expiry", "rule_change", "temp_no_parking"]),
        fireAt: z.iso.datetime(),
        title: z.string().min(1).max(80),
        body: z.string().min(1).max(200),
        url: z.string().max(400).startsWith("/"),
      }),
    )
    .min(1)
    .max(4),
});

/** Create reminders for a parked spot. Replaces any pending reminders for the same spot. */
export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiError("bad_request", 400);
  const userId = await currentUserId();
  const sb = await userClient();
  if (!userId || !sb) return apiError("unauthorized", 401);

  const { spotId, lang, items } = parsed.data;
  const now = Date.now();
  const valid = items.filter((i) => {
    const t = new Date(i.fireAt).getTime();
    return t > now + 5_000 && t < now + HORIZON_MS;
  });
  if (!valid.length) return apiError("bad_request", 400);

  // replace semantics: cancel pending reminders of this spot first
  await sb
    .from("reminders")
    .update({ cancelled_at: new Date().toISOString() })
    .eq("user_id", userId)
    .filter("payload->>spotId", "eq", spotId)
    .is("sent_at", null)
    .is("cancelled_at", null);

  const { count } = await sb
    .from("reminders")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .is("sent_at", null)
    .is("cancelled_at", null);
  if ((count ?? 0) + valid.length > MAX_PENDING) return apiError("rate_limited", 429);

  const { error } = await sb.from("reminders").insert(
    valid.map((i) => ({
      user_id: userId,
      kind: i.kind,
      fire_at: i.fireAt,
      payload: { spotId, lang, title: i.title, body: i.body, url: i.url },
    })),
  );
  if (error) {
    console.error("reminder insert failed", error.message);
    return apiError("server_error", 500);
  }
  return Response.json({ scheduled: valid.length });
}

/** Cancel pending reminders for a spot (e.g. when the user ends parking). */
export async function DELETE(req: Request) {
  const spotId = new URL(req.url).searchParams.get("spotId");
  if (!z.uuid().safeParse(spotId).success) return apiError("bad_request", 400);
  const userId = await currentUserId();
  const sb = await userClient();
  if (!userId || !sb) return new Response(null, { status: 204 });
  await sb
    .from("reminders")
    .update({ cancelled_at: new Date().toISOString() })
    .eq("user_id", userId)
    .filter("payload->>spotId", "eq", spotId!)
    .is("sent_at", null)
    .is("cancelled_at", null);
  return new Response(null, { status: 204 });
}
