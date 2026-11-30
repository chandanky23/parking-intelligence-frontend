import { z } from "zod";
import { adminClient, currentUserId } from "@/lib/supabase/server";
import { apiError } from "@/lib/server/http";

const sub = z.object({
  endpoint: z.url().startsWith("https://").max(1000),
  keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }),
});

/** Register this device for push. Uses the service client so a device can move between anonymous users. */
export async function POST(req: Request) {
  const parsed = sub.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiError("bad_request", 400);
  const userId = await currentUserId();
  const admin = adminClient();
  if (!userId || !admin) return apiError("unauthorized", 401);
  const { error } = await admin
    .from("push_subscriptions")
    .upsert({ user_id: userId, endpoint: parsed.data.endpoint, keys: parsed.data.keys }, { onConflict: "endpoint" });
  if (error) {
    console.error("push subscribe failed", error.message);
    return apiError("server_error", 500);
  }
  return new Response(null, { status: 204 });
}

export async function DELETE(req: Request) {
  const parsed = z.object({ endpoint: z.url() }).safeParse(await req.json().catch(() => null));
  const userId = await currentUserId();
  const admin = adminClient();
  if (!parsed.success || !userId || !admin) return new Response(null, { status: 204 });
  await admin.from("push_subscriptions").delete().eq("endpoint", parsed.data.endpoint).eq("user_id", userId);
  return new Response(null, { status: 204 });
}
