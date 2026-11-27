"use client";

import { useMemo } from "react";

import { HAZARDS, LANE_COUNT, PRESENTS, PX_PER_SQUARE, pointAt, pointAtPx, ROAD_PX, roadPath, squareToPx, TRACK_LENGTH, VIEW_H, VIEW_W } from "@/lib/winter-board/board";
import { MOVE_MS, type BoardView } from "@/lib/winter-board/logic";
import { treeById } from "@/lib/winter-board/trees";

const LANES = LANE_COUNT;
const LANE_GAP = 44;
/** Host sleighs are drawn this big (the art is 50 wide at size 50). */
const HOST_SLEIGH = 84;
const SLEIGH_LEN = 90;
const ROAD_W = 140;
/** Name tags: full names, one line, sized to the text. */
const TAG_CHAR = 13.4;
const TAG_PAD = 24;
const TAG_H = 28;

export type Placed = {
  id: string;
  name: string;
  tree: string;
  lane: number;
  x: number;
  y: number;
  angle: number;
  flip: boolean;
  spun: boolean;
  labelX: number;
  labelY: number;
  /** Tags follow the road, flipped so they never read upside down. */
  labelRot: number;
  label: string;
};

export function tagWidth(label: string): number {
  return TAG_PAD + label.length * TAG_CHAR;
}

/** Moves a point across the road into a lane. Lane 0 is the driver's left. */
function inLane(x: number, y: number, angle: number, lane: number): { x: number; y: number } {
  const rad = (angle * Math.PI) / 180;
  const off = (lane - (LANES - 1) / 2) * LANE_GAP;
  return { x: x - Math.sin(rad) * off, y: y + Math.cos(rad) * off };
}

/** Where each sleigh is drawn this frame: sliding during the move, then parked. */
export function animatedSquares(view: BoardView, now: number): Map<string, { pos: number; spun: boolean }> {
  const out = new Map<string, { pos: number; spun: boolean }>();
  const r = view.result;
  const t = r ? (now - r.at) / MOVE_MS : 2;
  const easing = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  for (const p of view.players) {
    const move = r && t < 1 && view.phase !== "lobby" ? r.moves.find((m) => m.id === p.id) : undefined;
    if (move && view.phase !== "elf") out.set(p.id, { pos: move.from + (move.to - move.from) * easing(t), spun: false });
    else out.set(p.id, { pos: p.pos, spun: !!(r && r.moves.find((m) => m.id === p.id)?.spun && t < 2.4) });
  }
  return out;
}

/**
 * Draws each sleigh in its own lane. The leader goes first; anyone on the same spot in the same
 * lane queues just behind, so sleighs and names never pile up.
 */
export function layoutSleighs(view: BoardView, squares: Map<string, { pos: number; spun: boolean }>, withLabels = true): Placed[] {
  const order = [...view.players].sort((a, b) => (squares.get(b.id)?.pos ?? 0) - (squares.get(a.id)?.pos ?? 0) || a.name.localeCompare(b.name));
  const laneBack: number[] = Array.from({ length: LANES }, () => Infinity);
  const placed: Placed[] = [];
  for (const p of order) {
    const sq = squares.get(p.id) ?? { pos: p.pos, spun: false };
    const lane = Math.max(0, Math.min(LANES - 1, p.lane ?? 1));
    const label = p.name;
    const labelLen = withLabels ? tagWidth(label) + 8 : 0;
    const px = clearOfItems(Math.min(squareToPx(sq.pos), laneBack[lane] - 6), lane);
    laneBack[lane] = px - SLEIGH_LEN - labelLen;
    const at = pointAtPx(px);
    const pt = inLane(at.x, at.y, at.angle, lane);
    const behind = pointAtPx(px - SLEIGH_LEN / 2 - labelLen / 2 - 4);
    const lp = inLane(behind.x, behind.y, behind.angle, lane);
    const rad = (behind.angle * Math.PI) / 180;
    // On straights the tag rides in the lane behind its sleigh; on the bends it stays upright.
    const steep = Math.abs(Math.sin(rad)) > 0.35;
    const labelRot = steep ? 0 : Math.cos(rad) < -0.01 ? behind.angle + 180 : behind.angle;
    placed.push({
      id: p.id,
      name: p.name,
      tree: p.tree,
      lane,
      x: pt.x,
      y: pt.y,
      angle: at.angle,
      flip: Math.cos((at.angle * Math.PI) / 180) < -0.01,
      spun: sq.spun,
      labelX: lp.x,
      labelY: lp.y,
      labelRot,
      label,
    });
  }
  if (withLabels) untangleTags(placed);
  return placed;
}

