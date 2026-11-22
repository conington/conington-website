import type { ReactNode } from "react";

import { treeById, type Topper, type TreeStyle } from "@/lib/winter-board/trees";

const LINE = "#16121c";

// Three chunky layers with soft scalloped hems, drawn by hand in a 100 x 124 box.
const LAYERS = [
  "M50 20 C55 27 63 36 70 43 C66 47 60 45 56 48 C52 45 48 45 44 48 C40 45 34 47 30 43 C37 36 45 27 50 20 Z",
  "M50 36 C58 46 70 58 80 66 C74 71 67 68 62 72 C57 68 53 69 50 72 C47 69 43 68 38 72 C33 68 26 71 20 66 C30 58 42 46 50 36 Z",
  "M50 54 C61 66 76 80 90 90 C83 96 75 92 69 97 C63 92 57 93 50 97 C43 93 37 92 31 97 C25 92 17 96 10 90 C24 80 39 66 50 54 Z",
];

const SNOW_CAPS = [
  "M50 20 C53 24 56 28 59 32 C55 33 52 31 50 34 C48 31 45 33 41 32 C44 28 47 24 50 20 Z",
  "M50 36 C54 41 59 47 63 51 C58 53 55 50 50 53 C45 50 42 53 37 51 C41 47 46 41 50 36 Z",
  "M50 54 C55 60 61 66 66 71 C60 73 56 70 50 73 C44 70 40 73 34 71 C39 66 45 60 50 54 Z",
];

