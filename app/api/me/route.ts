import { z } from "zod";
import { adminClient, currentUserId, userClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/server/http";

const POLICY_VERSION = "2026-11-29";

const update = z.object({
  consent: z.object({ analytics: z.boolean(), location: z.boolean(), ai: z.boolean() }).optional(),
  profile: z
    .object({
      residentZone: z.string().max(20).optional(),
      ev: z.boolean().optional(),
      disabledBadge: z.boolean().optional(),
      vehicle: z.enum(["car", "truck", "bus", "motorcycle", "trailer", "camper"]).optional(),
      locale: z.enum(["de", "en"]).optional(),
    })
    .optional(),
});

/** Save consent and/or profile for the current (anonymous) user. */
export async function POST(req: Request) {
  const parsed = update.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiError("bad_request", 400);
  const userId = await currentUserId();
  const sb = await userClient();
  if (!userId || !sb) return new Response(null, { status: 204 });

  const { consent, profile } = parsed.data;
  if (consent) {
    const rows = (
      [
        ["analytics", consent.analytics],
        ["location_history", consent.location],
        ["ai_improvement", consent.ai],
      ] as const
    ).map(([purpose, granted]) => ({
      user_id: userId, purpose, granted, policy_version: POLICY_VERSION, updated_at: new Date().toISOString(),
    }));
    const { error } = await sb.from("consents").upsert(rows);
    if (error) console.error("consent upsert failed", error.message);
  }
  if (profile) {
    const { error } = await sb.from("profiles").upsert({
      user_id: userId,
      resident_zone: profile.residentZone || null,
      ev: profile.ev ?? false,
      disabled_badge: profile.disabledBadge ?? false,
      vehicle: profile.vehicle ?? "car",
      locale: profile.locale ?? "de",
      updated_at: new Date().toISOString(),
    });
    if (error) console.error("profile upsert failed", error.message);
  }
  return new Response(null, { status: 204 });
}

/** GDPR Art. 15/20: export everything stored for me. */
export async function GET() {
  const userId = await currentUserId();
  const sb = await userClient();
  if (!userId || !sb) return Response.json({ userId: null, data: {} });
  const tables = ["profiles", "consents", "scans", "saved_spots", "reminders"] as const;
  const entries = await Promise.all(
    tables.map(async (t) => [t, (await sb.from(t).select("*").eq("user_id", userId)).data ?? []] as const),
  );
  return new Response(JSON.stringify({ userId, exportedAt: new Date().toISOString(), data: Object.fromEntries(entries) }, null, 2), {
    headers: {
      "content-type": "application/json",
      "content-disposition": 'attachment; filename="driver-intelligence-export.json"',
    },
  });
}

/** GDPR Art. 17: erase me. Deleting the auth user cascades to every table. */
export async function DELETE() {
  const userId = await currentUserId();
  const admin = adminClient();
  if (!userId || !admin) return new Response(null, { status: 204 });
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    console.error("delete user failed", error.message);
    return apiError("server_error", 500);
  }
  const sb = await userClient();
  await sb?.auth.signOut();
  return new Response(null, { status: 204 });
}
