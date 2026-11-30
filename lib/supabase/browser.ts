"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCaptchaToken } from "@/lib/client/turnstile";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let client: SupabaseClient | null = null;

export function browserClient(): SupabaseClient | null {
  if (!URL || !KEY) return null;
  return (client ??= createBrowserClient(URL, KEY));
}

let ensuring: Promise<string | null> | null = null;

/** Make sure there is a session; creates an anonymous user on first visit (no email, no PII). */
export function ensureAnonymousSession(): Promise<string | null> {
  const sb = browserClient();
  if (!sb) return Promise.resolve(null);
  return (ensuring ??= (async () => {
    const { data } = await sb.auth.getSession();
    if (data.session) return data.session.user.id;
    // Bot protection: a Turnstile token is required once CAPTCHA is enabled in Supabase Auth.
    const captchaToken = await getCaptchaToken();
    const res = await sb.auth.signInAnonymously(captchaToken ? { options: { captchaToken } } : undefined);
    return res.data.user?.id ?? null;
  })().catch(() => {
    ensuring = null;
    return null;
  }));
}
