import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SECRET = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

export const supabaseEnabled = Boolean(URL && KEY);

/** Per-request client acting as the signed-in (possibly anonymous) user. RLS applies. */
export async function userClient(): Promise<SupabaseClient | null> {
  if (!URL || !KEY) return null;
  const store = await cookies();
  return createServerClient(URL, KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Called from a context that can't set cookies; the browser client refreshes the session.
        }
      },
    },
  });
}

let admin: SupabaseClient | null = null;
/** Service client for server-only writes (events, rate limits). Bypasses RLS — never expose. */
export function adminClient(): SupabaseClient | null {
  if (!URL || !SECRET) return null;
  return (admin ??= createClient(URL, SECRET, { auth: { persistSession: false, autoRefreshToken: false } }));
}

export async function currentUserId(): Promise<string | null> {
  const sb = await userClient();
  if (!sb) return null;
  const { data } = await sb.auth.getUser();
  return data.user?.id ?? null;
}
