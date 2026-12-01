import "server-only";
import { createHash } from "node:crypto";
import { localParts } from "@/lib/rules/time";
import { clientIp, dailyVisitorHash } from "./identity";
import { consumeScan } from "./ratelimit";
import { guardScan, ipBucket, type Limits } from "./limits-core";

const SALT = process.env.IP_HASH_SALT || "dev-salt-change-me";
const num = (v: string | undefined, d: number) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d);

/** Limits (override with env vars; defaults are sized for a free hobby app, see README). */
export function currentLimits(): Limits {
  return {
    ipMinute: num(process.env.IP_PER_MINUTE_LIMIT, 6),
    ipDay: num(process.env.IP_DAILY_LIMIT, 60),
    user: num(process.env.DAILY_SCAN_LIMIT, 20),
    global: num(process.env.GLOBAL_DAILY_LIMIT, 500),
  };
}

const two = (n: number) => String(n).padStart(2, "0");

/** Apply all four scan limits for this request. */
export async function guard(req: Request, userId: string | null) {
  const p = localParts(new Date());
  const bucket = ipBucket(clientIp(req));
  const ip = bucket ? createHash("sha256").update(`${SALT}|${p.date}|ip|${bucket}`).digest("hex").slice(0, 24) : null;
  const result = await guardScan({
    ip,
    identity: userId ?? `v:${dailyVisitorHash(req)}`,
    minute: `${two(Math.floor(p.minutes / 60))}:${two(p.minutes % 60)}`,
    limits: currentLimits(),
    consume: (key, limit) => consumeScan(key, limit),
  });
  if (!result.ok) console.warn(`[limits] blocked a scan: ${result.block}`);
  return result;
}