/** Where ice, drifts and presents sit in each lane, in road pixels. */
const ITEMS_BY_LANE: number[][] = Array.from({ length: LANES }, (_, lane) =>
  [...HAZARDS.filter((h) => h.lanes.includes(lane as never)).map((h) => squareToPx(h.at)), ...PRESENTS.filter((pr) => pr.lane === lane).map((pr) => squareToPx(pr.at))].sort((a, b) => a - b),
);

/** Parks a sleigh just behind anything in its lane, so it never sits on top of ice, a drift or a present. */
function clearOfItems(px: number, lane: number): number {
  const reach = SLEIGH_LEN / 2 + 20;
  let at = px;
  for (let i = 0; i < 4; i += 1) {
    const hit = ITEMS_BY_LANE[lane]?.find((o) => Math.abs(at - o) < reach);
    if (hit === undefined) break;
    at = hit - reach;
  }
  return at;
}

type Box = { x0: number; y0: number; x1: number; y1: number };

function boxAt(x: number, y: number, w: number, h: number, deg: number): Box {
  const r = (deg * Math.PI) / 180;
  const bw = Math.abs(w * Math.cos(r)) + Math.abs(h * Math.sin(r));
  const bh = Math.abs(w * Math.sin(r)) + Math.abs(h * Math.cos(r));
  return { x0: x - bw / 2, y0: y - bh / 2, x1: x + bw / 2, y1: y + bh / 2 };
}

function hits(a: Box, b: Box): boolean {
  return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
}

/**
 * Makes sure no name tag covers another tag or a sleigh. Each tag tries its spot behind the
 * sleigh first, then just above, below, or beside it (upright), and takes the first clear one.
 */
function untangleTags(placed: Placed[]): void {
  const sleighs = placed.map((p) => boxAt(p.x, p.y, SLEIGH_LEN - 6, 38, p.angle));
  const taken: Box[] = [];
  for (const p of placed) {
    const w = tagWidth(p.label);
    const side = SLEIGH_LEN / 2 + w / 2 + 4;
    const options: { x: number; y: number; rot: number }[] = [
      { x: p.labelX, y: p.labelY, rot: p.labelRot },
      { x: p.x, y: p.y - 36, rot: 0 },
      { x: p.x, y: p.y + 36, rot: 0 },
      { x: p.x - side, y: p.y, rot: 0 },
      { x: p.x + side, y: p.y, rot: 0 },
      { x: p.x, y: p.y - 66, rot: 0 },
      { x: p.x, y: p.y + 66, rot: 0 },
    ];
    const clear = options.find((o) => {
      const b = boxAt(o.x, o.y, w, TAG_H, o.rot);
      const inside = b.x0 >= 4 && b.y0 >= 4 && b.x1 <= VIEW_W - 4 && b.y1 <= VIEW_H - 4;
      return inside && !taken.some((t) => hits(b, t)) && !sleighs.some((s) => hits(b, s));
    });
    const pick = clear ?? options[0];
    p.labelX = pick.x;
    p.labelY = pick.y;
    p.labelRot = pick.rot;
    taken.push(boxAt(pick.x, pick.y, w, TAG_H, pick.rot));
  }
}

