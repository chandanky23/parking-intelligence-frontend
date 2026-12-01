import { describe, expect, it } from "vitest";
import { guardScan, ipBucket, type Consume } from "./limits-core";

const memory = () => {
  const m = new Map<string, number>();
  const consume: Consume = async (key, limit) => {
    const n = (m.get(key) ?? 0) + 1;
    m.set(key, n);
    return n > limit ? -1 : limit - n;
  };
  return { m, consume };
};
const limits = { ipMinute: 3, ipDay: 5, user: 4, global: 8 };
const run = (c: Consume, o: Partial<{ ip: string | null; identity: string; minute: string }> = {}) =>
  guardScan({ ip: "ipA", identity: "u1", minute: "10:00", limits, consume: c, ...o });

describe("ipBucket", () => {
  it("keeps IPv4, drops unknowns, maps v4-in-v6", () => {
    expect(ipBucket("203.0.113.7")).toBe("203.0.113.7");
    expect(ipBucket("unknown")).toBeNull();
    expect(ipBucket(null)).toBeNull();
    expect(ipBucket("::ffff:198.51.100.2")).toBe("198.51.100.2");
  });
  it("identifies IPv6 clients by their /64", () => {
    expect(ipBucket("2001:db8:1234:5678:aaaa:bbbb:cccc:dddd")).toBe("2001:db8:1234:5678");
    expect(ipBucket("2001:0db8:1234:5678::1")).toBe("2001:db8:1234:5678");
    expect(ipBucket("2001:db8::1")).toBe("2001:db8:0:0");
    expect(ipBucket("fe80::1%en0")).toBe("fe80:0:0:0");
  });
});

describe("guardScan", () => {
  it("allows normal use and reports what is left for the user", async () => {
    const { consume } = memory();
    const r = await run(consume);
    expect(r).toEqual({ ok: true, remaining: 3 });
  });

  it("blocks bursts from one address per minute, not the next minute", async () => {
    const { consume } = memory();
    for (let i = 0; i < 3; i++) expect((await run(consume)).ok).toBe(true);
    expect(await run(consume)).toEqual({ ok: false, block: "ip_minute" });
    expect((await run(consume, { minute: "10:01" })).ok).toBe(true);
  });

  it("caps one address per day even across many accounts", async () => {
    const { consume } = memory();
    for (let i = 0; i < 5; i++) expect((await run(consume, { identity: `u${i}`, minute: `10:0${i}` })).ok).toBe(true);
    expect(await run(consume, { identity: "u9", minute: "11:00" })).toEqual({ ok: false, block: "ip_day" });
  });

  it("applies the per-user daily limit", async () => {
    const { consume } = memory();
    for (let i = 0; i < 4; i++) expect((await run(consume, { ip: null, minute: "10:00" })).ok).toBe(true);
    expect(await run(consume, { ip: null })).toEqual({ ok: false, block: "user_day" });
  });

  it("applies the global ceiling for everyone", async () => {
    const { consume } = memory();
    for (let i = 0; i < 8; i++) expect((await run(consume, { ip: `ip${i}`, identity: `u${i}` })).ok).toBe(true);
    expect(await run(consume, { ip: "ip99", identity: "u99" })).toEqual({ ok: false, block: "capacity" });
  });

  it("a request blocked early does not use up the later counters", async () => {
    const { consume, m } = memory();
    for (let i = 0; i < 3; i++) await run(consume);
    await run(consume); // blocked by ip_minute
    expect(m.get("global")).toBe(3);
    expect(m.get("u1")).toBe(3);
  });

  it("without a known address only user and global limits apply", async () => {
    const { consume, m } = memory();
    await run(consume, { ip: null });
    expect([...m.keys()].some((k) => k.startsWith("ip"))).toBe(false);
  });
});
