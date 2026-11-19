import type { ReactNode } from "react";

const INK = "#16131a";
const RED = "#e1063a";
const GREEN = "#1aaa55";
const WHITE = "#f7f7f7";
const BLUE = "#3b82f6";
const PINK = "#ff4fa3";

const pen = {
  stroke: INK,
  strokeWidth: 3.5,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className="wg-icon">
      {children}
    </svg>
  );
}

const ICONS: Record<string, () => ReactNode> = {
  snowman: () => (
    <Svg>
      <circle cx="32" cy="42" r="14" fill={WHITE} {...pen} />
      <circle cx="32" cy="22" r="10" fill={WHITE} {...pen} />
      <circle cx="28" cy="20" r="1.4" fill={INK} />
      <circle cx="36" cy="20" r="1.4" fill={INK} />
      <path d="M30 25h4" {...pen} />
      <path d="M18 40h28" {...pen} />
      <rect x="24" y="8" width="16" height="6" rx="2" fill={RED} {...pen} />
    </Svg>
  ),
  mitten: () => (
    <Svg>
      <path d="M22 28c0-8 6-14 14-14 6 0 10 4 10 10v6h6c4 0 6 4 4 8l-4 14c-1 4-6 6-16 6H24c-6 0-10-4-10-10V36c0-4 4-8 8-8z" fill={RED} {...pen} />
      <path d="M22 30c-6 0-10 3-10 8" {...pen} />
    </Svg>
  ),
  reindeer: () => (
    <Svg>
      <ellipse cx="32" cy="40" rx="12" ry="10" fill={WHITE} {...pen} />
      <circle cx="32" cy="26" r="8" fill={WHITE} {...pen} />
      <path d="M22 16l-6-8M26 14l-2-8M42 16l6-8M38 14l2-8" {...pen} />
      <circle cx="36" cy="26" r="2.2" fill={RED} />
    </Svg>
  ),
  gingerbread: () => (
    <Svg>
      <circle cx="32" cy="16" r="8" fill={PINK} {...pen} />
      <rect x="26" y="24" width="12" height="16" rx="4" fill={PINK} {...pen} />
      <path d="M26 28H16M38 28h10M26 40l-8 10M38 40l8 10" {...pen} />
      <circle cx="32" cy="30" r="1.6" fill={GREEN} />
      <circle cx="32" cy="36" r="1.6" fill={RED} />
    </Svg>
  ),
  "candy-cane": () => (
    <Svg>
      <path d="M24 18c0-8 16-8 16 2v34" fill="none" {...pen} stroke={RED} strokeWidth={8} />
      <path d="M24 18c0-8 16-8 16 2v34" fill="none" stroke={WHITE} strokeWidth={3} strokeDasharray="6 6" />
    </Svg>
  ),
  snowflake: () => (
    <Svg>
      <path d="M32 8v48M14 18l36 28M50 18L14 46M12 32h40" fill="none" {...pen} stroke={BLUE} />
      <path d="M32 16l-4-4M32 16l4-4M32 48l-4 4M32 48l4 4" {...pen} stroke={BLUE} />
    </Svg>
  ),
  tree: () => (
    <Svg>
      <path d="M32 8l16 18H38l12 14H14l12-14H16z" fill={GREEN} {...pen} />
      <rect x="28" y="44" width="8" height="10" fill={RED} {...pen} />
      <circle cx="32" cy="24" r="2.2" fill={PINK} />
      <circle cx="26" cy="34" r="2.2" fill={WHITE} />
      <circle cx="38" cy="34" r="2.2" fill={RED} />
    </Svg>
  ),
  wreath: () => (
    <Svg>
      <circle cx="32" cy="32" r="16" fill="none" stroke={GREEN} strokeWidth={8} />
      <circle cx="32" cy="32" r="16" fill="none" {...pen} />
      <path d="M28 46l4 8 4-8" fill={RED} {...pen} />
    </Svg>
  ),
  gift: () => (
    <Svg>
      <rect x="12" y="26" width="40" height="26" rx="3" fill={RED} {...pen} />
      <path d="M12 36h40M32 26v26" {...pen} stroke={WHITE} />
      <path d="M32 26c-6-10-16-6-12 0M32 26c6-10 16-6 12 0" fill={PINK} {...pen} />
    </Svg>
  ),
  stocking: () => (
    <Svg>
      <path d="M22 10h16v24l10 8c4 4 2 12-6 12H28c-8 0-12-6-8-12l2-4V10z" fill={RED} {...pen} />
      <rect x="20" y="8" width="20" height="8" rx="2" fill={WHITE} {...pen} />
    </Svg>
  ),
  sleigh: () => (
    <Svg>
      <path d="M10 40h36c6 0 10-4 10-8V22H18v18" fill={RED} {...pen} />
      <path d="M8 48h40c8 0 8-8 2-8" fill="none" {...pen} />
      <path d="M22 22l6-8h16" fill={GREEN} {...pen} />
    </Svg>
  ),
  bell: () => (
    <Svg>
      <path d="M20 28c0-10 6-16 12-16s12 6 12 16v10H20z" fill={PINK} {...pen} />
      <path d="M16 38h32" {...pen} />
      <circle cx="32" cy="46" r="4" fill={RED} {...pen} />
    </Svg>
  ),
  cocoa: () => (
    <Svg>
      <path d="M16 26h28v16a10 10 0 0 1-10 10H26a10 10 0 0 1-10-10z" fill={WHITE} {...pen} />
      <path d="M44 30h6a6 6 0 0 1 0 12h-6" fill="none" {...pen} />
      <circle cx="26" cy="22" r="2" fill={PINK} />
      <path d="M32 18c2-4 2-6 0-8" {...pen} stroke={BLUE} />
    </Svg>
  ),
  ornament: () => (
    <Svg>
      <rect x="28" y="8" width="8" height="6" fill={GREEN} {...pen} />
      <circle cx="32" cy="36" r="16" fill={RED} {...pen} />
      <path d="M22 32h20" stroke={WHITE} strokeWidth={3} />
    </Svg>
  ),
  scarf: () => (
    <Svg>
      <path d="M14 20h28l-6 28H20z" fill={BLUE} {...pen} />
      <path d="M42 24v24" {...pen} stroke={PINK} strokeWidth={8} />
      <path d="M18 30h16" stroke={WHITE} strokeWidth={3} />
    </Svg>
  ),
  skate: () => (
    <Svg>
      <path d="M16 36c8-2 20-2 28 2l4 8H18z" fill={WHITE} {...pen} />
      <path d="M14 48h38M18 48v6M44 48v6" {...pen} />
      <path d="M24 34l6-12h10" fill={RED} {...pen} />
    </Svg>
  ),
  penguin: () => (
    <Svg>
      <ellipse cx="32" cy="36" rx="14" ry="18" fill={INK} {...pen} />
      <ellipse cx="32" cy="40" rx="8" ry="12" fill={WHITE} />
      <circle cx="26" cy="28" r="1.6" fill={WHITE} />
      <circle cx="36" cy="28" r="1.6" fill={WHITE} />
      <path d="M32 32l4 2-4 2z" fill={RED} />
    </Svg>
  ),
  bear: () => (
    <Svg>
      <circle cx="18" cy="18" r="6" fill={WHITE} {...pen} />
      <circle cx="46" cy="18" r="6" fill={WHITE} {...pen} />
      <circle cx="32" cy="36" r="16" fill={WHITE} {...pen} />
      <circle cx="26" cy="34" r="1.6" fill={INK} />
      <circle cx="38" cy="34" r="1.6" fill={INK} />
      <ellipse cx="32" cy="40" rx="3" ry="2" fill={BLUE} />
    </Svg>
  ),
  sled: () => (
    <Svg>
      <path d="M12 28h36l-6 12H18z" fill={RED} {...pen} />
      <path d="M10 46h40M16 46c0 6-4 8-8 6M48 46c4 2 6 0 6-6" fill="none" {...pen} />
    </Svg>
  ),
  lights: () => (
    <Svg>
      <path d="M8 18h48" {...pen} />
      <path d="M16 18v6M28 18v6M40 18v6M52 18v6" {...pen} />
      <circle cx="16" cy="32" r="5" fill={RED} {...pen} />
      <circle cx="28" cy="34" r="5" fill={GREEN} {...pen} />
      <circle cx="40" cy="32" r="5" fill={BLUE} {...pen} />
      <circle cx="52" cy="34" r="5" fill={PINK} {...pen} />
    </Svg>
  ),
  holly: () => (
    <Svg>
      <path d="M18 36c-8-10 2-22 12-12 4-10 16-8 16 4 10 0 12 14 2 18-2 8-16 10-20 2-8 4-14-2-10-12z" fill={GREEN} {...pen} />
      <circle cx="28" cy="36" r="3" fill={RED} {...pen} />
      <circle cx="36" cy="40" r="3" fill={RED} {...pen} />
    </Svg>
  ),
  cookie: () => (
    <Svg>
      <circle cx="32" cy="34" r="16" fill={WHITE} {...pen} />
      <circle cx="26" cy="30" r="2.2" fill={RED} />
      <circle cx="36" cy="28" r="2.2" fill={GREEN} />
      <circle cx="34" cy="40" r="2.2" fill={PINK} />
      <circle cx="24" cy="40" r="2" fill={BLUE} />
    </Svg>
  ),
  candle: () => (
    <Svg>
      <rect x="26" y="26" width="12" height="26" rx="2" fill={RED} {...pen} />
      <path d="M32 26c4-6 0-12 0-12s-2 6 0 12z" fill={PINK} {...pen} />
      <path d="M18 52h28" {...pen} />
    </Svg>
  ),
  star: () => (
    <Svg>
      <path d="M32 8l6 14h14l-11 9 4 15-13-8-13 8 4-15-11-9h14z" fill={PINK} {...pen} />
    </Svg>
  ),
  globe: () => (
    <Svg>
      <circle cx="32" cy="30" r="16" fill={BLUE} {...pen} />
      <path d="M22 34c6-4 14-4 20 0" fill={WHITE} />
      <rect x="26" y="46" width="12" height="8" fill={RED} {...pen} />
    </Svg>
  ),
  igloo: () => (
    <Svg>
      <path d="M10 42a22 22 0 0 1 44 0v8H10z" fill={WHITE} {...pen} />
      <path d="M26 50V38h12v12" {...pen} />
      <path d="M10 42h44M18 34h28" {...pen} />
    </Svg>
  ),
  fire: () => (
    <Svg>
      <rect x="12" y="28" width="40" height="22" fill={RED} {...pen} />
      <path d="M10 28h44M18 28V18M46 28V18" {...pen} />
      <path d="M32 40c6-6 2-12 2-12s-2 6 0 10c-4 0-8 2-8 6 0 4 4 6 6 6z" fill={PINK} {...pen} />
    </Svg>
  ),
  hat: () => (
    <Svg>
      <path d="M14 36h36l-6 8H20z" fill={RED} {...pen} />
      <rect x="10" y="44" width="44" height="6" rx="2" fill={WHITE} {...pen} />
      <circle cx="40" cy="32" r="3" fill={GREEN} {...pen} />
    </Svg>
  ),
  boots: () => (
    <Svg>
      <path d="M18 12h10v26l14 4v8H14V22z" fill={GREEN} {...pen} />
      <path d="M36 16h10v22l-8 4" fill={RED} {...pen} />
    </Svg>
  ),
  icicle: () => (
    <Svg>
      <path d="M12 14h40" {...pen} stroke={BLUE} />
      <path d="M18 14l4 28 4-20 4 32 4-24 4 18 4-34" fill={BLUE} {...pen} />
    </Svg>
  ),
  moon: () => (
    <Svg>
      <path d="M36 12a18 18 0 1 0 0 40 14 14 0 1 1 0-40z" fill={WHITE} {...pen} />
    </Svg>
  ),
  owl: () => (
    <Svg>
      <ellipse cx="32" cy="36" rx="14" ry="16" fill={WHITE} {...pen} />
      <circle cx="26" cy="34" r="5" fill={BLUE} {...pen} />
      <circle cx="38" cy="34" r="5" fill={BLUE} {...pen} />
      <path d="M32 38l-3 4h6z" fill={PINK} />
      <path d="M22 18l4 6M42 18l-4 6" {...pen} />
    </Svg>
  ),
  fox: () => (
    <Svg>
      <path d="M12 22l10 8-6 22h32L42 30l10-8-8 6-12-10-12 10z" fill={RED} {...pen} />
      <path d="M24 40h16l-8 8z" fill={WHITE} />
    </Svg>
  ),
  pinecone: () => (
    <Svg>
      <path d="M32 10c8 8 12 16 12 28 0 8-5 14-12 14s-12-6-12-14c0-12 4-20 12-28z" fill={GREEN} {...pen} />
      <path d="M24 28h16M22 36h20M26 44h12" {...pen} />
    </Svg>
  ),
  angel: () => (
    <Svg>
      <circle cx="32" cy="16" r="6" fill={WHITE} {...pen} />
      <path d="M32 22v22M20 30h24" {...pen} />
      <path d="M16 28c6 4 8 10 6 16M48 28c-6 4-8 10-6 16" fill={PINK} {...pen} />
      <path d="M24 44l8 8 8-8" fill={WHITE} {...pen} />
    </Svg>
  ),
  drum: () => (
    <Svg>
      <ellipse cx="32" cy="28" rx="16" ry="6" fill={RED} {...pen} />
      <path d="M16 28v14c0 4 7 8 16 8s16-4 16-8V28" fill={WHITE} {...pen} />
      <path d="M22 12l20 14M42 12L22 26" {...pen} stroke={GREEN} />
    </Svg>
  ),
  teddy: () => (
    <Svg>
      <circle cx="18" cy="22" r="6" fill={PINK} {...pen} />
      <circle cx="46" cy="22" r="6" fill={PINK} {...pen} />
      <circle cx="32" cy="36" r="14" fill={PINK} {...pen} />
      <circle cx="27" cy="34" r="1.5" fill={INK} />
      <circle cx="37" cy="34" r="1.5" fill={INK} />
      <path d="M29 40h6" {...pen} />
      <circle cx="32" cy="44" r="2" fill={RED} />
    </Svg>
  ),
  bauble: () => (
    <Svg>
      <path d="M28 10h8v6" {...pen} />
      <circle cx="32" cy="36" r="16" fill={BLUE} {...pen} />
      <path d="M24 30c6 2 10 2 16-2" stroke={WHITE} strokeWidth={3} fill="none" />
    </Svg>
  ),
  ski: () => (
    <Svg>
      <path d="M16 16l8 28M30 14l6 30" {...pen} />
      <path d="M10 46c16 8 28 8 44 0" fill="none" {...pen} stroke={BLUE} />
      <path d="M12 50c16 8 28 8 42 0" fill="none" {...pen} stroke={RED} />
    </Svg>
  ),
  tea: () => (
    <Svg>
      <path d="M14 24h30v14a12 12 0 0 1-12 12H26A12 12 0 0 1 14 38z" fill={WHITE} {...pen} />
      <path d="M44 28h6a6 6 0 0 1 0 12h-6" fill="none" {...pen} />
      <path d="M24 18c2-4 2-6 0-8M32 16c2-4 2-6 0-8" {...pen} stroke={PINK} />
    </Svg>
  ),
  earmuffs: () => (
    <Svg>
      <path d="M16 36V28a16 16 0 0 1 32 0v8" fill="none" {...pen} />
      <rect x="8" y="32" width="12" height="16" rx="6" fill={PINK} {...pen} />
      <rect x="44" y="32" width="12" height="16" rx="6" fill={PINK} {...pen} />
    </Svg>
  ),
  snowball: () => (
    <Svg>
      <circle cx="32" cy="36" r="16" fill={WHITE} {...pen} />
      <path d="M22 30c4 2 6 2 10 0M34 40c4 2 6 2 8 0" {...pen} stroke={BLUE} />
    </Svg>
  ),
  sweater: () => (
    <Svg>
      <path d="M22 16l10 6 10-6 10 8-6 6v22H18V30l-6-6z" fill={GREEN} {...pen} />
      <path d="M26 36h12M26 44h12" stroke={RED} strokeWidth={3} />
    </Svg>
  ),
  lantern: () => (
    <Svg>
      <path d="M28 8h8M32 8v6" {...pen} />
      <rect x="20" y="16" width="24" height="30" rx="4" fill={RED} {...pen} />
      <path d="M26 26h12M26 34h12" stroke={WHITE} strokeWidth={3} />
      <path d="M28 46h8v6H28z" fill={GREEN} {...pen} />
    </Svg>
  ),
};

export const BINGO_ICON_IDS = Object.keys(ICONS);

export function BingoIcon({ id }: { id: string }) {
  const Icon = ICONS[id];
  if (!Icon) return null;
  return <Icon />;
}
