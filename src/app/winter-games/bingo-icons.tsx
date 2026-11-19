import type { ReactNode } from "react";

const INK = "#16131a";
const RED = "#e1063a";
const GREEN = "#1aaa55";
const WHITE = "#f7f7f7";
const BLUE = "#3b82f6";
const PINK = "#ff4fa3";
const BROWN = "#7a3f24";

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
      <path d="M30 12c7 0 12 5 12 12v8c5 1 8 5 7 10-1 4-6 6-10 5v5c0 6-4 10-12 10h-4c-7 0-11-4-11-10V34c0-4-5-7-9-5-4 2-4 8 0 10l7 3v-4c0-6 3-10 7-14 0-7 5-12 13-12z" fill={RED} {...pen} />
      <path d="M20 46h26v8H20z" fill={WHITE} {...pen} />
      <path d="M24 50h18" stroke={RED} strokeWidth={2} />
    </Svg>
  ),
  reindeer: () => (
    <Svg>
      <path d="M20 30c-8-8-12-16-6-20 2 6 6 10 10 12" fill="none" {...pen} />
      <path d="M16 18c-4-2-2-8 2-6" fill="none" {...pen} />
      <path d="M44 30c8-8 12-16 6-20-2 6-6 10-10 12" fill="none" {...pen} />
      <path d="M48 18c4-2 2-8-2-6" fill="none" {...pen} />
      <ellipse cx="20" cy="36" rx="5" ry="7" fill={BROWN} {...pen} />
      <ellipse cx="44" cy="36" rx="5" ry="7" fill={BROWN} {...pen} />
      <ellipse cx="32" cy="40" rx="14" ry="15" fill={BROWN} {...pen} />
      <circle cx="26" cy="38" r="2" fill={WHITE} />
      <circle cx="38" cy="38" r="2" fill={WHITE} />
      <circle cx="32" cy="46" r="3.4" fill={RED} {...pen} />
    </Svg>
  ),
  gingerbread: () => (
    <Svg>
      <circle cx="32" cy="12" r="7" fill={BROWN} {...pen} />
      <rect x="12" y="20" width="40" height="8" rx="4" fill={BROWN} {...pen} />
      <rect x="26" y="22" width="12" height="16" rx="4" fill={BROWN} {...pen} />
      <rect x="22" y="36" width="8" height="16" rx="4" fill={BROWN} {...pen} />
      <rect x="34" y="36" width="8" height="16" rx="4" fill={BROWN} {...pen} />
      <circle cx="29" cy="11" r="1.1" fill={WHITE} />
      <circle cx="35" cy="11" r="1.1" fill={WHITE} />
      <path d="M29 15c2 2 4 2 6 0" fill="none" stroke={WHITE} strokeWidth={1.8} />
      <circle cx="32" cy="28" r="1.5" fill={WHITE} />
      <circle cx="32" cy="33" r="1.5" fill={WHITE} />
      <path d="M14 23h8M42 23h8M23 48h6M35 48h6" stroke={WHITE} strokeWidth={2.4} strokeLinecap="round" />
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
      <circle cx="32" cy="26" r="15" fill="none" stroke={GREEN} strokeWidth={10} />
      <circle cx="32" cy="26" r="15" fill="none" {...pen} />
      <path d="M22 42c-8 2-8 10-2 11 5 0 8-4 8-5" fill={RED} {...pen} />
      <path d="M42 42c8 2 8 10 2 11-5 0-8-4-8-5" fill={RED} {...pen} />
      <circle cx="32" cy="44" r="3" fill={RED} {...pen} />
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
      <path d="M14 28h30v14a12 12 0 0 1-12 12H26A12 12 0 0 1 14 42z" fill={WHITE} {...pen} />
      <path d="M44 32h6a6 6 0 0 1 0 12h-6" fill="none" {...pen} />
      <ellipse cx="29" cy="26" rx="12" ry="5" fill={WHITE} {...pen} />
      <circle cx="24" cy="24" r="3" fill={PINK} {...pen} />
      <circle cx="32" cy="23" r="3.2" fill={WHITE} {...pen} />
      <circle cx="29" cy="28" r="2.4" fill={PINK} {...pen} />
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
      <path d="M8 20h48v12H8z" fill={RED} {...pen} />
      <path d="M14 32h14v22H14z" fill={RED} {...pen} />
      <path d="M36 32h14v18H36z" fill={BLUE} {...pen} />
      <path d="M16 38h10M38 38h10" stroke={WHITE} strokeWidth={3} />
      <path d="M16 54v6M20 54v6M24 54v6M28 54v6" stroke={WHITE} strokeWidth={2} />
      <path d="M38 50v6M42 50v6M46 50v6M50 50v6" stroke={WHITE} strokeWidth={2} />
    </Svg>
  ),
  skate: () => (
    <Svg>
      <path d="M24 8h16c3 0 6 3 6 8v16H20V16c0-5 2-8 4-8z" fill={WHITE} {...pen} />
      <path d="M20 22h26" stroke={RED} strokeWidth={3} />
      <path d="M22 32h24v6H22z" fill={RED} {...pen} />
      <path d="M12 42h40c3 3 1 6-4 6H16c-6 0-8-3-4-6z" fill={INK} {...pen} />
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
      <path d="M16 42a16 16 0 0 1 32 0" fill={BLUE} {...pen} />
      <circle cx="32" cy="28" r="16" fill={BLUE} {...pen} />
      <path d="M28 36l4-14 4 14z" fill={GREEN} />
      <circle cx="24" cy="24" r="1.6" fill={WHITE} />
      <circle cx="40" cy="22" r="1.6" fill={WHITE} />
      <circle cx="38" cy="32" r="1.6" fill={WHITE} />
      <path d="M14 44h36l-4 10H18z" fill={RED} {...pen} />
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
      <rect x="4" y="8" width="56" height="8" rx="2" fill={WHITE} {...pen} />
      <rect x="10" y="16" width="44" height="34" fill={RED} {...pen} />
      <path d="M10 26h44M10 36h44M22 16v34M34 16v34M46 16v34" stroke={WHITE} strokeWidth={2} />
      <path d="M32 48c9-12 5-22 5-22s-2 8 0 12c-7-1-14 4-14 12 0 6 4 8 9 8z" fill={PINK} {...pen} />
      <path d="M32 46c4-6 2-12 2-12s-1 5 0 7c-3 0-6 2-6 6 0 3 2 4 4 4z" fill={WHITE} />
      <rect x="6" y="50" width="52" height="7" rx="1" fill={WHITE} {...pen} />
    </Svg>
  ),
  hat: () => (
    <Svg>
      <circle cx="32" cy="10" r="6" fill={WHITE} {...pen} />
      <path d="M16 38c0-16 7-24 16-24s16 8 16 24" fill={RED} {...pen} />
      <rect x="12" y="34" width="40" height="12" rx="3" fill={WHITE} {...pen} />
      <path d="M16 40h32" stroke={RED} strokeWidth={2} />
    </Svg>
  ),
  boots: () => (
    <Svg>
      <path d="M12 14h12v26H10c-2 4 0 10 8 10h16V20c0-4-4-6-8-6z" fill={RED} {...pen} />
      <path d="M36 18h12v22h10c2 4 0 10-8 10H34V24c0-4 2-6 2-6z" fill={GREEN} {...pen} />
      <rect x="12" y="14" width="12" height="6" fill={WHITE} {...pen} />
      <rect x="36" y="18" width="12" height="6" fill={WHITE} {...pen} />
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
      <path d="M12 30l12-16 4 14z" fill={RED} {...pen} />
      <path d="M52 30L40 14l-4 14z" fill={RED} {...pen} />
      <path d="M18 24l4-4 2 8z" fill={WHITE} />
      <path d="M46 24l-4-4-2 8z" fill={WHITE} />
      <ellipse cx="32" cy="38" rx="16" ry="15" fill={RED} {...pen} />
      <ellipse cx="32" cy="46" rx="8" ry="6" fill={WHITE} {...pen} />
      <circle cx="26" cy="36" r="2.1" fill={INK} />
      <circle cx="38" cy="36" r="2.1" fill={INK} />
      <ellipse cx="32" cy="43" rx="2.2" ry="1.6" fill={INK} />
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
      <ellipse cx="32" cy="7" rx="9" ry="3" fill="none" stroke={PINK} strokeWidth={3} />
      <circle cx="32" cy="16" r="5" fill={WHITE} {...pen} />
      <path d="M22 26c-16-2-18 16-4 22 2-8 2-14 4-22z" fill={WHITE} {...pen} />
      <path d="M42 26c16-2 18 16 4 22-2-8-2-14-4-22z" fill={WHITE} {...pen} />
      <path d="M26 24h12l4 30H22z" fill={PINK} {...pen} />
    </Svg>
  ),
  drum: () => (
    <Svg>
      <ellipse cx="26" cy="30" rx="14" ry="5" fill={RED} {...pen} />
      <path d="M12 30v14c0 5 6 9 14 9s14-4 14-9V30" fill={WHITE} {...pen} />
      <path d="M12 38h28" stroke={RED} strokeWidth={3} />
      <path d="M44 10l8 22" stroke={GREEN} strokeWidth={3} strokeLinecap="round" />
      <path d="M54 12l-6 20" {...pen} />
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
  candy: () => (
    <Svg>
      <path d="M6 32l14-10v20z" fill={PINK} {...pen} />
      <path d="M58 32l-14-10v20z" fill={PINK} {...pen} />
      <rect x="16" y="20" width="32" height="24" rx="6" fill={RED} {...pen} />
      <path d="M16 32h32" stroke={WHITE} strokeWidth={5} />
    </Svg>
  ),
  ski: () => (
    <Svg>
      <path d="M20 4v42c0 8-10 10-12 4" fill="none" stroke={BLUE} strokeWidth={5} strokeLinecap="round" />
      <path d="M38 4v42c0 8-10 10-12 4" fill="none" stroke={RED} strokeWidth={5} strokeLinecap="round" />
      <path d="M10 12v30" {...pen} />
      <path d="M52 12v30" {...pen} />
      <ellipse cx="22" cy="20" rx="6" ry="3" fill={WHITE} {...pen} />
      <ellipse cx="40" cy="20" rx="6" ry="3" fill={WHITE} {...pen} />
    </Svg>
  ),
  tea: () => (
    <Svg>
      <path d="M10 48h44" {...pen} />
      <path d="M14 48c2-6 6-8 18-8s16 2 18 8" fill={WHITE} {...pen} />
      <path d="M20 22h22v16a8 8 0 0 1-8 8h-6a8 8 0 0 1-8-8z" fill={WHITE} {...pen} />
      <path d="M42 26h6a5 5 0 0 1 0 10h-6" fill="none" {...pen} />
      <path d="M30 18c2-4 2-6 0-8" {...pen} stroke={PINK} />
      <rect x="24" y="16" width="6" height="8" fill={RED} {...pen} />
      <path d="M27 24v6" stroke={INK} strokeWidth={1.5} />
    </Svg>
  ),
  robin: () => (
    <Svg>
      <ellipse cx="30" cy="36" rx="16" ry="12" fill={BROWN} {...pen} />
      <circle cx="44" cy="28" r="8" fill={BROWN} {...pen} />
      <path d="M22 38c8 8 18 6 22-2" fill={RED} {...pen} />
      <path d="M50 28l10 2-10 4z" fill={INK} />
      <circle cx="46" cy="26" r="1.5" fill={WHITE} />
      <path d="M14 32c-8 4-8 12-2 12 6-2 8-8 8-12z" fill={BROWN} {...pen} />
      <path d="M26 46v8M36 46v8" {...pen} />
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
      <path d="M28 4h8M32 4v6" {...pen} />
      <path d="M16 14h32l6 8v20l-6 8H16l-6-8V22z" fill={RED} {...pen} />
      <rect x="22" y="24" width="20" height="16" fill={PINK} {...pen} />
      <path d="M32 28c4 4 0 8 0 8s-1-3 0-5c-2 1-5 3-5 6 0 2 2 3 5 3z" fill={WHITE} />
    </Svg>
  ),
};

export const BINGO_ICON_IDS = Object.keys(ICONS);

export function BingoIcon({ id }: { id: string }) {
  const Icon = ICONS[id];
  if (!Icon) return null;
  return <Icon />;
}
