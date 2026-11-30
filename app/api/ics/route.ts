import { z } from "zod";
import { buildIcs } from "@/lib/share/ics";

const q = z.object({
  title: z.string().min(1).max(120),
  start: z.iso.datetime(),
  alarms: z.string().regex(/^\d{1,3}(,\d{1,3}){0,3}$/).default("15"),
  desc: z.string().max(300).optional(),
  url: z.url().startsWith("https://").max(500).or(z.url().startsWith("http://localhost")).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
});

/**
 * Calendar file for "remind me". Served as text/calendar so iOS Safari shows its "Add to Calendar" sheet and
 * Android Chrome hands it to the Calendar app. Stateless: nothing is stored.
 */
export async function GET(req: Request) {
  const parsed = q.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) return new Response("Bad request", { status: 400 });
  const p = parsed.data;
  const ics = buildIcs({
    uid: crypto.randomUUID(),
    title: p.title,
    start: new Date(p.start),
    description: p.desc,
    url: p.url,
    geo: p.lat !== undefined && p.lng !== undefined ? { lat: p.lat, lng: p.lng } : undefined,
    alarms: p.alarms.split(",").map(Number),
  });
  return new Response(ics, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": 'inline; filename="parken.ics"',
      "cache-control": "no-store",
    },
  });
}
