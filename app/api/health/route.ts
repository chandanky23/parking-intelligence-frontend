import { connection } from "next/server";
import { supabaseEnabled } from "@/lib/supabase/server";
import { MODEL } from "@/lib/ai/read-sign";

export async function GET() {
  await connection();
  return Response.json({
    status: "ok",
    time: new Date().toISOString(),
    ai: Boolean(process.env.GEMINI_API_KEY),
    model: MODEL,
    db: supabaseEnabled,
  });
}
