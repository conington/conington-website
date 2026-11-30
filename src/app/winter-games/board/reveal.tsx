"use client";

import { isYeti, lossLine, MOVE_MS, REVEAL_MS, resultCards, showMsFor, SNOWBALL_HIT, THROW_HOLD_MS, type BoardView } from "@/lib/winter-board/logic";
import { ElfArt, type ElfPhase } from "./elf";
import { useLeaving } from "./leave";

/**
 * The 2 second full-screen moment at the end of each round (SPIN OUT!, BOOST!, the winner),
 * and the elf's visit. One headline, one line, then it's gone.
 */
export function Reveal({
  view,
  now,
  elf,
  compact = false,
  placement = "overlay",
}: {
  view: BoardView;
  now: number;
  elf: ElfPhase | null;
  compact?: boolean;
  /** overlay: full-board dim (unused). sidebar: host column, no dim. line: small phone line. */
  placement?: "overlay" | "sidebar" | "line";
}) {
  const r = view.result;
  const since = r ? now - r.at : 0;
  const pack = r ? resultCards(r) : [];
  const winIndex = pack.findIndex((c) => c.kind === "win");
  const won = view.phase === "won";
  // A regular reveal lasts 2 s per card. The finish card stays up for the rest of the game so
  // "Merry Christmas" doesn't vanish after two seconds (that's what used to happen).
  const inReveal = !!r && pack.length > 0 && since >= MOVE_MS && (won || (view.phase !== "lobby" && since < showMsFor(r)));
  const elapsed = since - MOVE_MS;
  const cardIndex = !inReveal
    ? 0
    : won && winIndex >= 0 && elapsed >= winIndex * REVEAL_MS
      ? winIndex
      : Math.min(pack.length - 1, Math.max(0, Math.floor(elapsed / REVEAL_MS)));
  const shown = inReveal && pack[cardIndex] ? pack[cardIndex] : null;
  type Card = { kind: "elf"; elf: ElfPhase } | { kind: "result"; title: string; line: string; resultKind: string };
  const live: Card | null = elf ? { kind: "elf", elf } : shown ? { kind: "result", title: shown.title, line: shown.line, resultKind: shown.kind } : null;
  const { value: card, leaving } = useLeaving(live, live ? (live.kind === "elf" ? `elf-${Number(live.elf.landed)}` : `res-${live.resultKind}-${live.title}-${cardIndex}`) : null);
  if (!card) return null;
  const out = leaving ? " is-out" : "";
  const compactCls = compact ? " is-compact" : "";
  if (card.kind === "elf") {
    const e = card.elf;
    if (placement === "line") {
      return (
        <p className={`wb-event-linebar${out}`} role="status" aria-live="polite">
          <strong>{e.landed ? "THE ELF!" : `ELF VOTE! ${e.secondsLeft}`}</strong>
          <span>{e.landed ? e.elf.text : "Click a sleigh on your screen. The sleigh with the most votes gets shoved back!"}</span>
        </p>
      );
    }
    return (
      <div className={`wb-reveal is-elf${placement === "sidebar" ? " is-sidebar" : compactCls}${out}`} role="status" aria-live="assertive">
        <div className="wb-reveal-card">
          <ElfArt size={compact ? 90 : 150} />
          <p className="wb-reveal-title">{e.landed ? "THE ELF!" : `ELF VOTE! ${e.secondsLeft}`}</p>
          <p className="wb-reveal-line">{e.landed ? e.elf.text : "Click a sleigh on your screen. The sleigh with the most votes gets shoved back!"}</p>
          {!e.landed && !compact ? <VoteTally view={view} elf={e} /> : null}
        </div>
      </div>
    );
  }
  if (placement === "line") {
    return (
      <p className={`wb-event-linebar${out}`} role="status" aria-live="polite">
        <strong>{card.title}</strong>
        <span>{card.line}</span>
      </p>
    );
  }
  const placeCls = placement === "sidebar" ? " is-sidebar" : compactCls;
  return (
    <div className={`wb-reveal is-${card.resultKind}${placeCls}${out}`} role="status" aria-live="assertive">
      <div className="wb-reveal-card">
        <p className="wb-reveal-title">{card.title}</p>
        <p className="wb-reveal-line">{card.line}</p>
      </div>
    </div>
  );
}

function VoteTally({ view, elf }: { view: BoardView; elf: ElfPhase }) {
  const rows = [...elf.counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id, n]) => ({ name: view.players.find((p) => p.id === id)?.name ?? "?", n }));
  if (rows.length === 0) return <p className="wb-vote-tally">No votes yet</p>;
  return (
    <p className="wb-vote-tally">
      {rows.map((r) => (
        <span key={r.name}>
          {r.name} <strong>{r.n}</strong>
        </span>
      ))}
    </p>
  );
}

/** The big snowball moment on the host screen: who threw at whom, then HIT or DUCKED. */
export function ThrowBanner({ view, now, hidden = false }: { view: BoardView; now: number; hidden?: boolean }) {
  type Card =
    | { kind: "banner"; title: string; line: string }
    | { kind: "reveal"; cls: string; title: string; line: string };
  let live: Card | null = null;
  if (!hidden) {
    if (view.throws.some((t) => isYeti(t) && now >= t.at && now < t.until)) {
      live = { kind: "banner", title: "THE YETI THROWS!", line: "A snowball at every sleigh. Click DUCK!" };
    } else {
      const shown = view.throws.filter((t) => !isYeti(t) && now >= t.at && now < t.until + THROW_HOLD_MS);
      const t = shown[shown.length - 1];
      if (t && now < t.until) {
        live = { kind: "banner", title: "SNOWBALL!", line: `${t.from.name} threw at ${t.to.name}!` };
      } else if (t && t.shielded) {
        live = { kind: "reveal", cls: "is-ducked", title: "SHIELD!", line: `${t.to.name}'s shield stopped ${t.from.name}'s snowball.` };
      } else if (t) {
        const hit = !t.ducked;
        live = {
          kind: "reveal",
          cls: hit ? "is-hit" : "is-ducked",
          title: hit ? `${t.to.name.toUpperCase()} GOT SNOWBALLED!` : "DUCKED!",
          line: hit ? lossLine([t.to.name], SNOWBALL_HIT) : `${t.to.name} dodged ${t.from.name}'s snowball!`,
        };
      }
    }
  }
  const { value: card, leaving } = useLeaving(live, live ? `${live.kind}-${live.title}` : null);
  if (!card) return null;
  const out = leaving ? " is-out" : "";
  if (card.kind === "banner") {
    return (
      <div className={`wb-throw-banner is-flying${out}`} role="status" aria-live="assertive">
        <p className="wb-throw-title">{card.title}</p>
        <p className="wb-throw-line">{card.line}</p>
      </div>
    );
  }
  return (
    <div className={`wb-reveal ${card.cls}${out}`} role="status" aria-live="assertive">
      <div className="wb-reveal-card">
        <p className="wb-reveal-title">{card.title}</p>
        <p className="wb-reveal-line">{card.line}</p>
      </div>
    </div>
  );
}
