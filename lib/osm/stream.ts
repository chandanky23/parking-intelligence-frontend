/**
 * Keeps the map's street layer in step with the loaded cells without ever rebuilding it as a whole:
 * every cell is diffed against what the map already shows, so a new cell only adds its own lines and a time change
 * only updates the colours that really changed. Pure bookkeeping; the component applies the diffs to the map source.
 */
import type { DriverProfile } from "@/lib/rules/types";
import type { WayRec } from "./query";
import { wayLines, type Line } from "./style";

export interface StreetDiff {
  add: Line[];
  /** only the properties that can change with the time */
  update: { id: string; c: string | number; chk: string | number }[];
  remove: string[];
}

const sig = (l: Line) => `${l.properties.c}|${l.properties.chk}`;
export const isEmptyDiff = (d: StreetDiff) => !d.add.length && !d.update.length && !d.remove.length;

export class StreetCells {
  private mine = new Map<string, Map<string, string>>(); // cell -> line key -> signature shown
  private owner = new Map<string, string>(); // line key -> the cell that draws it (ways shared by two cells are drawn once)

  /** What has to change on the map for this cell to show exactly `lines`. Assumes the returned diff is applied. */
  diffCell(hash: string, lines: Line[]): StreetDiff {
    const shown = this.mine.get(hash) ?? new Map<string, string>();
    const next = new Map<string, string>();
    const diff: StreetDiff = { add: [], update: [], remove: [] };
    for (const l of lines) {
      const k = String(l.properties.k);
      const o = this.owner.get(k);
      if (o && o !== hash) continue;
      next.set(k, sig(l));
      const before = shown.get(k);
      if (before === undefined) diff.add.push(l);
      else if (before !== sig(l)) diff.update.push({ id: k, c: l.properties.c, chk: l.properties.chk });
    }
    for (const k of shown.keys()) if (!next.has(k)) { diff.remove.push(k); this.owner.delete(k); }
    for (const k of next.keys()) this.owner.set(k, hash);
    this.mine.set(hash, next);
    return diff;
  }

  /** The line keys to take off the map when a cell is evicted. */
  dropCell(hash: string): string[] {
    const keys = [...(this.mine.get(hash)?.keys() ?? [])];
    for (const k of keys) this.owner.delete(k);
    this.mine.delete(hash);
    return keys;
  }

  has(hash: string) { return this.mine.has(hash); }
}

/** Remembers the lines of every way for one moment in time, so a cell is only evaluated once per time. */
export class WayLineCache {
  private memo = new Map<string, Line[]>();
  private key = 0;
  private profile: DriverProfile | null = null;

  get(w: WayRec, at: Date, profile: DriverProfile): Line[] {
    if (at.getTime() !== this.key || profile !== this.profile) { this.memo.clear(); this.key = at.getTime(); this.profile = profile; }
    let l = this.memo.get(w.id);
    if (!l) { l = wayLines(w, at, profile); this.memo.set(w.id, l); }
    return l;
  }
}
