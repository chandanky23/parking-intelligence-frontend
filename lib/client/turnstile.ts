"use client";

/**
 * Cloudflare Turnstile (privacy-friendly CAPTCHA) used to protect anonymous sign-in from bots.
 * Mode "interaction-only": invisible for almost everyone, a small challenge appears only if needed.
 * Disabled (returns undefined) when NEXT_PUBLIC_TURNSTILE_SITE_KEY is not set, e.g. in local dev.
 */
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

interface TurnstileApi {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  remove: (id: string) => void;
}
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let loading: Promise<TurnstileApi> | null = null;
function loadScript(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  return (loading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile missing")));
    s.onerror = () => {
      loading = null;
      reject(new Error("turnstile failed to load"));
    };
    document.head.appendChild(s);
  }));
}

export const captchaEnabled = Boolean(SITE_KEY);

/** Resolves with a one-time token, or undefined if CAPTCHA is not configured. Rejects on failure/timeout. */
export async function getCaptchaToken(timeoutMs = 20_000): Promise<string | undefined> {
  if (!SITE_KEY) return undefined;
  const api = await loadScript();
  const host = document.createElement("div");
  // Only visible if Cloudflare needs an interactive challenge.
  host.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:70";
  document.body.appendChild(host);

  return new Promise<string>((resolve, reject) => {
    let widget = "";
    const done = (fn: () => void) => {
      clearTimeout(timer);
      if (widget) api.remove(widget);
      host.remove();
      fn();
    };
    const timer = setTimeout(() => done(() => reject(new Error("captcha timeout"))), timeoutMs);
    widget = api.render(host, {
      sitekey: SITE_KEY,
      appearance: "interaction-only",
      execution: "render",
      callback: (token: string) => done(() => resolve(token)),
      "error-callback": () => done(() => reject(new Error("captcha error"))),
    });
  });
}