/** The same sleigh seen from above, for the tall player view where the road runs up the screen. Points along +x. */
export function SleighTop({ treeId, size = 40 }: { treeId: string; size?: number }) {
  const style = treeById(treeId);
  const s = size / 50;
  return (
    <g transform={`scale(${s})`}>
      {/* Two runners, each curling up at the front */}
      <path d="M-24 -14 L16 -14 C24 -14 26 -8 21 -6 M-24 14 L16 14 C24 14 26 8 21 6" fill="none" stroke="#0a1f4a" strokeWidth="6.5" strokeLinecap="round" />
      <path d="M-24 -14 L16 -14 C24 -14 26 -8 21 -6 M-24 14 L16 14 C24 14 26 8 21 6" fill="none" stroke="#e8f2ff" strokeWidth="3" strokeLinecap="round" />
      {/* Body with a rounded nose, and the high seat back at the rear */}
      <path d="M-22 -10 L8 -10 C18 -10 20 10 8 10 L-22 10 Z" fill={style.body} stroke="#0a1f4a" strokeWidth="3" strokeLinejoin="round" />
      <rect x="-22" y="-10" width="9" height="20" rx="3" fill={style.shade} stroke="#0a1f4a" strokeWidth="2.5" />
      <path d="M-6 -5 L6 -5" stroke="#ffffff" strokeOpacity=".7" strokeWidth="2.5" strokeLinecap="round" />
    </g>
  );
}

/** A chunky sleigh in the racer's color: thick runner with a big front curl, high back, no yellow. */
export function SleighArt({ treeId, size = 50 }: { treeId: string; size?: number }) {
  const style = treeById(treeId);
  const s = size / 50;
  return (
    <g transform={`scale(${s})`}>
      {/* Runner and its curl */}
      <path d="M-25 11 L17 11 C25 11 28 5 25 0 C23 -3 19 -1 21 3" fill="none" stroke="#0a1f4a" strokeWidth="6.5" strokeLinecap="round" />
      <path d="M-25 11 L17 11 C25 11 28 5 25 0 C23 -3 19 -1 21 3" fill="none" stroke="#e8f2ff" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M-15 11 L-15 5 M9 11 L9 5" stroke="#0a1f4a" strokeWidth="3.5" strokeLinecap="round" />
      {/* Body with a high back */}
      <path d="M-23 6 L-25 -12 C-25 -15 -21 -16 -19 -13 L-15 -6 L12 -6 C19 -6 22 -1 19 6 Z" fill={style.body} stroke="#0a1f4a" strokeWidth="3" strokeLinejoin="round" />
      <path d="M-20 1 L15 1" stroke={style.shade} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M-21 -9 L-19 -3" stroke="#ffffff" strokeOpacity=".7" strokeWidth="2.5" strokeLinecap="round" />
    </g>
  );
}

/** Host picture: the road plus a strip of North Pole scenery on each side (the board itself stays the same size). */
const SIDE_L = 200;
const SIDE_R = 210;

function Pine({ x, y, s = 1, lit = false }: { x: number; y: number; s?: number; lit?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-4" y="30" width="8" height="10" fill="#4a2c1d" />
      <path d="M0 -40 L18 -12 L9 -12 L26 12 L14 12 L32 32 L-32 32 L-14 12 L-26 12 L-9 -12 L-18 -12 Z" fill="#17694a" stroke="#0a3d2b" strokeWidth="2" strokeLinejoin="round" />
      <path d="M0 -40 L9 -26 L-9 -26 Z M-18 -12 L-9 -12 L-4 -7 L4 -9 L9 -12 L18 -12 L12 -6 L-12 -6 Z M-26 12 L-14 12 L-6 17 L6 15 L14 12 L26 12 L19 18 L-19 18 Z" fill="#eef6ff" />
      {lit ? (
        <g className="wb-tree-lights">
          <circle cx="-8" cy="-4" r="3" fill="#ff3b5c" />
          <circle cx="9" cy="2" r="3" fill="#4aa8ff" />
          <circle cx="-14" cy="24" r="3" fill="#ffffff" />
          <circle cx="4" cy="22" r="3" fill="#36e08a" />
          <circle cx="18" cy="26" r="3" fill="#ff3b5c" />
        </g>
      ) : null}
    </g>
  );
}

