"use client";

import { useState, type CSSProperties } from "react";

import { FINISH, TRACK_LENGTH } from "@/lib/winter-board/board";
import { BOOST_AHEAD, SNOWBALL_HIT, spaces, type BoardView, type ItemKind, type LogEntry, type PlayerView, type Spot } from "@/lib/winter-board/logic";
import { treeById } from "@/lib/winter-board/trees";
import { Coal, ElfThief, Hazard, ShortcutIcon, SnowballIcon, Trap } from "./track";

/** The card playing right now, from server times, so every screen shows the same one. */
export function activeSpot(spots: Spot[] | undefined, now: number): Spot | null {
  return (spots ?? []).find((s) => s.at <= now && now < s.until) ?? null;
}

export function ItemIcon({ kind }: { kind: ItemKind }) {
  if (kind === "snowball") return <SnowballIcon x={0} y={0} />;
  if (kind === "boost") {
    return (
      <g>
        <path d="M-14 8 L0 -6 L14 8" fill="none" stroke="#f2ede2" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M-14 8 L0 -6 L14 8" fill="none" stroke="#ea4383" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M-14 -4 L0 -18 L14 -4" fill="none" stroke="#f2ede2" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M-14 -4 L0 -18 L14 -4" fill="none" stroke="#1d4ed8" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    );
  }
  return <path d="M0 -18 L15 -12 L13 4 Q10 14 0 19 Q-10 14 -13 4 L-15 -12 Z" fill="#1d4ed8" stroke="#f2ede2" strokeWidth="3" />;
}

function SpotIcon({ kind }: { kind: Spot["kind"] }) {
  switch (kind) {
    case "trap":
      return <Trap x={0} y={0} />;
    case "coal":
      return <Coal x={0} y={0} />;
    case "ice":
      return <Hazard kind="ice" x={0} y={0} />;
    case "drift":
      return <Hazard kind="drift" x={0} y={0} />;
    case "shortcut":
      return <ShortcutIcon x={0} y={0} />;
    case "elf":
      return <ElfThief x={0} y={0} />;
    case "snowball":
      return <SnowballIcon x={0} y={0} />;
    case "boost":
      return <ItemIcon kind="boost" />;
    case "shield":
      return <ItemIcon kind="shield" />;
    default:
      return <path d="M-4 -20 L4 -20 L4 20 L-4 20 Z M-4 -20 L18 -12 L-4 -4 Z" fill="#f2ede2" />;
  }
}

/** Box shakes, the lid pops, the gift rises. CSS and SVG only; timed from the card start. */
function Unwrap({ gift }: { gift?: Spot["gift"] }) {
  return (
    <svg viewBox="-62 -96 124 156" className="wb-unwrap" aria-hidden="true">
      <g className="wb-unwrap-gift">
        {gift && gift !== "move" ? (
          <g transform="scale(1.7)">
            <ItemIcon kind={gift} />
          </g>
        ) : (
          <text className="wb-unwrap-plus" y="12" textAnchor="middle">
            +2
          </text>
        )}
      </g>
      <g className="wb-unwrap-shake">
        <rect x="-40" y="-8" width="80" height="60" rx="6" fill="#d62828" stroke="#f2ede2" strokeWidth="3" />
        <rect x="-7" y="-8" width="14" height="60" fill="#2a9d3f" />
        <g className="wb-unwrap-lid">
          <rect x="-46" y="-26" width="92" height="20" rx="5" fill="#ea4383" stroke="#f2ede2" strokeWidth="3" />
          <rect x="-7" y="-26" width="14" height="20" fill="#2a9d3f" />
          <path d="M0 -26 C-18 -48 -32 -28 0 -26 C32 -28 18 -48 0 -26" fill="#2a9d3f" stroke="#f2ede2" strokeWidth="2" />
        </g>
      </g>
    </svg>
  );
}

function SpotCard({ spot, now, you, place }: { spot: Spot; now: number; you: boolean; place: "host" | "player" }) {
  // Captured once: a screen that polls in late joins the animation at the same point as the rest.
  const [delay] = useState(() => Math.max(0, now - spot.at));
  const dur = spot.until - spot.at;
  const unwrap = Math.round(Math.min(1800, dur * 0.45));
  const style = {
    "--spot-delay": `-${delay}ms`,
    "--unwrap": `${unwrap}ms`,
    "--result-at": `${spot.kind === "present" ? Math.round(unwrap * 0.7) : 300}ms`,
    "--sleigh": treeById(spot.tree).body,
  } as CSSProperties;
  return (
    <div className={`wb-spot is-${place} is-${spot.kind}`} style={style} role="status" aria-live="polite" data-spot={spot.id} data-kind={spot.kind}>
      <div className="wb-spot-card">
        <div className="wb-spot-art">
          {spot.kind === "present" ? (
            <Unwrap gift={spot.gift} />
          ) : (
            <svg viewBox="-30 -26 60 52" aria-hidden="true">
              <SpotIcon kind={spot.kind} />
            </svg>
          )}
        </div>
        <div className="wb-spot-copy">
          <p className="wb-spot-result">{spot.result}</p>
          <p className="wb-spot-sub">
            <span className="wb-spot-dot" aria-hidden="true" />
            {spot.title}
            {you ? " (you)" : ""}
          </p>
        </div>
      </div>
    </div>
  );
}

export function Spotlight({ view, now, youId = null, place }: { view: BoardView; now: number; youId?: string | null; place: "host" | "player" }) {
  const spot = activeSpot(view.spots, now);
  return (
    <div className={`wb-spot-slot is-${place}`}>
      {spot ? <SpotCard key={spot.id} spot={spot} now={now} you={!!youId && spot.actorId === youId} place={place} /> : null}
    </div>
  );
}

const ITEM_LABEL: Record<ItemKind, { name: string; does: string }> = {
  snowball: { name: "Snowball", does: `Hits the sleigh ahead. They go back ${spaces(SNOWBALL_HIT)}.` },
  boost: { name: "Boost", does: `Move ahead ${spaces(BOOST_AHEAD)}.` },
  shield: { name: "Shield", does: "Blocks the next bad space or snowball." },
};

export function ItemBar({ items, shield, canUse, canThrow, busy, onUse }: { items: ItemKind[]; shield: boolean; canUse: boolean; canThrow: boolean; busy: boolean; onUse: (kind: ItemKind) => void }) {
  return (
    <div className="wb-items" data-testid="wb-items">
      <p className="wb-items-title">
        Your items {items.length}/2{shield ? <span className="wb-shield-up"> Shield up</span> : null}
      </p>
      {items.length === 0 ? <p className="wb-items-empty">None yet. Presents can give you one.</p> : null}
      {items.map((kind, i) => {
        const blocked = kind === "shield" && shield ? "Your shield is already up." : kind === "snowball" && canUse && !canThrow ? "Nobody is ahead of you." : null;
        return (
        <div key={`${kind}-${i}`} className="wb-item">
          <svg viewBox="-24 -22 48 44" className="wb-item-icon" aria-hidden="true">
            <ItemIcon kind={kind} />
          </svg>
          <span className="wb-item-copy">
            <strong>{ITEM_LABEL[kind].name}</strong>
            <em>{blocked ?? ITEM_LABEL[kind].does}</em>
          </span>
          <button type="button" className="wb-btn wb-use-btn" data-use={kind} disabled={!canUse || busy || !!blocked} title={blocked ?? "Use"} onClick={() => onUse(kind)}>
            Use
          </button>
        </div>
        );
      })}
    </div>
  );
}

/** Every sleigh on one line from the start to the Pole. */
export function MiniTrack({ players, youId }: { players: PlayerView[]; youId: string }) {
  const laps = Array.from({ length: Math.floor(FINISH / TRACK_LENGTH) }, (_, i) => ((i + 1) * TRACK_LENGTH * 100) / FINISH);
  const seen = new Map<number, number>();
  return (
    <div className="wb-mini" aria-label="Where every sleigh is" data-testid="wb-mini">
      <div className="wb-mini-road">
        {laps.map((x) => (
          <span key={x} className="wb-mini-lap" style={{ left: `${x}%` }} />
        ))}
        <span className="wb-mini-pole" style={{ left: "100%" }} />
        {[...players]
          .sort((a, b) => Number(a.id === youId) - Number(b.id === youId))
          .map((p) => {
            const pos = Math.min(FINISH, Math.max(0, p.pos));
            const stack = seen.get(pos) ?? 0;
            seen.set(pos, stack + 1);
            return (
              <span
                key={p.id}
                className={`wb-mini-dot${p.id === youId ? " is-you" : ""}`}
                title={p.name}
                style={{ left: `${(pos * 100) / FINISH}%`, background: treeById(p.tree).body, marginTop: `${-stack * 5}px` }}
              />
            );
          })}
      </div>
      <p className="wb-mini-ends">
        <span>Start</span>
        <span>North Pole</span>
      </p>
    </div>
  );
}

/** "What happened to you": every own event, kept for the race; a line appears when its card starts. */
export function History({ entries, now }: { entries: LogEntry[]; now: number }) {
  const shown = entries.filter((e) => now >= e.showAt);
  return (
    <section className="wb-history" aria-label="What happened to you" data-testid="wb-history">
      <p className="wb-history-title">What happened to you</p>
      {shown.length ? (
        <ol>
          {shown.map((e, i) => (
            <li key={`${e.showAt}-${i}`}>{e.text}</li>
          ))}
        </ol>
      ) : (
        <p className="wb-history-empty">Nothing yet. Roll to get going.</p>
      )}
    </section>
  );
}
