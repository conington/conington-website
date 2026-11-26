import { VIEW_H, VIEW_W } from "@/lib/winter-board/board";

/**
 * The North Pole behind the race: a deep blue night with stars and a teal, pink and green aurora,
 * three snowy terraces that the three rows sit on, and blue valleys between them. Chunky outlined
 * scenery sits at the path edges only: Santa's workshop by the Pole, a gingerbread cottage,
 * snow-capped pines, a candy-cane forest, frozen ponds under the icy shortcuts and a reindeer
 * stable. Gentle snow is still when the screen asks for reduced motion. No yellow or gold:
 * lights are red, green, blue, white and pink.
 */

const INK = "#0a1f4a";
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
      <ellipse cx={0} cy={92} rx={118} ry={20} fill="#a9c8ee" />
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


const SNOW = "#dceeff";
const SNOW_SHADE = "#a9c8ee";

function PineTree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={58} rx={40} ry={9} fill={SNOW_SHADE} />
      <rect x={-7} y={38} width={14} height={20} fill="#6b3f26" stroke={INK} strokeWidth={3} />
      <path d="M0 -64 L34 -8 H18 L46 40 H-46 L-18 -8 H-34 Z" fill="#14744a" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      <path d="M0 -64 L17 -36 Q8 -30 0 -34 Q-8 -30 -17 -36 Z" fill="#ffffff" stroke={INK} strokeWidth={2.5} strokeLinejoin="round" />
      <path d="M-26 -8 Q-10 0 0 -6 Q10 0 26 -8 L32 2 Q12 12 0 6 Q-12 12 -32 2 Z" fill="#ffffff" stroke={INK} strokeWidth={2.5} strokeLinejoin="round" />
      <path d="M-40 30 Q-20 40 0 32 Q20 40 40 30 L46 40 H-46 Z" fill="#ffffff" stroke={INK} strokeWidth={2.5} strokeLinejoin="round" />
    </g>
  );
}

/** Santa's workshop beside the North Pole: a red barn-roofed workshop with glowing windows. */
function Workshop({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} className="wb-landmark">
      <ellipse cx={0} cy={100} rx={124} ry={18} fill={SNOW_SHADE} />
      <rect x={-92} y={-20} width={184} height={120} rx={6} fill="#c0163f" stroke={INK} strokeWidth={5} />
      <path d="M-112 -14 L-70 -84 H70 L112 -14 Z" fill="#1f8a4c" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      <path d="M-112 -14 Q-90 4 -70 -12 Q-46 6 -22 -12 Q0 6 22 -12 Q46 6 70 -12 Q90 4 112 -14 L96 -40 Q0 -24 -96 -40 Z" fill="#ffffff" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
      <rect x={34} y={-122} width={26} height={46} fill="#7a4a3a" stroke={INK} strokeWidth={4} />
      <path d="M28 -124 Q47 -142 66 -124 Z" fill="#ffffff" stroke={INK} strokeWidth={3} />
      <rect x={-70} y={-2} width={140} height={28} rx={6} fill="#f2ede2" stroke={INK} strokeWidth={3.5} />
      <text className="wb-land-sign" x={0} y={21}>
        WORKSHOP
      </text>
      {/* lit windows: a soft pink-white glow, no gold */}
      <g className="wb-glow-win">
        <rect x={-76} y={38} width={44} height={36} rx={4} fill="#ffe6f2" stroke={INK} strokeWidth={4} />
        <rect x={32} y={38} width={44} height={36} rx={4} fill="#ffe6f2" stroke={INK} strokeWidth={4} />
      </g>
      <path d="M-54 38 V74 M-76 56 H-32 M54 38 V74 M32 56 H76" stroke={INK} strokeWidth={3} />
      <path d="M-20 100 V54 a20 20 0 0 1 40 0 V100 Z" fill="#1f8a4c" stroke={INK} strokeWidth={4} />
      <circle cx={0} cy={66} r={10} fill="none" stroke="#e0103a" strokeWidth={5} />
    </g>
  );
}

function CandyCane({ x, y, h, flip = false }: { x: number; y: number; h: number; flip?: boolean }) {
  const d = flip ? `M${x} ${y} V${y - h} a18 18 0 0 0 -36 0` : `M${x} ${y} V${y - h} a18 18 0 0 1 36 0`;
  return (
    <g fill="none" strokeLinecap="round">
      <path d={d} stroke={INK} strokeWidth={20} />
      <path d={d} stroke="#ffffff" strokeWidth={13} />
      <path d={d} stroke="#e0103a" strokeWidth={13} strokeDasharray="10 10" strokeLinecap="butt" />
    </g>
  );
}

