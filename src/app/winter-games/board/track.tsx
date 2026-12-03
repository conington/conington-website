"use client";

import { memo, useId, useMemo } from "react";

import { BOTTOM, displaySquare, FORKS, HAZARDS, LANE_COUNT, LEFT, PRESENTS, SNOWBALLS, TRAPS, rowSquares, PX_PER_SQUARE, pointAt, pointAtPx, RIGHT, ROAD_PX, ROW_GAP, ROWS, squareToPx, TOP, TRACK_LENGTH, VIEW_H, VIEW_W, ZONE_PX, ZONES, type ZoneId } from "@/lib/winter-board/board";
import { HOP_MS, MOVE_MS, REVEAL_MS, showMsFor, type BoardView } from "@/lib/winter-board/logic";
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
  /** Sliding this frame, so it throws up a snow spray. */
  moving: boolean;
  /** Sliding on a boost, so it leaves a streak. */
  boosted: boolean;
};

type Sq = { pos: number; spun: boolean; moving?: boolean; boosted?: boolean };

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
export function animatedSquares(view: BoardView, now: number): Map<string, Sq> {
  const out = new Map<string, Sq>();
  const r = view.result;
  const t = r ? (now - r.at) / MOVE_MS : 2;
  const easing = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  const spots = view.spots ?? [];
  for (const p of view.players) {
    const move = r && t < 1 && view.phase !== "lobby" ? r.moves.find((m) => m.id === p.id) : undefined;
    // A sleigh moved by a spotlight card waits for its card, then hops (same moment on every screen).
    const spot = spots.find((s) => now < s.at + HOP_MS && s.moves?.some((m) => m.id === p.id));
    const hop = spot?.moves?.find((m) => m.id === p.id);
    if (spot && hop && view.phase !== "lobby") {
      if (now < spot.at) {
        if (move && move.to === hop.from) out.set(p.id, { pos: move.from + (move.to - move.from) * easing(t), spun: false, moving: t < 0.85 && move.to - move.from > 0.5, boosted: false });
        else out.set(p.id, { pos: hop.from, spun: false });
      } else {
        const k = (now - spot.at) / HOP_MS;
        out.set(p.id, { pos: hop.from + (hop.to - hop.from) * easing(k), spun: false, moving: k < 0.85, boosted: hop.to > hop.from && k < 0.95 });
      }
      continue;
    }
    if (move && view.phase !== "elf") out.set(p.id, { pos: move.from + (move.to - move.from) * easing(t), spun: false, moving: t < 0.85 && move.to - move.from > 0.5, boosted: !!move.boosted && t < 0.95 });
    else out.set(p.id, { pos: p.pos, spun: !!(r && r.moves.find((m) => m.id === p.id)?.spun && t < 2.4) });
  }
  return out;
}

/**
 * Draws each sleigh in its own lane. The leader goes first; anyone on the same spot in the same
 * lane queues just behind, so sleighs and names never pile up.
 */
export function layoutSleighs(view: BoardView, squares: Map<string, Sq>, withLabels = true): Placed[] {
  const order = [...view.players].sort((a, b) => (squares.get(b.id)?.pos ?? 0) - (squares.get(a.id)?.pos ?? 0) || a.name.localeCompare(b.name));
  const laneBack: number[] = Array.from({ length: LANES }, () => Infinity);
  const placed: Placed[] = [];
  for (const p of order) {
    const sq: Sq = squares.get(p.id) ?? { pos: p.pos, spun: false };
    const lane = Math.max(0, Math.min(LANES - 1, p.lane ?? 1));
    const label = p.name;
    const labelLen = withLabels ? tagWidth(label) + 8 : 0;
    const px = clearOfItems(Math.min(squareToPx(displaySquare(sq.pos)), laneBack[lane] - 6), lane);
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
      moving: !!sq.moving,
      boosted: !!sq.boosted,
    });
  }
  if (withLabels) untangleTags(placed);
  return placed;
}

/** Hazards are drawn big, so a sleigh parks farther back from one than from a present. */
const HAZARD_SCALE = 2;
/** Presents, traps, coal, and snowballs: clearly bigger than the old 1:1 art. */
const SPACE_ICON_SCALE = 1.5;
const HAZARD_REACH = SLEIGH_LEN / 2 + 22 * HAZARD_SCALE + 4;
const PRESENT_REACH = SLEIGH_LEN / 2 + 20;

