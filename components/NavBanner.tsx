import { ARROW, NAV, turnText } from "@/lib/content/nav";
import type { Turn } from "@/lib/drive/nav";
import { formatKm } from "@/lib/drive/route";

/** The next turn: arrow, distance, street, lanes where mapped, and what follows. */
export function NavBanner({ turn, lang }: { turn: Turn; lang: "de" | "en" }) {
  const now = turnText(turn, lang);
  const then = turn.then ? turnText(turn.then, lang) : null;
  return (
    <div className="nav-top" role="status">
      <div className="nav-main">
        <div className="nav-dist"><span className="nav-arrow" aria-hidden>{now.arrow}</span><b>{formatKm(turn.inM, lang)}</b></div>
        <div className="nav-where">
          <strong>{now.road || now.action}</strong>
          <span>{[now.road ? now.action : "", now.toward].filter(Boolean).join(" · ")}</span>
        </div>
      </div>
      {turn.lanes && turn.inM < 400 && (
        <div className="nav-lanes" aria-hidden>
          {turn.lanes.map((l, i) => <span key={i} data-valid={l.valid}>{ARROW[l.dir] ?? "↑"}</span>)}
        </div>
      )}
      {then && <div className="nav-then">{NAV[lang].then} <span aria-hidden>{then.arrow}</span> {then.road || then.action}</div>}
    </div>
  );
}