function Gingerbread({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-30" y="-6" width="60" height="42" fill="#9a5a32" stroke="#4a2814" strokeWidth="3" />
      <path d="M-38 -4 L0 -38 L38 -4 Z" fill="#7a4424" stroke="#4a2814" strokeWidth="3" strokeLinejoin="round" />
      <path d="M-38 -4 L0 -38 L38 -4" fill="none" stroke="#ffffff" strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M-30 -2 q5 7 10 0 q5 7 10 0 q5 7 10 0 q5 7 10 0 q5 7 10 0 q5 7 10 0" fill="none" stroke="#ffffff" strokeWidth="3" />
      <rect x="-8" y="12" width="16" height="24" rx="8" fill="#e0103a" stroke="#ffffff" strokeWidth="2" />
      <rect x="-24" y="8" width="11" height="11" fill="#bfe8ff" stroke="#ffffff" strokeWidth="2" />
      <rect x="13" y="8" width="11" height="11" fill="#bfe8ff" stroke="#ffffff" strokeWidth="2" />
      <circle cx="-14" cy="-14" r="3.5" fill="#e0103a" />
      <circle cx="0" cy="-22" r="3.5" fill="#36e08a" />
      <circle cx="14" cy="-14" r="3.5" fill="#4aa8ff" />
    </g>
  );
}

function CandyCane({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  const d = "M0 40 L0 -22 A12 12 0 0 1 24 -22";
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d={d} fill="none" stroke="#ffffff" strokeWidth="9" strokeLinecap="round" />
      <path d={d} fill="none" stroke="#e0103a" strokeWidth="9" strokeDasharray="7 7" />
    </g>
  );
}

function Reindeer({ x, y, s = 1, flip = false, rudolph = false }: { x: number; y: number; s?: number; flip?: boolean; rudolph?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <path d="M-26 -4 C-26 -16 14 -18 18 -6 L22 -20 L34 -24 L38 -16 L28 -12 L24 4 C20 10 -20 12 -26 -4 Z" fill="#8a5a3a" stroke="#3d2414" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M-20 4 L-22 24 M-10 6 L-9 24 M8 6 L7 24 M16 4 L18 24" stroke="#3d2414" strokeWidth="5" strokeLinecap="round" />
      <path d="M28 -22 L24 -38 M24 -38 L18 -44 M24 -38 L30 -46 M32 -22 L36 -36 M36 -36 L32 -44 M36 -36 L44 -40" stroke="#d9c3a5" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M-14 -10 C-4 -14 8 -14 14 -8" stroke="#e0103a" strokeWidth="4" fill="none" />
      <circle cx="40" cy="-17" r={rudolph ? 5 : 3} fill={rudolph ? "#ff2e4d" : "#3d2414"} className={rudolph ? "wb-nose" : undefined} />
    </g>
  );
}