/** Where ice, drifts and presents sit in each lane, in road pixels. */
const ITEMS_BY_LANE: { px: number; reach: number }[][] = Array.from({ length: LANES }, (_, lane) =>
  [
    ...HAZARDS.filter((h) => h.lanes.includes(lane as never)).map((h) => ({ px: squareToPx(h.at), reach: HAZARD_REACH })),
    ...PRESENTS.filter((pr) => pr.lane === lane).map((pr) => ({ px: squareToPx(pr.at), reach: PRESENT_REACH })),
  ].sort((a, b) => a.px - b.px),
);

/** Parks a sleigh just behind anything in its lane, so it never sits on top of ice, a drift or a present. */
function clearOfItems(px: number, lane: number): number {
  let at = px;
  for (let i = 0; i < 6; i += 1) {
    const hit = ITEMS_BY_LANE[lane]?.find((o) => Math.abs(at - o.px) < o.reach);
    if (hit === undefined) break;
    at = hit.px - hit.reach;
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
      <path d="M-26 -4 C-26 -16 14 -18 18 -6 L22 -20 L34 -24 L38 -16 L28 -12 L24 4 C20 10 -20 12 -26 -4 Z" fill="#7f95bd" stroke="#16264d" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M-20 4 L-22 24 M-10 6 L-9 24 M8 6 L7 24 M16 4 L18 24" stroke="#16264d" strokeWidth="5" strokeLinecap="round" />
      <path d="M28 -22 L24 -38 M24 -38 L18 -44 M24 -38 L30 -46 M32 -22 L36 -36 M36 -36 L32 -44 M36 -36 L44 -40" stroke="#dbe6f7" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M-14 -10 C-4 -14 8 -14 14 -8" stroke="#e0103a" strokeWidth="4" fill="none" />
      <circle cx="40" cy="-17" r={rudolph ? 5 : 3} fill={rudolph ? "#ff2e4d" : "#16264d"} />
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
      <circle cx="74" cy="-96" r="9" fill="#dce9f7" opacity=".7" />
      <circle cx="86" cy="-116" r="12" fill="#dce9f7" opacity=".5" />
      <rect x="-96" y="-10" width="192" height="104" fill="#a3172f" stroke="#2a0a12" strokeWidth="4" />
      <path d="M-116 -6 L0 -86 L116 -6 Z" fill="#1d5c45" stroke="#0a2a1f" strokeWidth="4" strokeLinejoin="round" />
      <path d="M-116 -6 L0 -86 L116 -6 L104 2 L0 -70 L-104 2 Z" fill="#ffffff" />
      {Array.from({ length: 13 }, (_, i) => {
        const t = i / 12;
        const bx = -112 + t * 224;
        const by = -4 - (1 - Math.abs(t - 0.5) * 2) * 80 + 6;
        return <circle key={i} cx={bx} cy={by} r="6" fill={bulbs[i % 4]} />;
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

/** Old scenery heights were laid out for a 155px row gap starting at 150; this keeps each piece beside the same row. */
const sy = (y: number) => TOP + (y - 150) * (ROW_GAP / 155);

function Snowman({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <circle cy="20" r="18" fill="#ffffff" stroke="#3f6fae" strokeWidth="3" />
      <circle cy="-8" r="13" fill="#ffffff" stroke="#3f6fae" strokeWidth="3" />
      <circle cy="-28" r="10" fill="#ffffff" stroke="#3f6fae" strokeWidth="3" />
      <rect x="-11" y="-46" width="22" height="9" fill="#0a1f4a" />
      <rect x="-15" y="-38" width="30" height="4" fill="#0a1f4a" />
      <path d="M-11 -18 L11 -18" stroke="#e0103a" strokeWidth="5" strokeLinecap="round" />
      <path d="M0 -27 L12 -25 L0 -23 Z" fill="#f0502a" />
      <circle cx="-4" cy="-31" r="1.8" fill="#0a1f4a" />
      <circle cx="4" cy="-31" r="1.8" fill="#0a1f4a" />
    </g>
  );
}

function Scenery({ wide }: { wide: boolean }) {
  if (!wide) return null;
  return (
    <g aria-hidden="true" className="wb-scenery-side">
      {/* Left: the gingerbread village. */}
      <Pine x={-140} y={sy(90)} s={1.5} lit />
      <Gingerbread x={-100} y={sy(215)} s={1.6} />
      <Reindeer x={-110} y={sy(360)} s={1.7} />
      <CandyCane x={-60} y={sy(455)} s={1.3} />
      <Pine x={-140} y={sy(500)} s={1.4} lit />
      <Gingerbread x={-90} y={sy(655)} s={1.4} />
      <CandyCane x={-175} y={sy(760)} s={1.3} />
      <Pine x={-60} y={sy(800)} s={1.1} />
      {/* Right: Santa's workshop at the finish, then the reindeer paddock. */}
      <Workshop x={1680} y={sy(122)} />
      <Reindeer x={1690} y={sy(350)} s={1.7} flip rudolph />
      <CandyCane x={1625} y={sy(575)} s={1.1} />
      <Pine x={1730} y={sy(500)} s={1.4} lit />
      <Gingerbread x={1680} y={sy(655)} s={1.4} />
      <Pine x={1770} y={sy(790)} s={1.2} lit />
      <CandyCane x={1600} y={sy(770)} s={1.3} />
    </g>
  );
}

/** What each zone's road looks like. No yellow anywhere. */
const ZONE_LOOK: Record<ZoneId, { road: string; edge: string; mid: string; sign: string }> = {
  village: { road: "#9c6244", edge: "#4a2414", mid: "#fff1ea", sign: "#ffb3d1" },
  lake: { road: "#86dbe0", edge: "#0f6f7c", mid: "#e6fdff", sign: "#8ff0f0" },
  forest: { road: "#ffffff", edge: "#c8102e", mid: "#7d0c1f", sign: "#ff8fa3" },
  aurora: { road: "#ddd9ff", edge: "#3b2f86", mid: "#aaa2ea", sign: "#8dffc8" },
};

function segPath(from: number, to: number): string {
  const pts: string[] = [];
  for (let px = from; px < to; px += 6) {
    const p = pointAtPx(px);
    pts.push(`${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
  }
  const end = pointAtPx(to);
  pts.push(`${end.x.toFixed(1)} ${end.y.toFixed(1)}`);
  return `M${pts.join(" L")}`;
}

/** A point on the road, moved along it by `along` and across it by `across` pixels. */
function roadOffset(px: number, along: number, across: number): { x: number; y: number } {
  const p = pointAtPx(px);
  const a = (p.angle * Math.PI) / 180;
  return { x: p.x + Math.cos(a) * along - Math.sin(a) * across, y: p.y + Math.sin(a) * along + Math.cos(a) * across };
}

/** The road, painted zone by zone: gingerbread village, the frozen lake, the candy cane forest and the aurora run. */
function ZoneRoads() {
  const segs = useMemo(() => ZONE_PX.map((z) => ({ ...z, d: segPath(z.from, z.to) })), []);
  const cracks = useMemo(() => {
    const lake = ZONE_PX.find((z) => z.id === "lake")!;
    const out: string[] = [];
    const shape: [number, number][] = [[-30, 0], [-12, -8], [4, 5], [18, -4], [34, 3]];
    for (let k = 0, px = lake.from + 70; px < lake.to - 50; k += 1, px += 104) {
      const off = ((k * 37) % 92) - 46;
      out.push(`M${shape.map(([al, ac]) => { const q = roadOffset(px, al, ac + off); return `${q.x.toFixed(1)} ${q.y.toFixed(1)}`; }).join(" L")}`);
    }
    return out.join(" ");
  }, []);
  const aurora = segs.find((z) => z.id === "aurora")!;
  const forest = segs.find((z) => z.id === "forest")!;
  return (
    <g aria-hidden="true">
      <g>
        <path d={aurora.d} fill="none" stroke="#ff6ad5" strokeOpacity=".22" strokeWidth={ROAD_W + 64} strokeLinecap="round" strokeLinejoin="round" />
        <path d={aurora.d} fill="none" stroke="#3dffb0" strokeOpacity=".32" strokeWidth={ROAD_W + 36} strokeLinecap="round" strokeLinejoin="round" />
      </g>
      {segs.map((z) => (
        <path key={`e${z.id}`} d={z.d} fill="none" stroke={ZONE_LOOK[z.id].edge} strokeWidth={ROAD_W + (z.id === "forest" ? 18 : 10)} strokeLinejoin="round" />
      ))}
      {/* Candy-cane stripes along the forest edge. */}
      <path d={forest.d} fill="none" stroke="#ffffff" strokeWidth={ROAD_W + 18} strokeDasharray="16 16" />
      {segs.map((z) => (
        <path key={`r${z.id}`} d={z.d} fill="none" stroke={ZONE_LOOK[z.id].road} strokeWidth={ROAD_W} strokeLinejoin="round" />
      ))}
      <path d={cracks} fill="none" stroke="#ffffff" strokeOpacity=".75" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {/* Two dashed lane lines: a wide dashed stroke with the road painted back over its middle. */}
      {segs.map((z) => (
        <path key={`m${z.id}`} d={z.d} fill="none" stroke={ZONE_LOOK[z.id].mid} strokeWidth={LANE_GAP + 4} strokeDasharray="18 22" />
      ))}
      {segs.map((z) => (
        <path key={`i${z.id}`} d={z.d} fill="none" stroke={ZONE_LOOK[z.id].road} strokeWidth={LANE_GAP - 4} strokeLinejoin="round" />
      ))}
      {/* Red-and-white candy-cane stripes across the forest road, so it never reads as plain white. */}
      <path d={forest.d} fill="none" stroke="#d8213a" strokeOpacity=".9" strokeWidth={ROAD_W} strokeDasharray="22 22" />
    </g>
  );
}

/** The middle of the gap between row `g` and the row above it. */
const gapY = (g: number) => BOTTOM - g * ROW_GAP - ROW_GAP / 2;

/** Each zone's sign sits in the gap at the end of the road where the zone begins. */
const SIGNS: { id: ZoneId; gap: number; x: number }[] = [
  { id: "village", gap: 0, x: LEFT + 260 },
  // Leave room at the ends of these gaps for the horizontal SHORTCUT / ICE BRIDGE plaques.
  { id: "lake", gap: 1, x: LEFT + 520 },
  { id: "forest", gap: 2, x: RIGHT - 520 },
  { id: "aurora", gap: 3, x: LEFT + 520 },
];

/** Horizontal fork plaques in the gaps (one per shortcut), off the road. */
const FORK_NAMES = ["ICE BRIDGE", "SHORTCUT", "SHORTCUT"] as const;
function forkPlaque(i: number): { x: number; y: number; w: number; h: number; name: string } {
  const a = pointAt(FORKS[i]);
  const b = pointAt(Math.round(rowSquares(i + 2)[0]));
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const name = FORK_NAMES[i] ?? "SHORTCUT";
  const inward = a.x > VIEW_W / 2 ? -1 : 1;
  const w = name.length * 18 + 36;
  const h = 46;
  return { x: mx + inward * 118, y: my, w, h, name };
}

function ZoneSigns() {
  return (
    <g aria-hidden="true">
      {SIGNS.map((sg) => {
        const name = ZONES.find((z) => z.id === sg.id)!.name.toUpperCase();
        const w = name.length * 13.5 + 30;
        const y = gapY(sg.gap);
        return (
          <g key={sg.id} className="wb-zone-sign">
            <rect x={sg.x - w / 2} y={y - 19} width={w} height="38" rx="10" fill="#0a1f4a" stroke={ZONE_LOOK[sg.id].sign} strokeWidth="3" />
            <text x={sg.x} y={y + 10} className="wb-zone-word" fill={ZONE_LOOK[sg.id].sign}>
              {name}
            </text>
          </g>
        );
      })}
    </g>
  );
}

/** Bigger scenery in the gaps between the rows, themed to the zones on either side. */
function GapScenery() {
  const items: React.ReactNode[] = [];
  for (let g = 0; g < ROWS - 1; g += 1) {
    const y = gapY(g);
    const sign = SIGNS.find((sg) => sg.gap === g);
    for (let i = 0; i < 9; i += 1) {
      const x = LEFT + 70 + i * ((RIGHT - LEFT - 140) / 8);
      if (sign && Math.abs(x - sign.x) < 190) continue;
      const plaque = [1, 2, 3].includes(g) ? forkPlaque(g - 1) : null;
      if (plaque && Math.abs(x - plaque.x) < plaque.w / 2 + 36) continue;
      // Leave room above the start line for the START word.
      if (g === 0 && Math.abs(x - pointAt(0).x) < 110) continue;
      const k = `${g}-${i}`;
      const pick = (g * 2 + i) % 3;
      if (g === 0) items.push(pick === 0 ? <Gingerbread key={k} x={x} y={y + 1} s={0.66} /> : pick === 1 ? <Pine key={k} x={x} y={y} s={0.62} lit /> : <CandyCane key={k} x={x} y={y - 3} s={0.66} />);
      else if (g === 1) items.push(pick === 1 ? <Snowman key={k} x={x} y={y + 4} s={0.78} /> : <Pine key={k} x={x} y={y} s={0.62} lit={pick === 0} />);
      else if (g === 2) items.push(pick === 1 ? <Pine key={k} x={x} y={y} s={0.62} lit /> : <CandyCane key={k} x={x} y={y - 3} s={0.7} />);
      else items.push(pick === 0 ? <Reindeer key={k} x={x} y={y + 8} s={0.66} flip={i % 2 === 1} rudolph={i === 4} /> : pick === 1 ? <Pine key={k} x={x} y={y} s={0.62} lit /> : <Snowman key={k} x={x} y={y + 4} s={0.78} />);
    }
  }
  return (
    <g aria-hidden="true" className="wb-gap-scenery">
      {items}
    </g>
  );
}

/**
 * The northern lights across the top of the sky, above the last row. Drawn in their own picture
 * behind the track (same viewBox), so their slow sway moves one layer on the graphics card and
 * never repaints the track.
 */
const SkyAurora = memo(function SkyAurora({ viewBox }: { viewBox: string }) {
  const id = useId().replace(/:/g, "");
  const x0 = -SIDE_L;
  const x1 = VIEW_W + SIDE_R;
  const curtain = (base: number, depth: number, amp: number, waves: number, phase: number) => {
    const top: string[] = [];
    const bottom: string[] = [];
    for (let x = x0; x <= x1; x += 40) {
      const t = ((x - x0) / (x1 - x0)) * Math.PI * 2 * waves + phase;
      top.push(`${x} ${(base + Math.sin(t) * amp).toFixed(1)}`);
      bottom.unshift(`${x} ${(base + depth + Math.sin(t + 0.6) * amp * 0.7).toFixed(1)}`);
    }
    return `M${top.join(" L")} L${bottom.join(" L")} Z`;
  };
  const stars = Array.from({ length: 34 }, (_, i) => ({ x: x0 + ((i * 157) % (x1 - x0)), y: 8 + ((i * 61) % 150), r: i % 4 === 0 ? 2.4 : 1.4 }));
  const bands: { c: string; d: string; cls: string }[] = [
    { c: "#ff6ad5", d: curtain(6, 70, 16, 1.5, 1.2), cls: "wb-curtain" },
    { c: "#3dffb0", d: curtain(24, 120, 26, 2, 0), cls: "wb-curtain" },
    { c: "#40d8ff", d: curtain(58, 96, 20, 2.5, 2.4), cls: "wb-curtain" },
  ];
  return (
    <svg className="wb-sky-layer" viewBox={viewBox} aria-hidden="true">
      <g className="wb-sky">
      <defs>
        {bands.map((b, i) => (
          <linearGradient key={i} id={`${id}a${i}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={b.c} stopOpacity="0" />
            <stop offset=".55" stopColor={b.c} stopOpacity=".5" />
            <stop offset=".9" stopColor={b.c} stopOpacity=".95" />
            <stop offset="1" stopColor={b.c} stopOpacity=".2" />
          </linearGradient>
        ))}
      </defs>
      {stars.map((st, i) => (
        <circle key={i} cx={st.x} cy={st.y} r={st.r} fill="#ffffff" opacity=".8" />
      ))}
      {bands.map((b, i) => (
        <path key={i} d={b.d} fill={`url(#${id}a${i})`} className={b.cls} />
      ))}
      </g>
    </svg>
  );
});

/** String lights along both edges of the road: four colours. */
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
        <g key={c}>
          <path d={d} fill="none" stroke={c} strokeOpacity=".35" strokeWidth="28" strokeLinecap="round" strokeDasharray={`0 ${gap * 4}`} strokeDashoffset={-i * gap} />
          <path d={d} fill="none" stroke={c} strokeWidth="13" strokeLinecap="round" strokeDasharray={`0 ${gap * 4}`} strokeDashoffset={-i * gap} />
        </g>
      ))}
    </g>
  );
}