function CandyCaneForest({ x, y }: { x: number; y: number }) {
  const canes = [
    [0, 92, false],
    [52, 128, true],
    [104, 76, false],
    [150, 112, true],
    [204, 88, false],
  ] as const;
  return (
    <g className="wb-landmark">
      <ellipse cx={x + 100} cy={y + 4} rx={150} ry={16} fill={SNOW_SHADE} />
      {canes.map(([dx, h, flip]) => (
        <CandyCane key={dx} x={x + dx} y={y} h={h} flip={flip} />
      ))}
      <path d={`M${x - 46} ${y + 6} Q${x + 100} ${y - 22} ${x + 250} ${y + 6} Z`} fill="#ffffff" stroke={INK} strokeWidth={3} />
    </g>
  );
}

/** A frozen pond under an icy shortcut, so the icy road reads as skating across ice. */
function FrozenPond({ cx, cy, rx, ry }: { cx: number; cy: number; rx: number; ry: number }) {
  return (
    <g className="wb-landmark">
      <ellipse cx={cx} cy={cy + 8} rx={rx + 10} ry={ry + 8} fill="#ffffff" stroke={INK} strokeWidth={4} />
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#9fd4f7" stroke="#2f6fc0" strokeWidth={5} />
      <path
        d={`M${cx - rx * 0.55} ${cy - ry * 0.5} l${rx * 0.35} ${-ry * 0.18} M${cx + rx * 0.1} ${cy + ry * 0.35} l${rx * 0.4} ${-ry * 0.2} M${cx - rx * 0.4} ${cy + ry * 0.1} l${rx * 0.25} ${-ry * 0.12}`}
        stroke="#ffffff"
        strokeWidth={7}
        strokeLinecap="round"
        opacity={0.85}
      />
    </g>
  );
}

