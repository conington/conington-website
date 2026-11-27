"use client";

import { useMemo } from "react";

import { HAZARDS, PRESENTS, PX_PER_SQUARE, pointAt, pointAtPx, roadPath, squareToPx, TRACK_LENGTH, VIEW_H, VIEW_W } from "@/lib/winter-board/board";
import { MOVE_MS, type BoardView } from "@/lib/winter-board/logic";
import { treeById } from "@/lib/winter-board/trees";

const LANES = 4;
const LANE_GAP = 30;
const SLEIGH_LEN = 50;
const ROAD_W = 132;

export type Placed = { id: string; name: string; tree: string; x: number; y: number; flip: boolean; spun: boolean; labelX: number; labelY: number; label: string };

function shortName(name: string): string {
  return name.length > 10 ? `${name.slice(0, 9)}…` : name;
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
 * Spreads sleighs over 4 lanes so names never pile up. The leader goes first; each sleigh takes
 * the lane that lets it sit closest to its real spot, queueing just behind anyone already there.
 */
export function layoutSleighs(view: BoardView, squares: Map<string, { pos: number; spun: boolean }>): Placed[] {
  const order = [...view.players].sort((a, b) => (squares.get(b.id)?.pos ?? 0) - (squares.get(a.id)?.pos ?? 0) || a.name.localeCompare(b.name));
  const laneBack: number[] = Array.from({ length: LANES }, () => Infinity);
  const placed: Placed[] = [];
  for (const p of order) {
    const sq = squares.get(p.id) ?? { pos: p.pos, spun: false };
    const want = squareToPx(sq.pos);
    const label = shortName(p.name);
    const labelLen = 18 + label.length * 11;
    let lane = 0;
    let best = -Infinity;
    for (let l = 0; l < LANES; l += 1) {
      const px = Math.min(want, laneBack[l] - 6);
      if (px > best + 0.5) {
        best = px;
        lane = l;
      }
    }
    laneBack[lane] = best - SLEIGH_LEN - labelLen;
    const at = pointAtPx(best);
    const rad = (at.angle * Math.PI) / 180;
    const off = (lane - (LANES - 1) / 2) * LANE_GAP;
    const nx = -Math.sin(rad) * off;
    const ny = Math.cos(rad) * off;
    const behind = pointAtPx(best - SLEIGH_LEN / 2 - labelLen / 2 - 4);
    const brad = (behind.angle * Math.PI) / 180;
    placed.push({
      id: p.id,
      name: p.name,
      tree: p.tree,
      x: at.x + nx,
      y: at.y + ny,
      flip: Math.cos(rad) < -0.01,
      spun: sq.spun,
      labelX: behind.x - Math.sin(brad) * off,
      labelY: behind.y + Math.cos(brad) * off,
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
        <ellipse rx="22" ry="54" fill="#8fd8f5" stroke="#2f8fc4" strokeWidth="3" />
        <path d="M-8 -30 L4 -10 L-6 8 L6 30 M4 -10 L14 -4" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
      </g>
    );
  }
  return (
    <g transform={`translate(${x} ${y})`} className="wb-drift">
      <path d="M-26 50 C-30 10 -18 -40 0 -54 C18 -40 30 10 26 50 Z" fill="#ffffff" stroke="#7aa6d6" strokeWidth="3" />
      <path d="M-12 20 C-6 0 6 0 12 20" fill="none" stroke="#a9c8ee" strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

function Present({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} className="wb-present">
      <rect x="-15" y="-13" width="30" height="26" rx="3" fill="#e0103a" stroke="#0a1f4a" strokeWidth="2.5" />
      <rect x="-3" y="-13" width="6" height="26" fill="#1f8a4c" />
      <rect x="-15" y="-3" width="30" height="6" fill="#1f8a4c" />
      <path d="M0 -13 C-10 -24 -14 -14 0 -13 C10 -24 14 -14 0 -13" fill="#1f8a4c" stroke="#0a1f4a" strokeWidth="2" />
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
 * The whole race on one picture. `focus` zooms the picture onto a point (the player's own sleigh)
 * so phones see their stretch of road big.
 */
export function TrackSvg({
  view,
  now,
  meId,
  focusWidth,
  spotlightId,
  className = "",
}: {
  view: BoardView;
  now: number;
  meId?: string | null;
  focusWidth?: number;
  spotlightId?: string | null;
  className?: string;
}) {
  const road = useMemo(() => roadPath(), []);
  const squares = animatedSquares(view, now);
  const placed = layoutSleighs(view, squares);
  const mine = meId ? placed.find((p) => p.id === meId) : undefined;
  let viewBox = `0 0 ${VIEW_W} ${VIEW_H}`;
  if (focusWidth && mine) {
    const w = focusWidth;
    const h = w * 0.6;
    const x = Math.max(0, Math.min(VIEW_W - w, mine.x - w / 2));
    const y = Math.max(0, Math.min(VIEW_H - h, mine.y - h / 2));
    viewBox = `${x.toFixed(1)} ${y.toFixed(1)} ${w} ${h.toFixed(1)}`;
  }
  // Mine last, so the YOU ring is never hidden behind another sleigh.
  const drawOrder = [...placed].sort((a, b) => Number(a.id === meId) - Number(b.id === meId));
  return (
    <svg className={`wb-track ${className}`} viewBox={viewBox} role="img" aria-label="The Sleigh Kart track">
      <Scenery />
      <path d={road} className="wb-road-edge" fill="none" strokeWidth={ROAD_W + 10} strokeLinejoin="round" />
      <path d={road} className="wb-road" fill="none" strokeWidth={ROAD_W} strokeLinejoin="round" />
      <path d={road} className="wb-road-mid" fill="none" strokeWidth="3" strokeDasharray="18 22" />
      <Across square={0}>
        {(x, y) => (
          <g>
            <rect x={x - 4} y={y - ROAD_W / 2} width="8" height={ROAD_W} fill="#e0103a" />
            <text className="wb-track-word" x={x} y={y + ROAD_W / 2 + 34}>
              START
            </text>
          </g>
        )}
      </Across>
      {HAZARDS.map((h) => {
        const p = pointAt(h.at);
        const vertical = Math.abs(Math.cos((p.angle * Math.PI) / 180)) > 0.7;
        return (
          <g key={h.at} transform={vertical ? undefined : `rotate(90 ${p.x} ${p.y})`}>
            <Hazard kind={h.kind} x={p.x} y={p.y} />
          </g>
        );
      })}
      {PRESENTS.map((at) => {
        const p = pointAt(at);
        return <Present key={at} x={p.x} y={p.y - 46} />;
      })}
      {view.coal.map((at) => {
        const p = pointAt(at);
        return <Coal key={`c${at}`} x={p.x} y={p.y + 44} />;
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
            <text className="wb-track-word wb-pole-word" x={x - 70} y={y - ROAD_W / 2 - 30}>
              NORTH POLE
            </text>
          </g>
        )}
      </Across>
      {drawOrder.map((p) => {
        const isMe = p.id === meId;
        const lit = spotlightId === p.id;
        return (
          <g key={p.id} className={`wb-racer${isMe ? " is-me" : ""}${lit ? " is-lit" : ""}`}>
            {/* On a player's own screen only their name shows, so the mini track stays clear. */}
            {!meId || isMe || lit ? (
              <g className="wb-tag" transform={`translate(${p.labelX} ${p.labelY})`}>
                <rect x={-(9 + p.label.length * 5.5)} y="-12" width={18 + p.label.length * 11} height="24" rx="12" className="wb-tag-bg" />
                <text className="wb-tag-text" y="7">
                  {p.label}
                </text>
              </g>
            ) : null}
            <g transform={`translate(${p.x} ${p.y})`}>
              {lit ? <circle r="34" className="wb-spot" /> : null}
              {isMe ? <circle r="30" className="wb-you-ring" /> : null}
              <g className={p.spun ? "wb-spin" : undefined}>
                <g transform={p.flip ? "scale(-1 1)" : undefined}>
                  <SleighArt treeId={p.tree} />
                </g>
              </g>
              {isMe ? (
                <text className="wb-you" y="-36">
                  YOU
                </text>
              ) : null}
            </g>
          </g>
        );
      })}
    </svg>
  );
}

export { PX_PER_SQUARE };