function Workshop({ x, y }: { x: number; y: number }) {
  const bulbs = ["#ff3b5c", "#36e08a", "#4aa8ff", "#ffffff"];
  return (
    <g transform={`translate(${x} ${y}) scale(1.1)`} className="wb-workshop">
      <ellipse cx="0" cy="96" rx="130" ry="22" fill="#cfe7ff" opacity=".35" />
      <rect x="62" y="-74" width="22" height="40" fill="#7a2030" stroke="#2a0a12" strokeWidth="3" />
      <rect x="58" y="-80" width="30" height="10" fill="#ffffff" />
      <circle cx="74" cy="-96" r="9" fill="#dce9f7" opacity=".7" className="wb-smoke" />
      <circle cx="86" cy="-116" r="12" fill="#dce9f7" opacity=".5" className="wb-smoke wb-smoke-2" />
      <rect x="-96" y="-10" width="192" height="104" fill="#a3172f" stroke="#2a0a12" strokeWidth="4" />
      <path d="M-116 -6 L0 -86 L116 -6 Z" fill="#1d5c45" stroke="#0a2a1f" strokeWidth="4" strokeLinejoin="round" />
      <path d="M-116 -6 L0 -86 L116 -6 L104 2 L0 -70 L-104 2 Z" fill="#ffffff" />
      {Array.from({ length: 13 }, (_, i) => {
        const t = i / 12;
        const bx = -112 + t * 224;
        const by = -4 - (1 - Math.abs(t - 0.5) * 2) * 80 + 6;
        return <circle key={i} cx={bx} cy={by} r="6" fill={bulbs[i % 4]} className={`wb-bulb wb-bulb-${i % 4}`} />;
      })}
      {[-66, 66].map((wx) => (
        <g key={wx}>
          <rect x={wx - 22} y="16" width="44" height="34" fill="#cdeeff" stroke="#ffffff" strokeWidth="4" className="wb-window" />
          <path d={`M${wx} 16 V50 M${wx - 22} 33 H${wx + 22}`} stroke="#a3172f" strokeWidth="3" />
        </g>
      ))}
      <rect x="-24" y="30" width="48" height="64" rx="22" fill="#1d5c45" stroke="#ffffff" strokeWidth="4" />
      <circle cx="0" cy="18" r="13" fill="none" stroke="#36e08a" strokeWidth="6" />
      <circle cx="0" cy="7" r="3.5" fill="#e0103a" />
      <rect x="-92" y="-40" width="184" height="28" rx="6" fill="#0a1f4a" stroke="#ffffff" strokeWidth="3" />
      <text x="0" y="-18" className="wb-workshop-word">SANTA&apos;S WORKSHOP</text>
    </g>
  );
}

function Scenery({ wide }: { wide: boolean }) {
  // Low pines in the thin band above the top row, dim so names placed above a sleigh still read.
  const top = [260, 420, 600, 760, 930, 1080].map((x, i) => ({ x, s: 0.5 + (i % 3) * 0.06 }));
  return (
    <g aria-hidden="true">
      <g className="wb-scenery">
        {top.map((t, i) => (
          <Pine key={i} x={t.x} y={32} s={t.s} />
        ))}
      </g>
      {wide ? (
        <g className="wb-scenery-side">
          {/* Left: the gingerbread village. */}
          <Pine x={-140} y={70} s={1.5} lit />
          <Gingerbread x={-100} y={215} s={1.6} />
          <Reindeer x={-110} y={360} s={1.7} />
          <CandyCane x={-60} y={455} s={1.3} />
          <Pine x={-140} y={500} s={1.4} lit />
          <Gingerbread x={-90} y={655} s={1.4} />
          <CandyCane x={-175} y={760} s={1.3} />
          <Pine x={-60} y={800} s={1.1} />
          {/* Right: Santa's workshop at the finish, then the reindeer paddock. */}
          <Workshop x={1680} y={122} />
          <Reindeer x={1690} y={350} s={1.7} flip rudolph />
          <CandyCane x={1625} y={575} s={1.1} />
          <Pine x={1730} y={500} s={1.4} lit />
          <Gingerbread x={1680} y={655} s={1.4} />
          <Pine x={1770} y={790} s={1.2} lit />
          <CandyCane x={1600} y={770} s={1.3} />
        </g>
      ) : null}
    </g>
  );
}

/** String lights along both edges of the road: four colours, twinkling in turn. */
function RoadLights() {
  const d = useMemo(() => {
    const side = (off: number) => {
      const pts: string[] = [];
      for (let px = 0; px <= ROAD_PX; px += 6) {
        const p = pointAtPx(px);
        const a = (p.angle * Math.PI) / 180;
        pts.push(`${(p.x - Math.sin(a) * off).toFixed(1)} ${(p.y + Math.cos(a) * off).toFixed(1)}`);
      }
      return `M${pts.join(" L")}`;
    };
    const off = ROAD_W / 2 + 2;
    return `${side(off)} ${side(-off)}`;
  }, []);
  const gap = 38;
  return (
    <g className="wb-lights" aria-hidden="true">
      {["#ff3b5c", "#36e08a", "#4aa8ff", "#ffffff"].map((c, i) => (
        <g key={c} className={`wb-bulb wb-bulb-${i}`}>
          <path d={d} fill="none" stroke={c} strokeOpacity=".35" strokeWidth="28" strokeLinecap="round" strokeDasharray={`0 ${gap * 4}`} strokeDashoffset={-i * gap} />
          <path d={d} fill="none" stroke={c} strokeWidth="13" strokeLinecap="round" strokeDasharray={`0 ${gap * 4}`} strokeDashoffset={-i * gap} />
        </g>
      ))}
    </g>
  );
}

