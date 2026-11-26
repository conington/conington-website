import { VIEW_H, VIEW_W } from "@/lib/winter-board/board";

/**
 * The North Pole behind the race: a night sky with a soft aurora, layered snowy hills that the
 * three rows sit on, a gingerbread house and a toy shop in the open corners, a string of lights,
 * and gentle snow (still when the screen asks for reduced motion). No yellow anywhere: lights are
 * red, green, blue, white and pink.
 */

const INK = "#16121c";
const LIGHTS = ["#e1063a", "#1aaa55", "#5bc8f5", "#ffffff", "#ff7eb6"];

/** A fixed, seeded scatter so the server and the browser draw the same flakes. */
function seeded(n: number): number[] {
  const out: number[] = [];
  let s = 20261126;
  for (let i = 0; i < n; i += 1) {
    s = (s * 1103515245 + 12345) % 2147483648;
    out.push(s / 2147483648);
  }
  return out;
}

const RAND = seeded(240);
const FLAKES = Array.from({ length: 56 }, (_, i) => ({
  x: Math.round(RAND[i * 4] * VIEW_W),
  y: Math.round(RAND[i * 4 + 1] * VIEW_H),
  r: 2.5 + RAND[i * 4 + 2] * 4.5,
  dur: 9 + RAND[i * 4 + 3] * 9,
  delay: -RAND[(i * 4 + 5) % 240] * 18,
}));
const STARS = Array.from({ length: 30 }, (_, i) => ({
  x: Math.round(RAND[100 + i * 2] * VIEW_W),
  y: Math.round(RAND[101 + i * 2] * 380),
  r: 1.5 + RAND[(160 + i) % 240] * 2,
}));

/** A wire swag from x0 to x1 with bulbs hanging off it. */
function Lights({ x0, x1, y, sag, count }: { x0: number; x1: number; y: number; sag: number; count: number }) {
  const swags = Math.max(1, Math.round((x1 - x0) / 320));
  const step = (x1 - x0) / swags;
  let d = `M${x0},${y}`;
  for (let i = 0; i < swags; i += 1) d += ` Q${x0 + step * (i + 0.5)},${y + sag * 2} ${x0 + step * (i + 1)},${y}`;
  const bulbs = Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count;
    const x = x0 + (x1 - x0) * t;
    const local = ((x - x0) % step) / step;
    const by = y + sag * 4 * local * (1 - local);
    return { x, y: by, color: LIGHTS[i % LIGHTS.length], i };
  });
  return (
    <g className="wb-lights">
      <path d={d} fill="none" stroke="#0b2a1a" strokeWidth={4} />
      {bulbs.map((b) => (
        <g key={b.i} transform={`translate(${b.x} ${b.y})`}>
          <rect x={-4} y={-2} width={8} height={8} rx={2} fill="#26303a" />
          <ellipse className={`wb-bulb wb-bulb-${b.i % 3}`} cx={0} cy={15} rx={7} ry={11} fill={b.color} stroke={INK} strokeWidth={2} style={{ color: b.color }} />
        </g>
      ))}
    </g>
  );
}

