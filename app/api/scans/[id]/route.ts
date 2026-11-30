import { z } from "zod";
import { userClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/server/http";

const uuid = z.uuid();

/** Fetch one of my own scans (RLS ensures ownership). Used when the result page is reloaded. */
export async function GET(_req: Request, ctx: RouteContext<"/api/scans/[id]">) {
  const { id } = await ctx.params;
  if (!uuid.safeParse(id).success) return apiError("not_found", 404);
  const sb = await userClient();
  if (!sb) return apiError("not_found", 404);
  const { data } = await sb.from("scans").select("id, reading, created_at").eq("id", id).maybeSingle();
  if (!data) return apiError("not_found", 404);
  return Response.json({ id: data.id, reading: data.reading, createdAt: data.created_at });
}

const feedback = z.object({ value: z.enum(["correct", "wrong"]) });

export async function PATCH(req: Request, ctx: RouteContext<"/api/scans/[id]">) {
  const { id } = await ctx.params;
  const parsed = feedback.safeParse(await req.json().catch(() => null));
  if (!uuid.safeParse(id).success || !parsed.success) return apiError("bad_request", 400);
  const sb = await userClient();
  if (!sb) return new Response(null, { status: 204 });
  await sb.from("scans").update({ feedback: parsed.data.value }).eq("id", id);
  return new Response(null, { status: 204 });
}
