import type { Visual } from "@/lib/signs/catalog";

/**
 * Schematic vector drawings of German parking signs, markings and supplementary panels.
 * Intentionally simplified (not the official artwork): lightweight, crisp at any size, no image files.
 */
const BLUE = "#1d5fa7";
const RED = "#c8281c";
const ROAD = "#8a8a86";

function Disc({ children }: { children?: React.ReactNode }) {
  return (
    <>
      <circle cx="50" cy="50" r="48" fill="#fff" />
      <circle cx="50" cy="50" r="45" fill={RED} />
      <circle cx="50" cy="50" r="34" fill={BLUE} />
      {children}
    </>
  );
}

function Square({ children }: { children?: React.ReactNode }) {
  return (
    <>
      <rect x="4" y="4" width="92" height="92" rx="10" fill="#fff" />
      <rect x="8" y="8" width="84" height="84" rx="7" fill={BLUE} />
      {children}
    </>
  );
}

const P = ({ y = 70, size = 66 }: { y?: number; size?: number }) => (
  <text x="50" y={y} textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontWeight="700" fontSize={size} fill="#fff">
    P
  </text>
);

function Panel({ lines, icon }: { lines: string[]; icon?: "disc" | "wheelchair" | "plug" | "arrows" }) {
  const hasIcon = !!icon;
  // one font size for all lines, shrunk so the longest line fits inside the border (Arial bold ≈ 0.6 em per char)
  const maxLen = Math.max(1, ...lines.map((l) => l.length));
  const size = Math.min(lines.length >= 3 ? 13 : 17, Math.floor((hasIcon ? 58 : 100) / (maxLen * 0.6)));
  return (
    <>
      <rect x="3" y="3" width="114" height="58" rx="5" fill="#fff" stroke="#111" strokeWidth="3" />
      {icon === "disc" && (
        <g transform="translate(14 14)">
          <rect width="34" height="34" rx="4" fill={BLUE} />
          <circle cx="17" cy="17" r="11" fill="#fff" />
          <path d="M17 17V8" stroke={BLUE} strokeWidth="3" strokeLinecap="round" />
          <path d="M17 17l6 4" stroke={BLUE} strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
      {icon === "wheelchair" && (
        <g transform="translate(40 8) scale(1.7)" stroke="#111" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="10" cy="4" r="2.2" fill="#111" stroke="none" />
          <path d="M10 8v7h6l2.5 5M10 11h5" />
          <path d="M7.5 13.5a5.5 5.5 0 1 0 6.5 7.5" />
        </g>
      )}
      {icon === "plug" && (
        <g transform="translate(14 14)">
          <path d="M20 2 6 22h10l-3 14 15-22H18l2-12Z" fill="#111" />
        </g>
      )}
      {icon === "arrows" && (
        <g stroke="#111" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M18 32h84M30 20 16 32l14 12M90 20l14 12-14 12" />
        </g>
      )}
      {lines.map((l, i) => {
        const total = lines.length;
        const x = hasIcon ? 85 : 60;
        const y = 32 + (i - (total - 1) / 2) * (size + 3) + size * 0.35;
        return (
          <text key={i} x={x} y={y} textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontWeight="700" fontSize={size} fill="#111">
            {l}
          </text>
        );
      })}
    </>
  );
}

export function SignGraphic({ visual, size = 72, title }: { visual: Visual; size?: number; title?: string }) {
  const wide = visual.t === "panel";
  const w = wide ? size * 1.5 : size;
  const h = wide ? size * 0.8 : size;
  const box = wide ? "0 0 120 64" : "0 0 100 100";

  return (
    <svg viewBox={box} width={w} height={h} role="img" aria-label={title ?? visual.t} style={{ flex: "none" }}>
      {visual.t === "no-stopping" && (
        <Disc>
          <path d="M26 26 74 74M74 26 26 74" stroke={RED} strokeWidth="11" strokeLinecap="butt" />
        </Disc>
      )}
      {visual.t === "no-parking" && (
        <Disc>
          <path d="M24 76 76 24" stroke={RED} strokeWidth="12" />
        </Disc>
      )}
      {visual.t === "zone-no-parking" && (
        <Disc>
          <path d="M24 76 76 24" stroke={RED} strokeWidth="12" />
          <text x="50" y="86" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontWeight="700" fontSize="13" fill="#fff" stroke={BLUE} strokeWidth="0.5">
            ZONE
          </text>
        </Disc>
      )}
      {visual.t === "parking" && (
        <Square>
          <P />
        </Square>
      )}
      {visual.t === "parking-zone" && (
        <Square>
          <P y={60} size={52} />
          <text x="50" y="84" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontWeight="700" fontSize="14" fill="#fff">
            ZONE
          </text>
        </Square>
      )}
      {visual.t === "parking-pavement" && (
        <Square>
          <text x="32" y="46" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontWeight="700" fontSize="40" fill="#fff">
            P
          </text>
          <path d="M52 30h22M52 30l7-6M52 30l7 6" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" />
          <path d="M22 80h56" stroke="#fff" strokeWidth="4" />
          <path d="M18 80V72h18v8" stroke="#fff" strokeWidth="3" fill="none" />
          <rect x="26" y="56" width="44" height="14" rx="5" fill="#fff" />
          <rect x="34" y="50" width="26" height="9" rx="3" fill="#fff" />
          <circle cx="38" cy="73" r="5" fill={BLUE} stroke="#fff" strokeWidth="2" />
          <circle cx="60" cy="73" r="5" fill={BLUE} stroke="#fff" strokeWidth="2" />
        </Square>
      )}
      {visual.t === "bus-stop" && (
        <>
          <circle cx="50" cy="50" r="48" fill="#fff" />
          <circle cx="50" cy="50" r="45" fill="#f4c20d" />
          <text x="50" y="68" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontWeight="700" fontSize="58" fill="#1a7f37">
            H
          </text>
        </>
      )}
      {visual.t === "badge" && (
        <Square>
          <text x="50" y="58" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontWeight="700" fontSize={visual.text.length > 4 ? 19 : 24} fill="#fff">
            {visual.text}
          </text>
        </Square>
      )}
      {visual.t === "zigzag" && (
        <>
          <rect x="4" y="4" width="92" height="92" rx="10" fill={ROAD} />
          <path d="M10 82 30 30 46 82 62 30 78 82 92 38" stroke="#f4c20d" strokeWidth="7" strokeLinejoin="miter" fill="none" />
        </>
      )}
      {visual.t === "bays" && (
        <>
          <rect x="4" y="4" width="92" height="92" rx="10" fill={ROAD} />
          <path d="M14 20h72M14 50h72M14 80h72M14 20v60M50 20v60M86 20v60" stroke="#fff" strokeWidth="4" fill="none" />
        </>
      )}
      {visual.t === "zebra" && (
        <>
          <rect x="4" y="4" width="92" height="92" rx="10" fill={ROAD} />
          {[14, 30, 46, 62, 78].map((x) => (
            <rect key={x} x={x} y="14" width="10" height="72" fill="#fff" />
          ))}
        </>
      )}
      {visual.t === "panel" && <Panel lines={visual.lines} icon={visual.icon} />}
      {visual.t === "rule" && (
        <>
          <circle cx="50" cy="50" r="46" fill="#15120e" />
          <text
            x="50" y="50" dy="0.35em" textAnchor="middle"
            fontFamily="Arial, Helvetica, sans-serif" fontWeight="700"
            fontSize={visual.glyph.length > 4 ? 20 : visual.glyph.length > 2 ? 26 : 38} fill="#fff"
          >
            {visual.glyph}
          </text>
        </>
      )}
    </svg>
  );
}