function GingerbreadHouse({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} className="wb-landmark">
      <ellipse cx={0} cy={92} rx={118} ry={20} fill="#9fb6d8" opacity={0.55} />
      {/* walls */}
      <rect x={-78} y={-4} width={156} height={96} rx={6} fill="#a2643a" stroke={INK} strokeWidth={5} />
      {/* roof with icing drips */}
      <path d="M-100 4 L0 -84 L100 4 Z" fill="#7a4526" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      <path d="M-100 4 L0 -84 L100 4 L86 4 Q80 20 72 4 Q62 22 52 4 Q42 18 32 4 Q22 22 12 4 Q2 18 -8 4 Q-18 22 -28 4 Q-38 18 -48 4 Q-58 22 -68 4 Q-78 18 -86 4 Z" fill="none" />
      <path d="M-100 4 L0 -84 L100 4" fill="none" stroke="#ffffff" strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M-92 6 Q-86 22 -80 6 M-60 6 Q-54 24 -48 6 M-28 6 Q-22 20 -16 6 M14 6 Q20 24 26 6 M46 6 Q52 20 58 6 M78 6 Q84 22 90 6" fill="#ffffff" stroke="#ffffff" strokeWidth={6} strokeLinecap="round" />
      {/* gumdrops on the roof */}
      <circle cx={-40} cy={-30} r={9} fill="#e1063a" stroke={INK} strokeWidth={2.5} />
      <circle cx={0} cy={-58} r={9} fill="#1aaa55" stroke={INK} strokeWidth={2.5} />
      <circle cx={40} cy={-30} r={9} fill="#ff7eb6" stroke={INK} strokeWidth={2.5} />
      {/* door and windows with a soft pink glow */}
      <path d="M-18 92 V52 a18 18 0 0 1 36 0 V92 Z" fill="#e1063a" stroke={INK} strokeWidth={4} />
      <circle cx={10} cy={74} r={3} fill="#ffffff" />
      <rect x={-64} y={22} width={34} height={30} rx={4} fill="#ffc2d9" stroke={INK} strokeWidth={4} />
      <rect x={30} y={22} width={34} height={30} rx={4} fill="#ffc2d9" stroke={INK} strokeWidth={4} />
      <path d="M-47 22 V52 M-64 37 H-30 M47 22 V52 M30 37 H64" stroke={INK} strokeWidth={3} />
      {/* candy cane posts */}
      <path d="M-96 92 V46 a10 10 0 0 1 20 0" fill="none" stroke="#ffffff" strokeWidth={9} strokeLinecap="round" />
      <path d="M-96 92 V46 a10 10 0 0 1 20 0" fill="none" stroke="#e1063a" strokeWidth={9} strokeDasharray="7 7" />
      {/* snow on the roof peak */}
      <path d="M-30 -58 Q0 -96 30 -58 Q14 -66 0 -60 Q-14 -66 -30 -58 Z" fill="#ffffff" />
    </g>
  );
}

function ToyShop({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} className="wb-landmark">
      <ellipse cx={0} cy={96} rx={112} ry={20} fill="#9fb6d8" opacity={0.55} />
      <rect x={-80} y={-36} width={160} height={132} rx={6} fill="#0e6e37" stroke={INK} strokeWidth={5} />
      {/* snowy roof */}
      <path d="M-96 -30 L0 -98 L96 -30 Z" fill="#e1063a" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      <path d="M-96 -30 Q-70 -20 -48 -32 Q-24 -18 0 -32 Q24 -18 48 -32 Q70 -20 96 -30 L60 -56 Q0 -40 -60 -56 Z" fill="#ffffff" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
      {/* striped awning */}
      <g stroke={INK} strokeWidth={3}>
        {[-80, -48, -16, 16, 48].map((ax, i) => (
          <path key={ax} d={`M${ax} 10 h32 v16 a16 10 0 0 1 -32 0 z`} fill={i % 2 ? "#ffffff" : "#e1063a"} />
        ))}
      </g>
      {/* sign */}
      <rect x={-56} y={-22} width={112} height={28} rx={6} fill="#fbf7f0" stroke={INK} strokeWidth={3.5} />
      <text className="wb-land-sign" x={0} y={1}>
        TOY SHOP
      </text>
      {/* window full of toys, door */}
      <rect x={-66} y={42} width={70} height={42} rx={4} fill="#bfe9ff" stroke={INK} strokeWidth={4} />
      <rect x={-58} y={62} width={16} height={16} fill="#e1063a" stroke={INK} strokeWidth={2} />
      <circle cx={-26} cy={68} r={10} fill="#ff7eb6" stroke={INK} strokeWidth={2} />
      <path d="M-14 82 l8 -22 l8 22 z" fill="#1aaa55" stroke={INK} strokeWidth={2} />
      <path d="M22 96 V50 h40 V96 Z" fill="#7a4526" stroke={INK} strokeWidth={4} />
      <circle cx={30} cy={76} r={3.5} fill="#ffffff" />
      {/* wreath */}
      <circle cx={42} cy={64} r={10} fill="none" stroke="#1aaa55" strokeWidth={6} />
      <circle cx={42} cy={72} r={3} fill="#e1063a" />
    </g>
  );
}

function PineTree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-6} y={40} width={12} height={18} fill="#5a3a26" />
      <path d="M0 -60 L34 -6 H18 L44 42 H-44 L-18 -6 H-34 Z" fill="#0f5a34" stroke={INK} strokeWidth={4} strokeLinejoin="round" />
      <path d="M0 -60 L16 -36 Q0 -30 -16 -36 Z M-24 -6 Q0 2 24 -6 L30 4 Q0 14 -30 4 Z" fill="#ffffff" opacity={0.9} />
    </g>
  );
}

