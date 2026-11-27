"use client";

import { useMemo } from "react";

import { HAZARDS, LANE_COUNT, PRESENTS, PX_PER_SQUARE, pointAt, pointAtPx, roadPath, squareToPx, TRACK_LENGTH, VIEW_H, VIEW_W } from "@/lib/winter-board/board";
import { MOVE_MS, type BoardView } from "@/lib/winter-board/logic";
import { treeById } from "@/lib/winter-board/trees";

const LANES = LANE_COUNT;
const LANE_GAP = 40;
const SLEIGH_LEN = 50;
const ROAD_W = 132;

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
  label: string;
};

function shortName(name: string): string {
  return name.length > 10 ? `${name.slice(0, 9)}…` : name;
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
    const label = shortName(p.name);
    const labelLen = withLabels ? 18 + label.length * 11 : 0;
    const px = Math.min(squareToPx(sq.pos), laneBack[lane] - 6);
    laneBack[lane] = px - SLEIGH_LEN - labelLen;
    const at = pointAtPx(px);
    const pt = inLane(at.x, at.y, at.angle, lane);
    const behind = pointAtPx(px - SLEIGH_LEN / 2 - labelLen / 2 - 4);
    const lp = inLane(behind.x, behind.y, behind.angle, lane);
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
      label,
    });
  }
  return placed;
}

/** A small sleigh in the racer's color: curled runner, high back, no yellow anywhere. */
export function SleighArt({ treeId, size = 50 }: { treeId: string; size?: number }) {
  const style = treeById(treeId);
  const s = size / 50;
  return (
    <g transform={`scale(${s})`}>
      <path d="M-24 10 L18 10 C26 10 28 2 24 -1" fill="none" stroke="#e8f2ff" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M-14 10 L-12 5 M8 10 L10 5" stroke="#e8f2ff" strokeWidth="3" />
      <path d="M-22 5 L-24 -12 C-24 -15 -20 -15 -18 -12 L-12 -4 L16 -4 C20 -4 22 0 20 5 Z" fill={style.body} stroke="#0a1f4a" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M-18 1 L14 1" stroke={style.shade} strokeWidth="3" strokeLinecap="round" />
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

function Hazard({ kind, x, y }: { kind: "ice" | "drift"; x: number; y: number }) {
  if (kind === "ice") {
    return (
      <g transform={`translate(${x} ${y})`} className="wb-ice">
        <ellipse rx="18" ry="15" fill="#8fd8f5" stroke="#2f8fc4" strokeWidth="3" />
        <path d="M-9 -4 L-1 2 L-5 9 M-1 2 L9 -3" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
      </g>
    );
  }
  return (
    <g transform={`translate(${x} ${y})`} className="wb-drift">
      <path d="M-19 12 C-20 -4 -10 -16 0 -16 C10 -16 20 -4 19 12 Z" fill="#ffffff" stroke="#7aa6d6" strokeWidth="3" />
      <path d="M-8 4 C-4 -4 4 -4 8 4" fill="none" stroke="#a9c8ee" strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

function Present({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} className="wb-present">
      <rect x="-12" y="-10" width="24" height="21" rx="3" fill="#e0103a" stroke="#0a1f4a" strokeWidth="2.5" />
      <rect x="-2.5" y="-10" width="5" height="21" fill="#1f8a4c" />
      <rect x="-12" y="-2" width="24" height="5" fill="#1f8a4c" />
      <path d="M0 -10 C-9 -20 -12 -11 0 -10 C9 -20 12 -11 0 -10" fill="#1f8a4c" stroke="#0a1f4a" strokeWidth="2" />
    </g>
  );
}

function Coal({ x, y }: { x: number; y: number }) {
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
              <g className="wb-tag" transform={`translate(${p.labelX} ${p.labelY})`}>
                <rect x={-(9 + p.label.length * 5.5)} y="-12" width={18 + p.label.length * 11} height="24" rx="12" className="wb-tag-bg" />
                <text className="wb-tag-text" y="7">
                  {p.label}
                </text>
              </g>
            ) : null}
            <g transform={`translate(${p.x} ${p.y})`}>
              {canTap ? <circle r="26" className="wb-target-ring" /> : null}
              {lit ? <circle r="30" className="wb-spot" /> : null}
              {isMe ? <circle r="24" className="wb-you-ring" /> : null}
              <g className={p.spun ? "wb-spin" : undefined}>
                <g transform={turned && mine ? `rotate(${(mine.angle + 90).toFixed(2)})` : p.flip ? "scale(-1 1)" : undefined}>
                  <SleighArt treeId={p.tree} size={turned ? 34 : 50} />
                </g>
              </g>
            </g>
            {isMe && !turned ? (
              <text className="wb-you" x={p.x} y={p.y - 32}>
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
