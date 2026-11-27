"use client";

import { useMemo } from "react";

import { HAZARDS, LANE_COUNT, PRESENTS, PX_PER_SQUARE, pointAt, pointAtPx, roadPath, squareToPx, TRACK_LENGTH, VIEW_H, VIEW_W } from "@/lib/winter-board/board";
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

function Scenery() {
  // Dim pines and snow banks in the gaps between the road's rows, so the road stays the brightest thing.
  const pines: { x: number; y: number; s: number }[] = [];
  for (let row = 0; row < 4; row += 1) {
    const y = 770 - row * 155 - 78;
    for (let i = 0; i < 9; i += 1) pines.push({ x: 230 + i * 140 + (row % 2) * 60, y, s: 0.6 + ((i * 7 + row * 3) % 5) * 0.08 });
  }
  return (
    <g className="wb-scenery" aria-hidden="true">
      {pines.map((t, i) => (
        <g key={i} transform={`translate(${t.x} ${t.y}) scale(${t.s})`}>
          <path d="M0 -26 L14 0 L6 0 L18 18 L-18 18 L-6 0 L-14 0 Z" fill="#1f5f86" />
          <path d="M0 -26 L7 -13 L-7 -13 Z" fill="#cfe4f7" />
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
  let viewBox = `0 0 ${VIEW_W} ${VIEW_H}`;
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
      <Scenery />
      <path d={road} className="wb-road-edge" fill="none" strokeWidth={ROAD_W + 10} strokeLinejoin="round" />
      <path d={road} className="wb-road" fill="none" strokeWidth={ROAD_W} strokeLinejoin="round" />
      {/* Two dashed lane lines: a wide dashed stroke with the road painted back over its middle. */}
      <path d={road} className="wb-road-mid" fill="none" strokeWidth={LANE_GAP + 4} strokeDasharray="18 22" />
      <path d={road} className="wb-road" fill="none" strokeWidth={LANE_GAP - 4} strokeLinejoin="round" />
      <Across square={0}>
        {(x, y) => (
          <g>
            <rect x={x - 4} y={y - ROAD_W / 2} width="8" height={ROAD_W} fill="#e0103a" />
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