export function Scenery() {
  return (
    <g className="wb-scenery" aria-hidden="true">
      <defs>
        <linearGradient id="wb-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b1430" />
          <stop offset="0.55" stopColor="#1b2f63" />
          <stop offset="1" stopColor="#2c4a86" />
        </linearGradient>
        <linearGradient id="wb-aurora" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#1aaa55" stopOpacity="0" />
          <stop offset="0.35" stopColor="#1aaa55" stopOpacity="0.45" />
          <stop offset="0.65" stopColor="#ff7eb6" stopOpacity="0.35" />
          <stop offset="1" stopColor="#5bc8f5" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="wb-hill-far" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c9dcf2" />
          <stop offset="1" stopColor="#7d9cc8" />
        </linearGradient>
        <linearGradient id="wb-hill-mid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e6f1fc" />
          <stop offset="1" stopColor="#a6c1e2" />
        </linearGradient>
        <linearGradient id="wb-hill-near" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#c6d9ef" />
        </linearGradient>
        <filter id="wb-soft" x="-10%" y="-10%" width="120%" height="140%">
          <feDropShadow dx="0" dy="10" stdDeviation="9" floodColor="#0b1430" floodOpacity="0.45" />
        </filter>
      </defs>
      <rect x={0} y={0} width={VIEW_W} height={VIEW_H} rx={28} fill="url(#wb-sky)" />
      <path d="M-20 170 C300 60 640 210 1000 120 S1640 40 2020 150 L2020 230 C1640 120 1300 260 1000 200 S300 150 -20 250 Z" fill="url(#wb-aurora)" className="wb-aurora" />
      {STARS.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#ffffff" opacity={0.75} />
      ))}
      {/* far peaks */}
      <path d="M-10 330 L180 210 L330 300 L520 170 L720 290 L900 200 L1100 300 L1300 180 L1500 290 L1700 200 L2010 320 L2010 420 L-10 420 Z" fill="#6f8fbf" opacity={0.6} />
      <path d="M180 210 L215 232 L180 226 L150 230 Z M520 170 L560 196 L520 190 L486 198 Z M1300 180 L1340 206 L1300 198 L1264 206 Z M1700 200 L1740 224 L1700 220 L1664 226 Z" fill="#ffffff" opacity={0.8} />
      {/* three layers of snowy hills; each row of the race runs along one */}
      <path d="M-10 190 C200 140 420 160 700 150 S1300 130 1600 150 S1900 160 2010 140 L2010 600 L-10 600 Z" fill="url(#wb-hill-far)" filter="url(#wb-soft)" />
      <path d="M-10 560 C260 520 520 540 820 535 S1420 515 1700 540 S1940 530 2010 520 L2010 980 L-10 980 Z" fill="url(#wb-hill-mid)" filter="url(#wb-soft)" />
      <path d="M-10 940 C280 905 560 925 900 920 S1500 900 1800 925 S1960 915 2010 905 L2010 1000 L-10 1000 Z" fill="url(#wb-hill-near)" filter="url(#wb-soft)" />
      {/* soft blue shading in the dips */}
      <path d="M-10 420 C300 380 700 440 1000 410 S1600 380 2010 430 L2010 470 L-10 470 Z" fill="#7d9cc8" opacity={0.5} />
      <path d="M-10 810 C300 780 700 840 1000 810 S1600 780 2010 830 L2010 860 L-10 860 Z" fill="#8ba8d0" opacity={0.5} />
      {/* pines and landmarks in the open corners */}
      <PineTree x={60} y={400} s={0.8} />
      <PineTree x={1930} y={600} s={0.9} />
      <PineTree x={1962} y={952} s={0.62} />
      <GingerbreadHouse x={118} y={200} />
      <ToyShop x={1895} y={780} />
      <Lights x0={0} x1={1560} y={14} sag={18} count={30} />
      <g className="wb-snow">
        {FLAKES.map((f, i) => (
          <circle
            key={i}
            className="wb-flake"
            cx={f.x}
            cy={f.y}
            r={f.r}
            style={{ animationDuration: `${f.dur.toFixed(1)}s`, animationDelay: `${f.delay.toFixed(1)}s`, ["--fy" as string]: f.y }}
          />
        ))}
      </g>
    </g>
  );
}

/** Soft shadow under the path and squares so they sit on the snow instead of floating. */
export const SOFT_SHADOW = "url(#wb-soft)";