/** A shiny ice patch or a white snowdrift. On the road they are drawn big (HAZARD_SCALE), so neighbouring lanes join into one patch. */
export function Hazard({ kind, x, y, s = 1 }: { kind: "ice" | "drift"; x: number; y: number; s?: number }) {
  const at = `translate(${x} ${y})${s !== 1 ? ` scale(${s})` : ""}`;
  if (kind === "ice") {
    return (
      <g transform={at} className="wb-ice">
        <path d="M-21 -3 C-22 -12 -10 -16 -2 -13 C6 -17 20 -13 21 -4 C24 4 16 14 4 13 C-6 16 -20 11 -21 -3 Z" fill="#9fe3fb" stroke="#1f7fb8" strokeWidth="3" />
        <path d="M-12 -6 L-4 -9 M-9 0 L5 -6 M2 6 L12 1" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
      </g>
    );
  }
  return (
    <g transform={at} className="wb-drift">
      <path d="M-22 12 C-24 2 -16 -6 -9 -5 C-6 -14 6 -15 10 -7 C17 -9 24 0 22 12 Z" fill="#ffffff" stroke="#3f6fae" strokeWidth="3" strokeLinejoin="round" />
      <path d="M-12 6 C-8 1 -3 1 0 5 M4 4 C8 0 12 0 15 5" fill="none" stroke="#9cbbe3" strokeWidth="2.5" strokeLinecap="round" />
    </g>
  );
}

