import { timingSafeEqual } from "node:crypto";
import * as webpush from "web-push";
import { adminClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/server/http";

export const maxDuration = 30;

let configured = false;
function configure(): boolean {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  if (!configured) {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || "https://example.org", pub, priv);
    configured = true;
  }
  return true;
}

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return given.length === want.length && timingSafeEqual(given, want);
}

interface Claimed {
  id: string;
  user_id: string;
  payload: { title?: string; body?: string; url?: string };
}

/** Called every minute by Supabase pg_cron: sends all due reminders as Web Push notifications. */
async function run(req: Request) {
  if (!authorized(req)) return apiError("unauthorized", 401);
  const admin = adminClient();
  if (!admin || !configure()) return apiError("server_error", 503);

  const { data, error } = await admin.rpc("claim_due_reminders", { p_limit: 50 });
  if (error) {
    console.error("claim reminders failed", error.message);
    return apiError("server_error", 500);
  }
  const due = (data ?? []) as Claimed[];
  let sent = 0, failed = 0, noDevice = 0;

  await Promise.all(
    due.map(async (r) => {
      const { data: subs } = await admin.from("push_subscriptions").select("endpoint, keys").eq("user_id", r.user_id);
      if (!subs?.length) return void noDevice++;
      const payload = JSON.stringify({ title: r.payload.title, body: r.payload.body, url: r.payload.url ?? "/", tag: r.id });
      await Promise.all(
        subs.map(async (s) => {
          try {
            await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, payload, { TTL: 1800, urgency: "high" });
            sent++;
          } catch (err) {
            failed++;
            const status = (err as { statusCode?: number }).statusCode;
            if (status === 404 || status === 410) {
              console.warn("push subscription expired, removing", status, String((err as { body?: string }).body ?? "").slice(0, 200));
              await admin.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
            }
            else console.error("push failed", status, (err as Error).message?.slice(0, 120));
          }
        }),
      );
    }),
  );
  return Response.json({ claimed: due.length, sent, failed, noDevice });
}

export const GET = run;
export const POST = run;
