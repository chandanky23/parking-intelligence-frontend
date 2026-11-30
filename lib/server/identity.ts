import "server-only";
import { createHash } from "node:crypto";
import { localParts } from "@/lib/rules/time";

const SALT = process.env.IP_HASH_SALT || "dev-salt-change-me";

export function clientIp(req: Request): string {
  const h = req.headers;
  return (
    h.get("x-real-ip") ||
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("cf-connecting-ip") ||
    "unknown"
  );
}

/**
 * Daily-rotating, salted hash of IP + user agent. Never stored with the raw IP.
 * Used for rate limiting and cookieless daily visitor counts (can't be linked across days).
 */
export function dailyVisitorHash(req: Request): string {
  const day = localParts(new Date()).date;
  return createHash("sha256")
    .update(`${SALT}|${day}|${clientIp(req)}|${req.headers.get("user-agent") ?? ""}`)
    .digest("hex")
    .slice(0, 32);
}

export function deviceClass(req: Request): "mobile" | "tablet" | "desktop" {
  const ua = req.headers.get("user-agent") ?? "";
  if (/iPad|Tablet/i.test(ua)) return "tablet";
  if (/Mobi|Android|iPhone/i.test(ua)) return "mobile";
  return "desktop";
}