function Reindeer({ x, y, s = 1, face = 1 }: { x: number; y: number; s?: number; face?: 1 | -1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s * face} ${s})`}>
      <path d="M-26 0 V26 M-12 4 V28 M14 4 V28 M26 0 V26" stroke={INK} strokeWidth={6} strokeLinecap="round" />
      <ellipse cx={0} cy={-2} rx={34} ry={18} fill="#9a5b38" stroke={INK} strokeWidth={4} />
      <path d="M24 -10 L34 -36" stroke={INK} strokeWidth={12} strokeLinecap="round" />
      <path d="M24 -10 L34 -36" stroke="#9a5b38" strokeWidth={6} strokeLinecap="round" />
      <ellipse cx={42} cy={-40} rx={15} ry={11} fill="#9a5b38" stroke={INK} strokeWidth={4} />
      <circle cx={56} cy={-38} r={6} fill="#e0103a" stroke={INK} strokeWidth={2.5} />
      <path d="M36 -50 l-6 -18 m3 9 l-10 -4 M46 -50 l4 -18 m-2 9 l9 -5" stroke="#6b3f26" strokeWidth={4.5} strokeLinecap="round" fill="none" />
      <circle cx={45} cy={-43} r={2.5} fill={INK} />
    </g>
  );
}

function ReindeerStable({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} className="wb-landmark">
      <ellipse cx={20} cy={78} rx={170} ry={16} fill={SNOW_SHADE} />
      <rect x={-80} y={-10} width={160} height={88} rx={4} fill="#8a4a2e" stroke={INK} strokeWidth={5} />
      <path d="M-80 10 H80 M-80 34 H80 M-80 58 H80" stroke="#6b3a24" strokeWidth={3} />
      <path d="M-98 -6 L0 -70 L98 -6 Z" fill="#e0103a" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      <path d="M-98 -6 Q-70 8 -48 -8 Q-24 6 0 -8 Q24 6 48 -8 Q70 8 98 -6 L60 -32 Q0 -18 -60 -32 Z" fill="#ffffff" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
      <path d="M-34 78 V30 h68 V78 Z" fill="#5a2e1c" stroke={INK} strokeWidth={4} />
      <path d="M-34 30 L34 78 M34 30 L-34 78" stroke="#f2ede2" strokeWidth={4} />
      <rect x={-50} y={-50} width={100} height={24} rx={5} fill="#f2ede2" stroke={INK} strokeWidth={3} />
      <text className="wb-land-sign wb-land-sign-sm" x={0} y={-32}>
        REINDEER
      </text>
      <Reindeer x={150} y={46} s={0.9} face={-1} />
    </g>
  );
}

/** A snowy terrace a row of the race sits on, with a soft blue shadow along its lower edge. */
function Terrace({ top, bottom, wave, phase }: { top: number; bottom: number; wave: number; phase: number }) {
  const crest = `M-10 ${top + wave} C${300 + phase} ${top - wave} ${700 + phase} ${top + wave} ${1000 + phase} ${top} S${1700 - phase} ${top - wave} 2010 ${top + wave * 0.5}`;
  const base = `L2010 ${bottom} C${1600 - phase} ${bottom + wave} ${1200 + phase} ${bottom - wave} 1000 ${bottom} S${300 - phase} ${bottom + wave} -10 ${bottom - wave * 0.4} Z`;
  return (
    <g>
      <path d={`${crest} ${base}`} fill={SNOW_SHADE} transform="translate(0 14)" />
      <path d={`${crest} ${base}`} fill={SNOW} stroke={INK} strokeWidth={4} />
      <path d={crest} fill="none" stroke="#ffffff" strokeWidth={10} strokeLinecap="round" opacity={0.9} transform="translate(0 7)" />
    </g>
  );
}

function Mountains({ base, peaks }: { base: number; peaks: { x: number; h: number; w: number }[] }) {
  return (
    <g>
      {peaks.map((p) => (
        <g key={p.x}>
          <path d={`M${p.x - p.w} ${base} L${p.x} ${base - p.h} L${p.x + p.w} ${base} Z`} fill="#2b5a9a" stroke="#1a3f78" strokeWidth={3} strokeLinejoin="round" />
          <path
            d={`M${p.x - p.w * 0.3} ${base - p.h * 0.7} L${p.x} ${base - p.h} L${p.x + p.w * 0.3} ${base - p.h * 0.7} L${p.x + p.w * 0.12} ${base - p.h * 0.62} L${p.x} ${base - p.h * 0.72} L${p.x - p.w * 0.14} ${base - p.h * 0.62} Z`}
            fill={SNOW}
          />
        </g>
      ))}
    </g>
  );
}

export function Scenery() {
  return (
    <g className="wb-scenery" aria-hidden="true">
      <defs>
        <linearGradient id="wb-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1e4fa0" />
          <stop offset="0.5" stopColor="#0f2c66" />
          <stop offset="0.85" stopColor="#0a1f4a" />
          <stop offset="1" stopColor="#dceeff" />
        </linearGradient>
        <linearGradient id="wb-aurora" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3fd6c6" stopOpacity="0" />
          <stop offset="0.3" stopColor="#3fd6c6" stopOpacity="0.5" />
          <stop offset="0.6" stopColor="#ff6fb5" stopOpacity="0.4" />
          <stop offset="0.85" stopColor="#4cd07d" stopOpacity="0.45" />
          <stop offset="1" stopColor="#4cd07d" stopOpacity="0" />
        </linearGradient>
        <filter id="wb-soft" x="-10%" y="-10%" width="120%" height="140%">
          <feDropShadow dx="0" dy="9" stdDeviation="6" floodColor="#0a1f4a" floodOpacity="0.45" />
        </filter>
        <filter id="wb-blur" x="-10%" y="-50%" width="120%" height="200%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
      </defs>
      <rect x={0} y={0} width={VIEW_W} height={VIEW_H} rx={28} fill="url(#wb-sky)" />
      <g filter="url(#wb-blur)" className="wb-aurora">
        <path d="M-20 300 C300 220 640 330 1000 250 S1640 190 2020 280 L2020 330 C1640 250 1300 380 1000 320 S300 290 -20 360 Z" fill="url(#wb-aurora)" />
        <path d="M-20 690 C400 620 800 720 1200 650 S1800 610 2020 680 L2020 715 C1700 650 1300 760 1000 705 S300 690 -20 740 Z" fill="url(#wb-aurora)" opacity={0.7} />
      </g>
      {STARS.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#ffffff" opacity={0.8} />
      ))}
      {STARS.map((s, i) => (
        <circle key={`b${i}`} cx={(s.x + 997) % VIEW_W} cy={s.y + 440} r={s.r * 0.9} fill="#ffffff" opacity={0.7} />
      ))}
      {/* distant blue peaks rise out of each valley */}
      <Mountains base={440} peaks={[{ x: 470, h: 150, w: 150 }, { x: 760, h: 110, w: 120 }, { x: 1080, h: 170, w: 160 }, { x: 1560, h: 120, w: 130 }]} />
      <Mountains base={830} peaks={[{ x: 880, h: 130, w: 140 }, { x: 1180, h: 170, w: 160 }, { x: 1500, h: 120, w: 130 }]} />
      {/* frozen ponds under both icy shortcuts */}
      <FrozenPond cx={1732} cy={305} rx={74} ry={168} />
      <FrozenPond cx={272} cy={695} rx={74} ry={168} />
      {/* the three snowy terraces, one per row */}
      <Terrace top={42} bottom={196} wave={16} phase={40} />
      <Terrace top={428} bottom={582} wave={14} phase={-60} />
      <Terrace top={818} bottom={1010} wave={14} phase={30} />
      {/* scenery at the path edges */}
      <g transform="translate(112 118) scale(0.8)">
        <GingerbreadHouse x={0} y={0} />
      </g>
      <CandyCaneForest x={430} y={432} />
      <PineTree x={880} y={376} s={0.85} />
      <PineTree x={950} y={392} s={0.65} />
      <PineTree x={1640} y={398} s={0.7} />
      <ReindeerStable x={1250} y={746} s={0.85} />
      <PineTree x={1530} y={772} s={0.8} />
      <PineTree x={1600} y={790} s={0.6} />
      <PineTree x={60} y={944} s={0.62} />
      <PineTree x={1962} y={560} s={0.7} />
      <Workshop x={1892} y={810} s={0.82} />
      <Lights x0={0} x1={2000} y={10} sag={16} count={36} />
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
