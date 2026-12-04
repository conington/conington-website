"use client";

import { useEffect, useState } from "react";

import { ordinal } from "@/lib/winter-trivia/format";
import type { GalleryCard, PlayerView, RankedPlayer, WinnerCard } from "@/lib/winter-doodles/view-types";
import { BinderClip, PrizeRibbon } from "./decorations";

type CountdownSource = {
  phase: string;
  drawingStartedAt: number | null;
  serverNow: number;
  durationMs: number;
  remainingMs: number | null;
};

export function useCountdown(view: CountdownSource | null): number | null {
  const running = view?.phase === "drawing" && view.drawingStartedAt != null;
  const startedAt = view?.drawingStartedAt ?? null;
  const serverNow = view?.serverNow ?? null;
  const durationMs = view?.durationMs ?? 0;
  const [sample, setSample] = useState<{ startedAt: number; value: number } | null>(null);

  useEffect(() => {
    if (!running || startedAt == null || serverNow == null) return;
    const offset = serverNow - Date.now();
    const id = window.setInterval(() => {
      setSample({
        startedAt,
        value: Math.max(0, startedAt + durationMs - (Date.now() + offset)),
      });
    }, 200);
    return () => window.clearInterval(id);
  }, [running, startedAt, serverNow, durationMs]);

  if (!running || startedAt == null) return null;
  if (sample && sample.startedAt === startedAt) return sample.value;
  return view?.remainingMs ?? 0;
}

export function Timer({
  remainingMs,
  totalMs,
  large = false,
}: {
  remainingMs: number;
  totalMs: number;
  large?: boolean;
}) {
  const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const ratio = totalMs <= 0 ? 0 : Math.max(0, Math.min(1, remainingMs / totalMs));
  const urgent = seconds > 0 && seconds <= 10;
  const label = seconds === 0 ? "Time is up" : `${seconds} seconds left`;
  return (
    <div className={`wd-timer${large ? " wd-timer-lg" : ""}${urgent ? " is-urgent" : ""}`} role="timer" aria-label={label}>
      <div className="wd-timer-ring" style={{ ["--wd-p" as string]: String(ratio) }} />
      <span className="wd-timer-num">{seconds}</span>
    </div>
  );
}

export function Prompt({ prompt, kicker }: { prompt: string; kicker?: string }) {
  return (
    <div className="wd-prompt-block">
      {kicker ? <p className="wd-kicker">{kicker}</p> : null}
      <h1 className="wd-prompt">{prompt}</h1>
    </div>
  );
}

