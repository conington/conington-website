"use client";

import { useEffect, useState } from "react";

import { formatPoints, ordinal } from "@/lib/fall-trivia/format";
import type { PlayerView, RankedPlayer } from "@/lib/fall-trivia/view-types";

const LETTERS = ["A", "B", "C", "D"] as const;

type CountdownSource = {
  phase: string;
  questionStartedAt: number | null;
  serverNow: number;
  durationMs: number;
  remainingMs: number | null;
};

export function useCountdown(view: CountdownSource | null): number | null {
  const running = view?.phase === "question" && view.questionStartedAt != null;
  const startedAt = view?.questionStartedAt ?? null;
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
  const urgent = seconds > 0 && seconds <= 5;
  return (
    <div className={`ft-timer${large ? " ft-timer-lg" : ""}${urgent ? " is-urgent" : ""}`} role="timer" aria-label={`${seconds} seconds left`}>
      <div className="ft-timer-ring" style={{ ["--ft-p" as string]: String(ratio) }} />
      <span className="ft-timer-num">{seconds}</span>
    </div>
  );
}

export function Options({
  options,
  picked,
  correctIndex,
  disabled,
  onPick,
}: {
  options: string[];
  picked: number | null;
  correctIndex: number | null;
  disabled: boolean;
  onPick?: (index: number) => void;
}) {
  return (
    <ul className="ft-options">
      {options.map((option, index) => {
        const isPicked = picked === index;
        const isCorrect = correctIndex === index;
        const isWrong = isPicked && correctIndex != null && !isCorrect;
        const className = [
          "ft-option",
          isCorrect ? "is-correct" : "",
          isWrong ? "is-wrong" : "",
          isPicked && correctIndex == null ? "is-picked" : "",
        ]
          .filter(Boolean)
          .join(" ");
        return (
          <li key={option}>
            <button
              type="button"
              className={className}
              disabled={disabled || !onPick}
              onClick={onPick ? () => onPick(index) : undefined}
              aria-pressed={isPicked}
            >
              <span className="ft-letter">{LETTERS[index]}</span>
              <span>{option}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function Leaderboard({ title, rows }: { title: string; rows: RankedPlayer[] }) {
  return (
    <section className="ft-board" aria-label={title}>
      <h2 className="ft-title ft-title-sm">{title}</h2>
      <ol className="ft-ranks">
        {rows.map((row) => (
          <li key={row.name} className={row.isYou ? "is-you" : undefined}>
            <span className="ft-rank">{ordinal(row.rank)}</span>
            <span className="ft-rank-name">
              {row.name}
              {row.isYou ? " (you)" : ""}
            </span>
            <span className="ft-rank-score">{row.score.toLocaleString("en-US")}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Podium({
  places,
  everyone,
}: {
  places: RankedPlayer[];
  everyone: RankedPlayer[];
}) {
  const slots = [
    { player: places[1], height: "ft-place-2" },
    { player: places[0], height: "ft-place-1" },
    { player: places[2], height: "ft-place-3" },
  ].filter((slot): slot is { player: RankedPlayer; height: string } => Boolean(slot.player));

  return (
    <section className="ft-board" aria-label="Final podium">
      <h2 className="ft-title ft-title-sm">Final podium</h2>
      {slots.length > 0 ? (
        <div className="ft-podium">
          {slots.map((slot) => (
            <div key={slot.player.name} className={`ft-place ${slot.height}`}>
              <p className="ft-place-label">{ordinal(slot.player.rank)}</p>
              <p className="ft-place-name">
                {slot.player.name}
                {slot.player.isYou ? " (you)" : ""}
              </p>
              <p className="ft-place-score">{slot.player.score.toLocaleString("en-US")}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="ft-lede">Nobody joined this round.</p>
      )}
      <Leaderboard title="Everyone" rows={everyone} />
    </section>
  );
}

export function ResultBanner({ view }: { view: PlayerView }) {
  const you = view.you;
  const reveal = view.reveal;
  const options = view.question?.options;
  if (!reveal || !options) return null;
  const correctText = options[reveal.correctIndex] ?? "";
  let headline = "No answer locked in";
  if (you?.correct) headline = "That's right";
  else if (you && you.answerIndex != null) headline = "Not this time";
  const points = you?.points ?? 0;
  const speed = you?.correct && you.speedBonus != null && view.scoring === "speed" ? you.speedBonus : null;

  return (
    <div className={`ft-result ${you?.correct ? "is-correct" : "is-miss"}`}>
      <p className="ft-kicker">{headline}</p>
      {you ? <p className="ft-points">{formatPoints(points)} points</p> : null}
      {speed != null ? (
        <p className="ft-muted">
          500 for the answer{speed > 0 ? ` + ${speed.toLocaleString("en-US")} for speed` : ""}
        </p>
      ) : null}
      <p className="ft-answer-line">The answer is {correctText}.</p>
      <p className="ft-fact">
        <span>Fun fact. </span>
        {reveal.funFact}
      </p>
    </div>
  );
}

export function liveMessage(view: PlayerView | null): string {
  if (!view) return "Loading the game.";
  if (view.phase === "lobby") return "Waiting in the lobby.";
  if (view.phase === "wager") {
    return `Final question. Place a wager. The category is ${view.question?.category ?? "hidden"}.`;
  }
  if (view.phase === "podium") return "Final standings are up.";
  if (view.phase === "reveal" && view.leaderboard) return "Question 5 results and the leaderboard are up.";
  if (view.phase === "reveal") return `Question ${view.questionNumber ?? ""} revealed.`;
  if (view.you?.answerIndex != null) return `Locked in for question ${view.questionNumber ?? ""}.`;
  return `Question ${view.questionNumber ?? ""} of ${view.questionCount}.`;
}