/** A shiny ice patch or a white snowdrift, sized to sit inside one lane. */
export function Hazard({ kind, x, y }: { kind: "ice" | "drift"; x: number; y: number }) {
  if (kind === "ice") {
    return (
      <g transform={`translate(${x} ${y})`} className="wb-ice">
        <path d="M-21 -3 C-22 -12 -10 -16 -2 -13 C6 -17 20 -13 21 -4 C24 4 16 14 4 13 C-6 16 -20 11 -21 -3 Z" fill="#9fe3fb" stroke="#1f7fb8" strokeWidth="3" />
        <path d="M-12 -6 L-4 -9 M-9 0 L5 -6 M2 6 L12 1" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
      </g>
    );
  }
  return (
    <g transform={`translate(${x} ${y})`} className="wb-drift">
      <path d="M-22 12 C-24 2 -16 -6 -9 -5 C-6 -14 6 -15 10 -7 C17 -9 24 0 22 12 Z" fill="#ffffff" stroke="#3f6fae" strokeWidth="3" strokeLinejoin="round" />
      <path d="M-12 6 C-8 1 -3 1 0 5 M4 4 C8 0 12 0 15 5" fill="none" stroke="#9cbbe3" strokeWidth="2.5" strokeLinecap="round" />
    </g>
  );
}

export function Present({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} className="wb-present">
      <rect x="-12" y="-10" width="24" height="21" rx="3" fill="#e0103a" stroke="#0a1f4a" strokeWidth="2.5" />
      <rect x="-2.5" y="-10" width="5" height="21" fill="#1f8a4c" />
      <rect x="-12" y="-2" width="24" height="5" fill="#1f8a4c" />
      <path d="M0 -10 C-9 -20 -12 -11 0 -10 C9 -20 12 -11 0 -10" fill="#1f8a4c" stroke="#0a1f4a" strokeWidth="2" />
    </g>
  );
}

export function Coal({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} className="wb-coal">
      <path d="M-14 6 C-16 -6 -6 -12 2 -10 C12 -12 16 -2 13 6 C10 12 -10 12 -14 6 Z" fill="#26232e" stroke="#0a0a10" strokeWidth="2.5" />
      <path d="M-5 -5 L1 -7" stroke="#6d6a78" strokeWidth="2.5" strokeLinecap="round" />
    </g>
  );
}

/** A line across the road at a square, perpendicular to the road. */
function Across({ square, children }: { square: number; children: (x: number, y: number, rot: number) => React.ReactNode }) {
  const p = pointAt(square);
  return <>{children(p.x, p.y, p.angle)}</>;
}

/**
 * The whole race on one picture. `focus` zooms onto the player's own sleigh and turns the road so
 * they always drive up the screen: left and right on the phone are left and right lanes.
 */
