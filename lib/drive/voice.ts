/** What to say out loud for the next turn: once when it is some way off, once just before it. Pure; the component speaks it. */
import type { Locale } from "@/lib/i18n/config";
import { turnText } from "@/lib/content/nav";
import type { Turn } from "./nav";

export const FAR_M = 350, NEAR_M = 100;
const round = (m: number) => Math.max(50, Math.round(m / 50) * 50);

export function voiceCue(turn: Turn | null, said: Set<string>, lang: Locale): string | null {
  if (!turn || turn.inM > FAR_M) return null;
  const id = `${turn.at[0].toFixed(5)},${turn.at[1].toFixed(5)}`;
  const near = turn.inM <= NEAR_M;
  const key = `${id}|${near ? "near" : "far"}`;
  if (said.has(key)) return null;
  said.add(key);
  if (near) said.add(`${id}|far`); // never the far call after the near one
  else if (said.has(`${id}|near`)) return null;
  const t = turnText(turn, lang);
  const where = t.road ? (lang === "de" ? ` in die ${t.road}` : ` onto ${t.road}`) : "";
  if (turn.type === "arrive") return near ? (lang === "de" ? "Sie haben Ihr Ziel erreicht" : "You have arrived") : (lang === "de" ? `In ${round(turn.inM)} Metern erreichen Sie Ihr Ziel` : `In ${round(turn.inM)} metres you arrive`);
  return near ? `${t.action}${where}` : lang === "de" ? `In ${round(turn.inM)} Metern ${t.action}${where}` : `In ${round(turn.inM)} metres, ${t.action.toLowerCase()}${where}`;
}
