import type { ReactNode } from "react";

const INK = "#16131a";
const RED = "#e1063a";
const GREEN = "#1aaa55";
const WHITE = "#f7f7f7";
const BLUE = "#3b82f6";
const PINK = "#ff4fa3";
const BROWN = "#7a3f24";
const ORANGE = "#e8541e";
const ICE = "#cfe6ff";
const GREY = "#8a8f98";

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
      <rect x="27" y="6" width="10" height="8" rx="2" fill={GREY} {...pen} />
      <path d="M32 6c-3-4 3-4 0 0" fill="none" {...pen} strokeWidth={2.5} />
      <circle cx="32" cy="36" r="20" fill={RED} {...pen} />
      <path d="M13 34l6-5 6 5 7-5 7 5 6-5 6 5" fill="none" stroke={WHITE} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round" />
      <path d="M14 42l6-5 6 5 6-5 6 5 6-5 6 5" fill="none" stroke={GREEN} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="24" cy="24" r="3.5" fill={WHITE} />
    </Svg>
  ),
  scarf: () => (
    <Svg>
      <ellipse cx="32" cy="16" rx="18" ry="8" fill="none" stroke={INK} strokeWidth={13} />
      <ellipse cx="32" cy="16" rx="18" ry="8" fill="none" stroke={RED} strokeWidth={8} />
      <path d="M22 22h12v28H22z" fill={RED} {...pen} />
      <path d="M36 22h11l3 22H38z" fill={RED} {...pen} />
      <path d="M22 30h12M22 40h12M37 30h11M38 38h11" stroke={WHITE} strokeWidth={4} />
      <path d="M24 50v8M28 50v8M32 50v8M40 44v8M44 44v8M48 44v8" {...pen} strokeWidth={2.8} />
    </Svg>
  ),
  skate: () => (
    <Svg>
      <path d="M14 8h16v18l14 6c6 2 8 6 8 10v4H14z" fill={WHITE} {...pen} />
      <path d="M14 18h16" stroke={RED} strokeWidth={4} />
      <path d="M30 22l6 4M30 28l6 3" {...pen} strokeWidth={2.5} />
      <path d="M18 46v6M44 46v6" {...pen} />
      <path d="M8 52h44c4 0 6-2 6-6" fill="none" stroke={GREY} strokeWidth={5} strokeLinecap="round" />
      <path d="M8 52h44c4 0 6-2 6-6" fill="none" {...pen} strokeWidth={1.5} />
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
      <path d="M6 22c10 0 12 8 14 16" fill="none" stroke={RED} strokeWidth={3} strokeLinecap="round" />
      <rect x="14" y="26" width="38" height="6" rx="2" fill={BROWN} {...pen} />
      <rect x="14" y="34" width="38" height="6" rx="2" fill={BROWN} {...pen} />
      <path d="M20 40v8M46 40v8" {...pen} />
      <path d="M8 48h44c6 0 8-4 8-8" fill="none" {...pen} strokeWidth={4.5} />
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
      <path d="M30 34c-4-6-12-6-14-14l-6 2c2-4 0-8 0-8 4 2 8 0 8 0 0 4 4 6 4 6 2-2 6-2 6-2-2 4 0 8 0 8 4 0 4 4 4 4z" fill={GREEN} {...pen} />
      <path d="M34 34c4-6 12-6 14-14l6 2c-2-4 0-8 0-8-4 2-8 0-8 0 0 4-4 6-4 6-2-2-6-2-6-2 2 4 0 8 0 8-4 0-4 4-4 4z" fill={GREEN} {...pen} />
      <path d="M18 22l10 10M46 22L36 32" stroke="#0b4f27" strokeWidth={2} strokeLinecap="round" />
      <circle cx="27" cy="42" r="6" fill={RED} {...pen} />
      <circle cx="38" cy="42" r="6" fill={RED} {...pen} />
      <circle cx="32" cy="52" r="6" fill={RED} {...pen} />
      <circle cx="25" cy="40" r="1.6" fill={WHITE} />
      <circle cx="36" cy="40" r="1.6" fill={WHITE} />
      <circle cx="30" cy="50" r="1.6" fill={WHITE} />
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
      <rect x="6" y="6" width="52" height="9" rx="2" fill={BROWN} {...pen} />
      <path d="M10 15h44v43H10z" fill={RED} {...pen} />
      <path d="M10 25h8M46 25h8M10 35h8M46 35h8M10 45h8M46 45h8M14 15v10M50 25v10M14 35v10M50 45v13" stroke={WHITE} strokeWidth={2} />
      <path d="M18 22h28v36H18z" fill={INK} {...pen} />
      <path d="M32 52c-9 0-12-6-10-12 1-4 4-6 5-10 3 3 3 6 3 8 2-4 4-8 3-14 6 5 9 11 9 17 0 7-4 11-10 11z" fill={ORANGE} {...pen} strokeWidth={2.5} />
      <path d="M32 52c-4 0-6-3-5-6 1-2 3-3 3-6 3 2 6 5 6 8 0 3-2 4-4 4z" fill={PINK} />
      <path d="M20 54l24-4M20 50l24 4" stroke={BROWN} strokeWidth={5} strokeLinecap="round" />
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
      <path d="M18 18h20v22l12 4c6 2 8 6 8 10v2H14V20z" fill={BROWN} {...pen} />
      <rect x="14" y="8" width="28" height="12" rx="6" fill={WHITE} {...pen} />
      <path d="M20 13h2M28 15h2M34 12h2" stroke={GREY} strokeWidth={2} strokeLinecap="round" />
      <path d="M38 30l-6 2M38 36l-6 2" {...pen} strokeWidth={2.5} />
      <rect x="12" y="54" width="48" height="6" rx="2" fill={INK} {...pen} />
      <path d="M18 60v-3M26 60v-3M34 60v-3M42 60v-3M50 60v-3" stroke={WHITE} strokeWidth={2} />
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
      <path d="M40 8a25 25 0 1 0 16 38A20 20 0 0 1 40 8z" fill={ICE} {...pen} strokeWidth={4} />
      <circle cx="24" cy="38" r="3" fill="#a9c9f0" />
      <circle cx="20" cy="26" r="2" fill="#a9c9f0" />
      <circle cx="32" cy="48" r="2.4" fill="#a9c9f0" />
      <path d="M52 14l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill={PINK} {...pen} strokeWidth={1.5} />
    </Svg>
  ),
  owl: () => (
    <Svg>
      <path d="M16 14l6 8M48 14l-6 8" {...pen} strokeWidth={4} />
      <path d="M14 30c0-12 8-18 18-18s18 6 18 18v12c0 10-8 16-18 16s-18-6-18-16z" fill={BROWN} {...pen} />
      <path d="M24 44c2 6 14 6 16 0 0-4-4-6-8-6s-8 2-8 6z" fill="#e9d5bf" />
      <path d="M26 46l2 2 2-2M34 46l2 2 2-2M30 51l2 2 2-2" fill="none" stroke={BROWN} strokeWidth={2} strokeLinecap="round" />
      <circle cx="24" cy="29" r="8" fill={WHITE} {...pen} />
      <circle cx="40" cy="29" r="8" fill={WHITE} {...pen} />
      <circle cx="24" cy="29" r="4" fill={INK} />
      <circle cx="40" cy="29" r="4" fill={INK} />
      <circle cx="25.5" cy="27.5" r="1.3" fill={WHITE} />
      <circle cx="41.5" cy="27.5" r="1.3" fill={WHITE} />
      <path d="M29 36l3 6 3-6z" fill={ORANGE} {...pen} strokeWidth={2.5} />
      <path d="M14 38c-4 4-4 12 2 16M50 38c4 4 4 12-2 16" fill="none" {...pen} />
    </Svg>
  ),
  fox: () => (
    <Svg>
      <path d="M10 10l14 12-10 10z" fill={ORANGE} {...pen} />
      <path d="M54 10L40 22l10 10z" fill={ORANGE} {...pen} />
      <path d="M14 16l6 6-4 4z" fill={INK} />
      <path d="M50 16l-6 6 4 4z" fill={INK} />
      <path d="M12 28c0-8 9-12 20-12s20 4 20 12c0 6-6 12-20 26C18 40 12 34 12 28z" fill={ORANGE} {...pen} />
      <path d="M12 30c6 2 12 6 20 24-6-6-14-10-18-16z" fill={WHITE} />
      <path d="M52 30c-6 2-12 6-20 24 6-6 14-10 18-16z" fill={WHITE} />
      <path d="M12 28c0-8 9-12 20-12s20 4 20 12c0 6-6 12-20 26C18 40 12 34 12 28z" fill="none" {...pen} />
      <ellipse cx="23" cy="30" rx="2.6" ry="3.2" fill={INK} />
      <ellipse cx="41" cy="30" rx="2.6" ry="3.2" fill={INK} />
      <ellipse cx="32" cy="51" rx="3.6" ry="2.8" fill={INK} />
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
  ski: () => (
    <Svg>
      <path d="M20 4l6 54M44 4l-6 54" {...pen} strokeWidth={3} />
      <path d="M21 50h8M35 50h8" {...pen} strokeWidth={3} />
      <path d="M10 56L54 12" stroke={INK} strokeWidth={10} strokeLinecap="round" />
      <path d="M10 56L54 12" stroke={RED} strokeWidth={6} strokeLinecap="round" />
      <path d="M10 12l44 44" stroke={INK} strokeWidth={10} strokeLinecap="round" />
      <path d="M10 12l44 44" stroke={BLUE} strokeWidth={6} strokeLinecap="round" />
      <rect x="17" y="2" width="6" height="9" rx="2" fill={INK} />
      <rect x="41" y="2" width="6" height="9" rx="2" fill={INK} />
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
      <path d="M14 36c-2-10 6-20 16-20 4-2 10-1 14 2 8 4 10 12 8 20-1 8-8 14-18 14-4 1-10 0-14-4-4-3-6-7-6-12z" fill={WHITE} {...pen} />
      <path d="M22 28c2-3 5-5 8-5" fill="none" stroke={ICE} strokeWidth={3} strokeLinecap="round" />
      <circle cx="26" cy="40" r="2" fill={ICE} />
      <circle cx="38" cy="30" r="2" fill={ICE} />
      <circle cx="40" cy="44" r="2.4" fill={ICE} />
      <circle cx="32" cy="48" r="1.6" fill={ICE} />
      <path d="M8 20l3 3M8 23l3-3M54 50l3 3M54 53l3-3M52 14l3 3M52 17l3-3" stroke={BLUE} strokeWidth={2} strokeLinecap="round" />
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
  train: () => (
    <Svg>
      <rect x="30" y="16" width="24" height="26" rx="2" fill={RED} {...pen} />
      <rect x="35" y="21" width="14" height="10" fill={ICE} {...pen} strokeWidth={2.5} />
      <rect x="8" y="26" width="24" height="16" rx="2" fill={GREEN} {...pen} />
      <rect x="12" y="14" width="8" height="12" fill={INK} {...pen} />
      <rect x="27" y="12" width="30" height="5" rx="1" fill={INK} />
      <path d="M8 42l-4 8h6" fill="none" {...pen} />
      <circle cx="16" cy="48" r="6" fill={INK} {...pen} />
      <circle cx="34" cy="48" r="6" fill={INK} {...pen} />
      <circle cx="48" cy="48" r="6" fill={INK} {...pen} />
      <circle cx="16" cy="48" r="2" fill={WHITE} />
      <circle cx="34" cy="48" r="2" fill={WHITE} />
      <circle cx="48" cy="48" r="2" fill={WHITE} />
      <circle cx="14" cy="8" r="3" fill={GREY} />
      <circle cx="20" cy="5" r="2.4" fill={GREY} />
    </Svg>
  ),
  carrot: () => (
    <Svg>
      <path d="M40 22L14 54c-2 2-5-1-3-3l21-37c3-5 12 3 8 8z" fill={ORANGE} {...pen} />
      <path d="M22 38l5 3M27 31l4 3M18 46l4 2" {...pen} strokeWidth={2.5} />
      <path d="M38 16c2-8 8-12 14-10-2 6-6 10-12 12" fill={GREEN} {...pen} />
      <path d="M42 22c8-2 14 2 16 8-6 2-12 0-14-6" fill={GREEN} {...pen} />
      <path d="M40 18c4-6 4-12 0-16-4 6-4 10-2 14" fill={GREEN} {...pen} />
    </Svg>
  ),
  shovel: () => (
    <Svg>
      <path d="M40 6h14v4c0 2-2 4-4 4h-6c-2 0-4-2-4-4z" fill={INK} {...pen} />
      <path d="M47 14L28 38" stroke={BROWN} strokeWidth={6} strokeLinecap="round" />
      <path d="M47 14L28 38" fill="none" {...pen} strokeWidth={1.5} />
      <path d="M22 30l14 12-10 14c-3 4-9 4-13 1l-5-4c-3-3-3-9 1-12z" fill={BLUE} {...pen} />
      <circle cx="17" cy="47" r="4" fill={WHITE} />
      <circle cx="24" cy="51" r="3" fill={WHITE} />
    </Svg>
  ),
  fireworks: () => (
    <Svg>
      <path d="M22 26v-16M22 26l-11-7M22 26l11-7M22 26l-12 6M22 26l12 6M22 26l-6 12M22 26l6 12" stroke={RED} strokeWidth={4} strokeLinecap="round" />
      <circle cx="22" cy="26" r="4" fill={RED} {...pen} strokeWidth={2} />
      <path d="M44 40v-12M44 40l-9-6M44 40l9-6M44 40l-10 4M44 40l10 4M44 40l-5 10M44 40l5 10M44 40v12" stroke={BLUE} strokeWidth={4} strokeLinecap="round" />
      <circle cx="44" cy="40" r="4" fill={BLUE} {...pen} strokeWidth={2} />
      <circle cx="50" cy="12" r="3" fill={PINK} />
      <circle cx="10" cy="50" r="3" fill={GREEN} />
      <circle cx="54" cy="22" r="2" fill={GREEN} />
      <circle cx="26" cy="54" r="2" fill={PINK} />
    </Svg>
  ),
  earmuffs: () => (
    <Svg>
      <path d="M14 38c0-18 8-28 18-28s18 10 18 28" fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" />
      <path d="M14 38c0-18 8-28 18-28s18 10 18 28" fill="none" stroke={BLUE} strokeWidth={4} strokeLinecap="round" />
      <circle cx="14" cy="42" r="11" fill={PINK} {...pen} />
      <circle cx="50" cy="42" r="11" fill={PINK} {...pen} />
      <path d="M8 38l3 3M10 46l3-2M16 36l2 3M18 48l-2-3M44 38l3 3M46 46l3-2M52 36l2 3M54 48l-2-3" stroke={WHITE} strokeWidth={2.2} strokeLinecap="round" />
    </Svg>
  ),
};

export const BINGO_ICON_IDS = Object.keys(ICONS);

export function BingoIcon({ id }: { id: string }) {
  const Icon = ICONS[id];
  if (!Icon) return null;
  return <Icon />;
}