export function Present({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y})${s !== 1 ? ` scale(${s})` : ""}`} className="wb-present">
      <rect x="-12" y="-10" width="24" height="21" rx="3" fill="#e0103a" stroke="#0a1f4a" strokeWidth="2.5" />
      <rect x="-2.5" y="-10" width="5" height="21" fill="#1f8a4c" />
      <rect x="-12" y="-2" width="24" height="5" fill="#1f8a4c" />
      <path d="M0 -10 C-9 -20 -12 -11 0 -10 C9 -20 12 -11 0 -10" fill="#1f8a4c" stroke="#0a1f4a" strokeWidth="2" />
    </g>
  );
}

export function Coal({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y})${s !== 1 ? ` scale(${s})` : ""}`} className="wb-coal">
      <path d="M-14 6 C-16 -6 -6 -12 2 -10 C12 -12 16 -2 13 6 C10 12 -10 12 -14 6 Z" fill="#26232e" stroke="#f2ede2" strokeWidth="2" />
      <path d="M-5 -5 L1 -7" stroke="#6d6a78" strokeWidth="2.5" strokeLinecap="round" />
    </g>
  );
}



export function ShortcutIcon({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y})${s !== 1 ? ` scale(${s})` : ""}`} className="wb-shortcut-icon">
      <path d="M-12 6 C-2 6 2 -6 14 -6" fill="none" stroke="#dff3ff" strokeWidth="5" strokeLinecap="round" strokeDasharray="6 4" />
      <path d="M8 -11 L16 -6 L8 -1 Z" fill="#ff6fb5" stroke="#0a1f4a" strokeWidth="1.5" strokeLinejoin="round" />
    </g>
  );
}

export function Trap({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y})${s !== 1 ? ` scale(${s})` : ""}`} className="wb-trap">
      <ellipse cx="0" cy="7" rx="15" ry="5" fill="#2a2420" />
      <path d="M-15 5 L-5 -9 L0 3 L5 -9 L15 5 Z" fill="#6a5f58" stroke="#f2ede2" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M-9 5 L-3 -3 M9 5 L3 -3" stroke="#c5b8ae" strokeWidth="1.8" strokeLinecap="round" />
    </g>
  );
}

