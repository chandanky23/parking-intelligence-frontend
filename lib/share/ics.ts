/** Minimal RFC 5545 calendar file (one event with display alarms). Pure, no dependencies. */

export interface IcsInput {
  uid: string;
  title: string;
  /** Event start. */
  start: Date;
  durationMin?: number;
  description?: string;
  url?: string;
  geo?: { lat: number; lng: number };
  /** Minutes before start to alert; 0 = at start. */
  alarms: number[];
  /** Alarm text (defaults to the title). */
  alarmText?: string;
  now?: Date;
}

const utc = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Fold lines longer than 75 octets (RFC 5545 §3.1); folds on character boundaries. */
function fold(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    const limit = out.length === 0 ? 75 : 74; // continuation lines start with a space
    if (enc.encode(cur + ch).length > limit) {
      out.push(cur);
      cur = "";
    }
    cur += ch;
  }
  out.push(cur);
  return out.join("\r\n ");
}

export function buildIcs(i: IcsInput): string {
  const end = new Date(i.start.getTime() + (i.durationMin ?? 15) * 60_000);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Driver Intelligence//Parken Berlin//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${i.uid}@driver-intelligence`,
    `DTSTAMP:${utc(i.now ?? new Date())}`,
    `DTSTART:${utc(i.start)}`,
    `DTEND:${utc(end)}`,
    `SUMMARY:${esc(i.title)}`,
  ];
  if (i.description) lines.push(`DESCRIPTION:${esc(i.description)}`);
  if (i.url) lines.push(`URL:${i.url}`);
  if (i.geo) lines.push(`GEO:${i.geo.lat.toFixed(6)};${i.geo.lng.toFixed(6)}`);
  lines.push("TRANSP:TRANSPARENT");
  for (const m of [...new Set(i.alarms)].sort((a, b) => b - a)) {
    lines.push(
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${esc(i.alarmText ?? i.title)}`,
      m === 0 ? "TRIGGER:PT0S" : `TRIGGER:-PT${m}M`,
      "END:VALARM",
    );
  }
  lines.push("END:VEVENT", "END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
