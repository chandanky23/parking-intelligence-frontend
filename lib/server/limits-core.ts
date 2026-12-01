/**
 * Cost cap for scans (pure logic, unit-tested). Four counters, checked cheapest-first:
 *   1. per network address, per minute   (stops scripts and bursts)
 *   2. per network address, per day      (stops one machine from making many accounts)
 *   3. per user / visitor, per day       (the normal fair-use limit)
 *   4. everyone together, per day        (a hard ceiling on the AI bill)
 * A request blocked early does not use up the later counters.
 */
export interface Limits {
  ipMinute: number;
  ipDay: number;
  user: number;
  global: number;
}
export type Block = "ip_minute" | "ip_day" | "user_day" | "capacity";
/** Increment a counter; returns what is left, or -1 when the limit is exceeded. */
export type Consume = (key: string, limit: number) => Promise<number>;

/** Mobile carriers give every device an IPv6 /64, so identify IPv6 clients by that prefix. */
export function ipBucket(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let ip = raw.trim().replace(/%.*$/, "");
  if (!ip || ip === "unknown") return null;
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(ip);
  if (mapped) return mapped[1];
  if (!ip.includes(":")) return ip; // IPv4
  const [left, right] = ip.split("::");
  const l = left ? left.split(":") : [];
  const r = right === undefined ? [] : right ? right.split(":") : [];
  const groups = right === undefined ? l : [...l, ...Array(Math.max(0, 8 - l.length - r.length)).fill("0"), ...r];
  ip = groups.slice(0, 4).map((g) => g.toLowerCase().replace(/^0+(?=.)/, "")).join(":");
  return ip;
}

export async function guardScan(a: {
  /** hashed network bucket, or null when the address is unknown (then only user + global limits apply) */
  ip: string | null;
  identity: string;
  minute: string;
  limits: Limits;
  consume: Consume;
}): Promise<{ ok: true; remaining: number } | { ok: false; block: Block }> {
  const { ip, identity, minute, limits, consume } = a;
  if (ip) {
    if ((await consume(`ipm:${ip}:${minute}`, limits.ipMinute)) < 0) return { ok: false, block: "ip_minute" };
    if ((await consume(`ipd:${ip}`, limits.ipDay)) < 0) return { ok: false, block: "ip_day" };
  }
  const remaining = await consume(identity, limits.user);
  if (remaining < 0) return { ok: false, block: "user_day" };
  if ((await consume("global", limits.global)) < 0) return { ok: false, block: "capacity" };
  return { ok: true, remaining };
}