function useDrawingUrl(drawingId: string) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    void fetch(`/api/winter-doodles/image?id=${encodeURIComponent(drawingId)}`, { cache: "force-cache" })
      .then((response) => (response.ok ? response.blob() : null))
      .then((blob) => {
        if (!blob || cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setUrl(null);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [drawingId]);
  return url;
}

function DoodleImage({ drawingId, alt }: { drawingId: string; alt: string }) {
  const url = useDrawingUrl(drawingId);
  if (!url) return <span className="wd-sketch-wait">Fetching doodle…</span>;
  // User doodles are blob URLs from our own image route, not static files.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={alt} />;
}

export function Gallery({
  cards,
  canVote,
  pendingId,
  onVote,
}: {
  cards: GalleryCard[];
  canVote: boolean;
  pendingId: string | null;
  onVote?: (drawingId: string) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = cards.find((card) => card.drawingId === openId) ?? null;

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (cards.length === 0) {
    return <p className="wd-muted">No pages came in.</p>;
  }

  return (
    <>
      <ul className="wd-grid" style={{ ["--wd-min" as string]: galleryMin(cards.length) }}>
        {cards.map((card, index) => {
          const named = card.artist != null;
          const alt = named ? `${card.artist}'s doodle` : `Doodle ${index + 1}`;
          return (
            <li key={card.drawingId} className={`wd-card${card.isYours ? " is-yours" : ""}`}>
              <span className="wd-pushpin" aria-hidden="true" />
              <div className="wd-torn">
                <button type="button" className="wd-thumb" onClick={() => setOpenId(card.drawingId)} aria-label={`Enlarge ${alt}`}>
                  <DoodleImage drawingId={card.drawingId} alt={alt} />
                </button>
                <div className="wd-card-foot">
                  {card.isYours ? <p className="wd-yours">Your page</p> : null}
                  {named ? (
                    <p className="wd-artist">
                      {card.artist}
                      {card.votes != null ? ` · ${card.votes} ${card.votes === 1 ? "vote" : "votes"}` : ""}
                    </p>
                  ) : null}
                  {canVote && !card.isYours && onVote ? (
                    <button
                      type="button"
                      className="wd-btn wd-btn-small"
                      disabled={pendingId != null}
                      onClick={() => onVote(card.drawingId)}
                    >
                      {pendingId === card.drawingId ? "Voting…" : "Vote"}
                    </button>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {open ? (
        <div className="wd-lightbox" role="dialog" aria-modal="true" aria-label="Enlarged doodle">
          <button type="button" className="wd-lightbox-backdrop" aria-label="Close enlarged doodle" onClick={() => setOpenId(null)} />
          <div className="wd-lightbox-card">
            <DoodleImage drawingId={open.drawingId} alt={open.artist ? `${open.artist}'s doodle` : "Doodle"} />
            <button type="button" className="wd-btn wd-btn-secondary" onClick={() => setOpenId(null)} autoFocus>
              Close
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}

export function pagesBesidesWinners(
  gallery: GalleryCard[] | null,
  winners: { drawingId: string }[] | null,
): GalleryCard[] {
  if (!gallery) return [];
  const shown = new Set((winners ?? []).map((winner) => winner.drawingId));
  return gallery.filter((card) => !shown.has(card.drawingId));
}

export function Winners({ winners }: { winners: WinnerCard[] }) {
  if (winners.length === 0) {
    return <p className="wd-lede">No pages came in this round.</p>;
  }
  const crowned = winners.some((winner) => winner.votes > 0);
  const tied = crowned && winners.length > 1;
  return (
    <div className="wd-winners">
      {crowned ? <p className="wd-kicker">{tied ? "Tied for top doodle" : "Top doodle"}</p> : null}
      <ul className="wd-winner-list">
        {winners.map((winner) => (
          <li key={winner.drawingId} className="wd-winner">
            {crowned ? <PrizeRibbon /> : null}
            <div className="wd-torn">
              <DoodleImage drawingId={winner.drawingId} alt={`${winner.artist}'s winning doodle`} />
              <p className="wd-winner-name">{winner.artist}</p>
              <p className="wd-winner-score">
                {winner.votes} {winner.votes === 1 ? "vote" : "votes"} · {winner.points} points
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function visualOrder(places: RankedPlayer[]): RankedPlayer[] {
  if (places.length !== 3) return places;
  const [first, second, third] = places;
  if (!first || !second || !third) return places;
  if (new Set(places.map((place) => place.rank)).size !== 3) return places;
  return [second, first, third];
}

function galleryMin(count: number): string {
  if (count <= 2) return "16rem";
  if (count <= 6) return "9.75rem";
  if (count <= 12) return "8.5rem";
  if (count <= 20) return "7.75rem";
  return "7rem";
}

export function Podium({ places, everyone }: { places: RankedPlayer[]; everyone: RankedPlayer[] }) {
  const ordered = visualOrder(places);
  return (
    <section className="wd-board" aria-label="Podium">
      {ordered.length === 0 ? <p className="wd-muted">Nobody scored this round.</p> : null}
      <ol className="wd-podium">
        {ordered.map((place) => (
          <li key={place.name} className={`wd-place wd-place-${Math.min(place.rank, 3)}${place.isYou ? " is-you" : ""}`}>
            <BinderClip brass={place.rank === 1} />
            <p className="wd-place-label">{ordinal(place.rank)}</p>
            <p className="wd-place-name">{place.name}</p>
            <p className="wd-place-score">{place.score} points</p>
          </li>
        ))}
      </ol>
      <h3 className="wd-subhead">Full board</h3>
      <ol className="wd-ranks">
        {everyone.map((player) => (
          <li key={player.name} className={player.isYou ? "is-you" : undefined}>
            <span className="wd-rank">{ordinal(player.rank)}</span>
            <span className="wd-rank-name">{player.name}</span>
            <span className="wd-rank-score">{player.score}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function liveMessage(view: PlayerView | null): string {
  if (!view) return "";
  if (view.phase === "lobby") return "Waiting for the host to start.";
  if (view.phase === "drawing") return `Draw ${view.prompt}.`;
  if (view.phase === "voting") return "Voting is open. Pick a favorite.";
  if (view.phase === "results") {
    const winners = view.winners ?? [];
    if (winners.length === 0 || winners.every((winner) => winner.votes === 0)) return "Results are up.";
    const names = winners.map((winner) => winner.artist).join(" and ");
    return names ? `Top doodle: ${names}.` : "Results are up.";
  }
  if (view.phase === "podium") return "Scores are up.";
  return "";
}