function TopperArt({ kind, color }: { kind: Topper; color: string }): ReactNode {
  const stroke = { stroke: LINE, strokeWidth: 2.4, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  switch (kind) {
    case "star":
      return <path d="M50 3 L53.8 11.2 62.6 12.1 56 18 57.9 26.6 50 22.1 42.1 26.6 44 18 37.4 12.1 46.2 11.2 Z" fill={color} {...stroke} />;
    case "bow":
      return (
        <g {...stroke} fill={color}>
          <path d="M50 16 C42 6 34 8 35 15 C36 21 44 19 50 16 Z" />
          <path d="M50 16 C58 6 66 8 65 15 C64 21 56 19 50 16 Z" />
          <path d="M48 17 L42 26 M52 17 L58 26" fill="none" stroke={color} strokeWidth={4} />
          <circle cx="50" cy="16" r="3.6" />
        </g>
      );
    case "snowflake":
      return (
        <g stroke={color} strokeWidth={3.4} strokeLinecap="round" fill="none">
          <path d="M50 3v24M39.6 9l20.8 12M39.6 21l20.8-12" />
          <path d="M46 5l4 3 4-3M46 25l4-3 4 3M38 13l4 1 0 4M62 13l-4 1 0 4" strokeWidth={2.2} />
        </g>
      );
    case "pompom":
      return (
        <g {...stroke}>
          <circle cx="50" cy="13" r="9" fill={color} />
          <path d="M45 10c2-2 4-2 6 0M48 16c2 1 4 1 6-1" fill="none" stroke="#9fb3c8" strokeWidth={1.6} />
        </g>
      );
    case "moon":
      return <path d="M54 3 C44 4 39 12 41 19 C43 26 51 29 58 26 C51 25 46 19 47 13 C48 8 51 5 54 3 Z" fill={color} {...stroke} />;
    case "heart":
      return <path d="M50 25 C42 19 37 15 37 10 C37 5 44 3 50 9 C56 3 63 5 63 10 C63 15 58 19 50 25 Z" fill={color} {...stroke} />;
    case "bell":
      return (
        <g {...stroke} fill={color}>
          <path d="M50 4 C43 4 41 10 41 15 C41 19 39 21 37 23 L63 23 C61 21 59 19 59 15 C59 10 57 4 50 4 Z" />
          <circle cx="50" cy="25" r="3" />
        </g>
      );
    case "ornament":
      return (
        <g {...stroke}>
          <rect x="46" y="2" width="8" height="5" rx="1.5" fill="#dfe5ee" />
          <circle cx="50" cy="15" r="9" fill={color} />
          <path d="M42 14c5 3 11 3 16 0" fill="none" stroke="#ffffff" strokeWidth={2.2} />
        </g>
      );
    case "candycane":
      return (
        <g fill="none" strokeLinecap="round">
          <path d="M46 26 V11 C46 3 58 3 58 11" stroke={LINE} strokeWidth={8.4} />
          <path d="M46 26 V11 C46 3 58 3 58 11" stroke="#ffffff" strokeWidth={5} />
          <path d="M46 26 V11 C46 3 58 3 58 11" stroke={color} strokeWidth={5} strokeDasharray="3.5 3.5" />
        </g>
      );
    case "robin":
      return (
        <g {...stroke}>
          <path d="M36 16 C38 9 46 8 52 11 C55 6 62 6 63 11 C64 15 60 18 56 19 C50 22 41 22 36 16 Z" fill="#6b4a3a" />
          <path d="M52 13 C55 13 58 15 57 18 C54 20 51 18 52 13 Z" fill={color} strokeWidth={1.4} />
          <path d="M63 10 L68 11 63 13 Z" fill="#e8743b" strokeWidth={1.2} />
          <circle cx="59.5" cy="9.8" r="1.2" fill={LINE} stroke="none" />
        </g>
      );
  }
}

export function TreeArt({ tree }: { tree: TreeStyle }) {
  return (
    <>
      {/* White sticker edge, then a dark ink outline. */}
      <g fill="#ffffff" stroke="#ffffff" strokeWidth={11} strokeLinejoin="round">
        {LAYERS.map((d) => (
          <path key={d} d={d} />
        ))}
        <rect x="41" y="92" width="18" height="18" rx="4" />
        <circle cx="50" cy="14" r="13" />
      </g>
      <rect x="42" y="92" width="16" height="16" rx="3" fill="#7a4b33" stroke={LINE} strokeWidth={2.6} />
      {LAYERS.map((d, index) => (
        <g key={d}>
          <path d={d} fill={tree.body} stroke={LINE} strokeWidth={2.8} strokeLinejoin="round" />
          {tree.snowy ? <path d={SNOW_CAPS[index]} fill="#ffffff" opacity={0.95} /> : null}
        </g>
      ))}
      {/* Hand-drawn shade along the right side of each layer. */}
      <g fill="none" stroke={tree.shade} strokeWidth={4} strokeLinecap="round" opacity={0.9}>
        <path d="M58 32 C61 36 64 39 66 42" />
        <path d="M60 50 C65 56 70 60 74 64" />
        <path d="M62 70 C69 77 76 83 82 88" />
      </g>
      <g stroke={LINE} strokeWidth={1.8}>
        <circle cx="44" cy="40" r="3.6" fill={tree.baubles[0]} />
        <circle cx="58" cy="60" r="4" fill={tree.baubles[1]} />
        <circle cx="38" cy="62" r="3.6" fill={tree.baubles[2]} />
        <circle cx="66" cy="84" r="4" fill={tree.baubles[0]} />
        <circle cx="30" cy="86" r="4" fill={tree.baubles[1]} />
        <circle cx="49" cy="80" r="3.6" fill={tree.baubles[2]} />
      </g>
      <TopperArt kind={tree.topper} color={tree.topperColor} />
    </>
  );
}

export function TreePiece({
  treeId,
  size = 64,
  dim = false,
  title,
}: {
  treeId: string;
  size?: number;
  dim?: boolean;
  title?: string;
}) {
  const tree = treeById(treeId);
  return (
    <svg
      className={`wb-tree${dim ? " is-dim" : ""}`}
      viewBox="0 -2 100 116"
      width={size}
      height={size * 1.16}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <TreeArt tree={tree} />
    </svg>
  );
}