export function TrackSvg({
  view,
  now,
  meId,
  focus,
  spotlightId,
  targets,
  onTarget,
  className = "",
}: {
  view: BoardView;
  now: number;
  meId?: string | null;
  focus?: boolean;
  spotlightId?: string | null;
  /** Sleighs that can be tapped right now (aiming a snowball, voting for the elf). */
  targets?: readonly string[];
  onTarget?: (id: string) => void;
  className?: string;
}) {
  const road = useMemo(() => roadPath(), []);
  const squares = animatedSquares(view, now);
  const placed = layoutSleighs(view, squares, !focus);
  const byId = new Map(placed.map((p) => [p.id, p]));
  const mine = meId ? byId.get(meId) : undefined;
  const turned = !!(focus && mine);
  let viewBox = focus ? `0 0 ${VIEW_W} ${VIEW_H}` : `${-SIDE_L} 0 ${VIEW_W + SIDE_L + SIDE_R} ${VIEW_H}`;
  let turn: string | undefined;
  if (turned && mine) {
    // A tall, narrow window: the road runs straight up and fills it edge to edge.
    const w = ROAD_W + 20;
    const h = Math.round(w * (5 / 3));
    // Me in the lower part of the picture, so most of the view is the road ahead.
    viewBox = `${(mine.x - w / 2).toFixed(1)} ${(mine.y - h * 0.74).toFixed(1)} ${w} ${h}`;
    turn = `rotate(${(-mine.angle - 90).toFixed(2)} ${mine.x.toFixed(1)} ${mine.y.toFixed(1)})`;
  }
  const tappable = new Set(targets ?? []);
  // Mine last, so the YOU ring is never hidden behind another sleigh.
  const drawOrder = [...placed].sort((a, b) => Number(a.id === meId) - Number(b.id === meId));
  const flying = view.throws.filter((t) => !t.settled && now < t.until);
  return (
    <svg className={`wb-track ${className}`} viewBox={viewBox} role="img" aria-label="The Sleigh Kart track">
      <g transform={turn}>
      <Scenery wide={!focus} />
      <path d={road} className="wb-road-edge" fill="none" strokeWidth={ROAD_W + 10} strokeLinejoin="round" />
      <path d={road} className="wb-road" fill="none" strokeWidth={ROAD_W} strokeLinejoin="round" />
      {/* Two dashed lane lines: a wide dashed stroke with the road painted back over its middle. */}
      <path d={road} className="wb-road-mid" fill="none" strokeWidth={LANE_GAP + 4} strokeDasharray="18 22" />
      <path d={road} className="wb-road" fill="none" strokeWidth={LANE_GAP - 4} strokeLinejoin="round" />
      <RoadLights />
      <Across square={0}>
        {(x, y) => (
          <g>
            <rect x={x - 4} y={y - ROAD_W / 2} width="8" height={ROAD_W} fill="#e0103a" />
            {/* The starting arch seen from above: candy-striped posts at both edges and a lit garland across. */}
            <path d={`M${x + 14} ${y - ROAD_W / 2 - 6} Q${x + 30} ${y} ${x + 14} ${y + ROAD_W / 2 + 6}`} fill="none" stroke="#1d7a52" strokeWidth="7" opacity=".85" />
            {[-0.38, -0.13, 0.13, 0.38].map((t, i) => (
              <circle key={i} cx={x + 14 + 15 * (1 - (2 * t) ** 2)} cy={y + t * (ROAD_W + 12)} r="5" fill={["#ff3b5c", "#ffffff", "#4aa8ff", "#36e08a"][i]} className={`wb-bulb wb-bulb-${i}`} />
            ))}
            {[-1, 1].map((sd) => (
              <g key={sd}>
                <circle cx={x + 14} cy={y + sd * (ROAD_W / 2 + 5)} r="9" fill="#ffffff" stroke="#e0103a" strokeWidth="6" strokeDasharray="6 5" />
                <circle cx={x + 14} cy={y + sd * (ROAD_W / 2 + 5)} r="3.5" fill="#e0103a" />
              </g>
            ))}
            {!turned ? (
              <text className="wb-track-word" x={x} y={y + ROAD_W / 2 + 34}>
                START
              </text>
            ) : null}
          </g>
        )}
      </Across>
      {HAZARDS.flatMap((h) => {
        const p = pointAt(h.at);
        return h.lanes.map((lane) => {
          const q = inLane(p.x, p.y, p.angle, lane);
          return <Hazard key={`${h.at}-${lane}`} kind={h.kind} x={q.x} y={q.y} />;
        });
      })}
      {PRESENTS.map((pr) => {
        const p = pointAt(pr.at);
        const q = inLane(p.x, p.y, p.angle, pr.lane);
        return <Present key={`p${pr.at}`} x={q.x} y={q.y} />;
      })}
      {view.coal.map((c) => {
        const p = pointAt(c.at);
        const q = inLane(p.x, p.y, p.angle, c.lane);
        return <Coal key={`c${c.at}-${c.lane}`} x={q.x} y={q.y} />;
      })}
      <Across square={TRACK_LENGTH}>
        {(x, y) => (
          <g className="wb-pole">
            {Array.from({ length: 11 }, (_, i) => (
              <rect key={i} x={x - 6 + (i % 2) * 6} y={y - ROAD_W / 2 + i * (ROAD_W / 11)} width="6" height={ROAD_W / 11} fill={i % 2 ? "#ffffff" : "#0a1f4a"} />
            ))}
            <rect x={x + 8} y={y - ROAD_W / 2 - 112} width="16" height="112" fill="#ffffff" stroke="#0a1f4a" strokeWidth="3" />
            {[0, 1, 2, 3].map((i) => (
              <path key={i} d={`M${x + 8} ${y - ROAD_W / 2 - 100 + i * 28} l16 -12 v10 l-16 12 Z`} fill="#e0103a" />
            ))}
            <circle cx={x + 16} cy={y - ROAD_W / 2 - 118} r="10" fill="#ffffff" stroke="#0a1f4a" strokeWidth="3" />
            {!turned ? (
              <text className="wb-track-word wb-pole-word" x={x - 70} y={y - ROAD_W / 2 - 30}>
                NORTH POLE
              </text>
            ) : null}
          </g>
        )}
      </Across>
      {drawOrder.map((p) => {
        const isMe = p.id === meId;
        const lit = spotlightId === p.id;
        const canTap = tappable.has(p.id) && !!onTarget;
        return (
          <g
            key={p.id}
            className={`wb-racer${isMe ? " is-me" : ""}${lit ? " is-lit" : ""}${canTap ? " is-target" : ""}`}
            onClick={canTap ? () => onTarget?.(p.id) : undefined}
          >
            {!turned ? (
              <g className="wb-tag" transform={`translate(${p.labelX.toFixed(1)} ${p.labelY.toFixed(1)}) rotate(${p.labelRot.toFixed(1)})`}>
                <rect x={-tagWidth(p.label) / 2} y={-TAG_H / 2} width={tagWidth(p.label)} height={TAG_H} rx={TAG_H / 2} className="wb-tag-bg" />
                <text className="wb-tag-text" y="8">
                  {p.label}
                </text>
              </g>
            ) : null}
            <g transform={`translate(${p.x} ${p.y})`}>
              {canTap ? <circle r={turned ? 26 : 40} className="wb-target-ring" /> : null}
              {lit ? <circle r={turned ? 30 : 46} className="wb-spot" /> : null}
              {isMe ? <circle r={turned ? 24 : 38} className="wb-you-ring" /> : null}
              <g className={p.spun ? "wb-spin" : undefined}>
                <g transform={turned ? `rotate(${p.angle.toFixed(2)})` : p.flip ? "scale(-1 1)" : undefined}>
                  {turned ? <SleighTop treeId={p.tree} size={40} /> : <SleighArt treeId={p.tree} size={HOST_SLEIGH} />}
                </g>
              </g>
            </g>
            {isMe && !turned ? (
              <text className="wb-you" x={p.x} y={p.y - 44}>
                YOU
              </text>
            ) : null}
          </g>
        );
      })}
      {flying.map((t) => {
        const from = byId.get(t.from.id);
        const to = byId.get(t.to.id);
        if (!from || !to) return null;
        const k = Math.min(1, Math.max(0, (now - t.at) / (t.until - t.at)));
        const x = from.x + (to.x - from.x) * k;
        const y = from.y + (to.y - from.y) * k - Math.sin(k * Math.PI) * 60;
        return (
          <g key={`t${t.id}`} className="wb-throw">
            <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} className="wb-throw-path" />
            <circle cx={x} cy={y} r="11" className="wb-snowball" />
          </g>
        );
      })}
      </g>
    </svg>
  );
}

export { PX_PER_SQUARE };