export function SnowballIcon({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y})${s !== 1 ? ` scale(${s})` : ""}`} className="wb-snowball">
      <circle r="11" fill="#f4f8fc" stroke="#2f6fa8" strokeWidth="2.5" />
      <path d="M-4 -4 C-1 -7 3 -5 4 -2" fill="none" stroke="#9cc4e6" strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}

export function ElfThief({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} className="wb-elf-icon">
      <circle cy="5" r="7" fill="#f3d2b3" stroke="#0a1f4a" strokeWidth="2" />
      <path d="M-9 1 L0 -16 L9 1 Z" fill="#1f8a4c" stroke="#0a1f4a" strokeWidth="2" strokeLinejoin="round" />
      <circle cy="-16" r="3" fill="#e0103a" stroke="#0a1f4a" strokeWidth="1.5" />
    </g>
  );
}

export function FinishMark({ x, y }: { x: number; y: number }) {
  const cells = Array.from({ length: 8 }, (_, i) => {
    const c = i % 2;
    const r = Math.floor(i / 2);
    return <rect key={i} x={-8 + c * 8} y={-12 + r * 6} width="8" height="6" fill={(c + r) % 2 ? "#ffffff" : "#0a1f4a"} />;
  });
  return (
    <g transform={`translate(${x} ${y})`} className="wb-finish-mark">
      {cells}
      <rect x="-8" y="-12" width="16" height="24" fill="none" stroke="#0a1f4a" strokeWidth="2" />
    </g>
  );
}

/** A line across the road at a square, perpendicular to the road. */
function Across({ square, children }: { square: number; children: (x: number, y: number, rot: number) => React.ReactNode }) {
  const p = pointAt(square);
  return <>{children(p.x, p.y, p.angle)}</>;
}

/**
 * Everything on the track that never changes during a race: scenery, the painted zones, lights,
 * signs, the start, hazards, presents and the Pole. Drawn once; the 10-times-a-second redraw of the
 * sleighs skips it.
 */
/** Where the road splits at the end of each zone: a narrow icy SHORTCUT straight across the bend. */
function Forks({ turned }: { turned: boolean }) {
  return (
    <g className="wb-forks" aria-hidden="true">
      {FORKS.map((f, i) => {
        const a = pointAt(f);
        const b = pointAt(Math.round(rowSquares(i + 2)[0]));
        const plaque = forkPlaque(i);
        return (
          <g key={f}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="wb-fork-edge" />
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="wb-fork-road" />
            {!turned ? (
              <g className="wb-fork-label" data-fork-label={plaque.name} transform={`translate(${plaque.x} ${plaque.y})`}>
                <rect className="wb-fork-plate" x={-plaque.w / 2} y={-plaque.h / 2} width={plaque.w} height={plaque.h} rx="11" />
                <text className="wb-fork-word" x={0} y={12}>
                  {plaque.name}
                </text>
              </g>
            ) : null}
          </g>
        );
      })}
    </g>
  );
}

const StaticTrack = memo(function StaticTrack({ wide, turned }: { wide: boolean; turned: boolean }) {
  const focus = !wide;
  return (
    <>
      <Scenery wide={!focus} />
      <GapScenery />
      <ZoneRoads />
      <RoadLights />
      <Forks turned={turned} />
      {!turned ? <ZoneSigns /> : null}
      <Across square={0}>
        {(x, y) => (
          <g>
            <rect x={x - 4} y={y - ROAD_W / 2} width="8" height={ROAD_W} fill="#e0103a" />
            {/* The starting arch seen from above: candy-striped posts at both edges and a lit garland across. */}
            <path d={`M${x + 14} ${y - ROAD_W / 2 - 6} Q${x + 30} ${y} ${x + 14} ${y + ROAD_W / 2 + 6}`} fill="none" stroke="#1d7a52" strokeWidth="7" opacity=".85" />
            {[-0.38, -0.13, 0.13, 0.38].map((t, i) => (
              <circle key={i} cx={x + 14 + 15 * (1 - (2 * t) ** 2)} cy={y + t * (ROAD_W + 12)} r="5" fill={["#ff3b5c", "#ffffff", "#4aa8ff", "#36e08a"][i]} />
            ))}
            {[-1, 1].map((sd) => (
              <g key={sd}>
                <circle cx={x + 14} cy={y + sd * (ROAD_W / 2 + 5)} r="9" fill="#ffffff" stroke="#e0103a" strokeWidth="6" strokeDasharray="6 5" />
                <circle cx={x + 14} cy={y + sd * (ROAD_W / 2 + 5)} r="3.5" fill="#e0103a" />
              </g>
            ))}
            {!turned ? (
              <text className="wb-track-word" x={x} y={y - ROAD_W / 2 - 18}>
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
          return <Hazard key={`${h.at}-${lane}`} kind={h.kind} x={q.x} y={q.y} s={HAZARD_SCALE} />;
        });
      })}
      {PRESENTS.map((pr) => {
        const p = pointAt(pr.at);
        const q = inLane(p.x, p.y, p.angle, pr.lane);
        return <Present key={`p${pr.at}`} x={q.x} y={q.y} s={SPACE_ICON_SCALE} />;
      })}
      {TRAPS.map((t) => {
        const p = pointAt(t.at);
        const q = inLane(p.x, p.y, p.angle, 1);
        return <Trap key={`t${t.at}`} x={q.x} y={q.y} s={SPACE_ICON_SCALE} />;
      })}
      {SNOWBALLS.map((b) => {
        const p = pointAt(b.at);
        const q = inLane(p.x, p.y, p.angle, b.lane);
        return <SnowballIcon key={`b${b.at}`} x={q.x} y={q.y} s={SPACE_ICON_SCALE} />;
      })}
    </>
  );
});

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
  /** Sleighs that can be clicked right now (aiming a snowball, voting for the elf). */
  targets?: readonly string[];
  onTarget?: (id: string) => void;
  className?: string;
}) {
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
  // A sleigh shakes for a moment when a snowball lands on it.
  const shaking = new Set(view.throws.filter((t) => !t.ducked && now >= t.until && now < t.until + 650).map((t) => t.to.id));
  // On the big screen a sleigh lights up as soon as its driver has locked in a speed.
  // During the slide and its card: who took which way at a fork, and who got frozen.
  const r = view.result;
  const showingMoves = !!r && view.phase !== "lobby" && now >= r.at && now < r.at + (r ? showMsFor(r) : MOVE_MS + REVEAL_MS);
  const moveOf = new Map(showingMoves && r ? r.moves.map((m) => [m.id, m]) : []);
  const lockedIn = new Set(!turned && view.phase === "pick" ? view.players.filter((p) => p.picked).map((p) => p.id) : []);
  const track = (
    <svg className={`wb-track ${className}`} viewBox={viewBox} role="img" aria-label="The Sleigh Kart track">
      <g transform={turn}>
      <StaticTrack wide={!focus} turned={turned} />
      {view.event?.kind === "candy" && view.event.round === view.round && (view.phase === "pick" || view.phase === "show")
        ? view.event.presents.map((pr) => {
            const p = pointAt(pr.at);
            const q = inLane(p.x, p.y, p.angle, pr.lane);
            return (
              <g key={`x${pr.at}-${pr.lane}`} className="wb-candy-present">
                <Present x={q.x} y={q.y} s={SPACE_ICON_SCALE} />
              </g>
            );
          })
        : null}
      {view.coal.map((c) => {
        const p = pointAt(c.at);
        const q = inLane(p.x, p.y, p.angle, c.lane);
        return <Coal key={`c${c.at}-${c.lane}`} x={q.x} y={q.y} s={SPACE_ICON_SCALE} />;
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
            <text className="wb-track-word wb-finish-word" x={x - 70} y={y + ROAD_W / 2 + 28}>
              FINISH
            </text>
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
              {p.boosted ? (
                <g className="wb-streak" transform={turned ? `rotate(${p.angle.toFixed(2)})` : p.flip ? "scale(-1 1)" : undefined}>
                  <rect x={turned ? -150 : -190} y={-14} width={turned ? 120 : 150} height="7" rx="3.5" />
                  <rect x={turned ? -130 : -170} y={-2} width={turned ? 110 : 140} height="7" rx="3.5" />
                  <rect x={turned ? -150 : -190} y={10} width={turned ? 120 : 150} height="7" rx="3.5" />
                </g>
              ) : null}
              {lockedIn.has(p.id) ? <circle r={44} className="wb-locked-ring" /> : null}
              {moveOf.get(p.id)?.frozen ? <circle r={turned ? 28 : 44} className="wb-frozen-ring" /> : null}
              {p.moving && !turned ? (
                <g className="wb-spray" transform={p.flip ? "scale(-1 1)" : undefined}>
                  <ellipse cx="-50" cy="12" rx="17" ry="9" />
                  <ellipse cx="-72" cy="5" rx="14" ry="8" />
                  <ellipse cx="-90" cy="14" rx="11" ry="6" />
                  <ellipse cx="-104" cy="7" rx="7" ry="4" />
                </g>
              ) : null}
              {canTap ? <circle r={turned ? 26 : 40} className="wb-target-ring" /> : null}
              {lit ? <circle r={turned ? 30 : 46} className="wb-spot" /> : null}
              {isMe ? <circle r={turned ? 24 : 38} className="wb-you-ring" /> : null}
              <g className={p.spun ? "wb-spin" : shaking.has(p.id) ? "wb-shake" : undefined}>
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
            {!turned && moveOf.get(p.id)?.rammed && !moveOf.get(p.id)?.route ? (
              <text className="wb-route-tag is-rammed" x={p.x} y={p.y + (isMe ? -70 : -40)}>
                RAMMED!
              </text>
            ) : null}
            {!turned && moveOf.get(p.id)?.route ? (
              <text className={`wb-route-tag is-${moveOf.get(p.id)!.route}`} x={p.x} y={p.y + (isMe ? -70 : -40)}>
                {moveOf.get(p.id)!.route === "short" ? "SHORTCUT" : "SAFE ROAD"}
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
  if (focus) return track;
  return (
    <div className="wb-track-wrap">
      <SkyAurora viewBox={viewBox} />
      {track}
    </div>
  );
}

export { PX_PER_SQUARE };
