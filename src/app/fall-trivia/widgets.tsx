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

export function FlipReadout({ value, label }: { value: string; label: string }) {
  return (
    <span className="ft-flip">
      <span className="ft-sr">{label}</span>
      <span className="ft-flip-row" aria-hidden="true">
        {value.split("").map((char, index) => (
          <span key={`${value}-${index}`} className={/\d/.test(char) ? "ft-flip-digit" : "ft-flip-mark"}>
            {char}
          </span>
        ))}
      </span>
    </span>
  );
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
  const sweep = (1 - ratio) * 360;
  const ticks = Array.from({ length: 20 }, (_, index) => {
    const angle = (index / 20) * Math.PI * 2 - Math.PI / 2;
    const inner = index % 5 === 0 ? 28 : 31.5;
    const outer = 35.5;
    return {
      x1: 40 + Math.cos(angle) * inner,
      y1: 40 + Math.sin(angle) * inner,
      x2: 40 + Math.cos(angle) * outer,
      y2: 40 + Math.sin(angle) * outer,
      major: index % 5 === 0,
    };
  });

  return (
    <div
      className={`ft-clock${large ? " ft-clock-lg" : ""}${urgent ? " is-urgent" : ""}`}
      role="timer"
      aria-label={`${seconds} seconds left`}
    >
      <svg viewBox="0 0 80 80" aria-hidden="true">
        <circle cx="40" cy="40" r="37" className="ft-clock-face" />
        <circle cx="40" cy="40" r="37" className="ft-clock-rim" />
        {ticks.map((tick) => (
          <line
            key={`${tick.x1}-${tick.y1}`}
            x1={tick.x1}
            y1={tick.y1}
            x2={tick.x2}
            y2={tick.y2}
            className={tick.major ? "ft-clock-tick is-major" : "ft-clock-tick"}
          />
        ))}
        <line
          x1="40"
          y1="40"
          x2="40"
          y2="11"
          className="ft-clock-hand"
          transform={`rotate(${sweep} 40 40)`}
        />
        <circle cx="40" cy="40" r="2.2" className="ft-clock-hub" />
      </svg>
      <span className="ft-clock-num" aria-hidden="true">
        {seconds}
      </span>
    </div>
  );
}

export function Chyron({
  category,
  questionNumber,
  questionCount,
  remaining,
  totalMs,
  largeClock = false,
}: {
  category: string | undefined;
  questionNumber: number | null;
  questionCount: number;
  remaining: number | null;
  totalMs: number;
  largeClock?: boolean;
}) {
  return (
    <div className="ft-chyron">
      <p>
        <span className="ft-cat">{category}</span>
        <span className="ft-qnum">
          Question {questionNumber} of {questionCount}
        </span>
      </p>
      {remaining != null ? <Timer remainingMs={remaining} totalMs={totalMs} large={largeClock} /> : null}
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
    <div className="ft-panel">
      <span className="ft-screw ft-screw-nw" aria-hidden="true" />
      <span className="ft-screw ft-screw-ne" aria-hidden="true" />
      <span className="ft-screw ft-screw-sw" aria-hidden="true" />
      <span className="ft-screw ft-screw-se" aria-hidden="true" />
      <ul className="ft-buzzers">
      {options.map((option, index) => {
        const isPicked = picked === index;
        const isCorrect = correctIndex === index;
        const isWrong = isPicked && correctIndex != null && !isCorrect;
        const isDim = correctIndex != null && !isCorrect && !isWrong;
        const className = [
          "ft-buzzer",
          isCorrect ? "is-correct" : "",
          isWrong ? "is-wrong" : "",
          isPicked && correctIndex == null ? "is-picked" : "",
          isDim ? "is-dim" : "",
        ]
          .filter(Boolean)
          .join(" ");
        return (
          <li key={option} className="ft-buzzer-slot">
            <button
              type="button"
              className={className}
              disabled={disabled || !onPick}
              onClick={onPick ? () => onPick(index) : undefined}
              aria-pressed={isPicked}
            >
              <span className="ft-cap" aria-hidden="true">
                {LETTERS[index]}
              </span>
              <span className="ft-choice">
                {isCorrect ? <span className="ft-sr">Correct answer. </span> : null}
                {isPicked ? <span className="ft-sr">Your pick. </span> : null}
                <span className="ft-sr">{LETTERS[index]}. </span>
                {option}
              </span>
            </button>
          </li>
        );
      })}
      </ul>
    </div>
  );
}

export function Leaderboard({ title, rows }: { title: string; rows: RankedPlayer[] }) {
  return (
    <section className="ft-scoreboard" aria-label={title}>
      <h2 className="ft-board-title">{title}</h2>
      <ol className="ft-ranks">
        {rows.map((row) => (
          <li key={row.name} className={row.isYou ? "is-you" : undefined}>
            <span className="ft-rank">{ordinal(row.rank)}</span>
            <span className="ft-rank-name">
              {row.name}
              {row.isYou ? <span className="ft-you-tag"> (you)</span> : null}
            </span>
            <FlipReadout value={row.score.toLocaleString("en-US")} label={`${row.score.toLocaleString("en-US")} points`} />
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
    { player: places[1], height: "ft-step-2" },
    { player: places[0], height: "ft-step-1" },
    { player: places[2], height: "ft-step-3" },
  ].filter((slot): slot is { player: RankedPlayer; height: string } => Boolean(slot.player));

  return (
    <section className="ft-winners" aria-label="Final podium">
      <h1 className="ft-title">The winners</h1>
      {slots.length > 0 ? (
        <div className="ft-riser">
          {slots.map((slot) => (
            <div key={slot.player.name} className={`ft-step ${slot.height}`}>
              <p className="ft-step-place">{ordinal(slot.player.rank)}</p>
              <p className="ft-step-name">
                {slot.player.name}
                {slot.player.isYou ? <span className="ft-you-tag"> (you)</span> : null}
              </p>
              <p className="ft-step-score">{slot.player.score.toLocaleString("en-US")}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="ft-lede">Nobody joined this show.</p>
      )}
      <Leaderboard title="Full board" rows={everyone} />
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
    <>
      <div className={`ft-result ${you?.correct ? "is-correct" : "is-miss"}`}>
        <p className="ft-verdict">
          {you?.correct ? <RightMark /> : null}
          {headline}
        </p>
        {you ? (
          <p className="ft-points">
            <FlipReadout value={formatPoints(points)} label={`${formatPoints(points)} points`} />
            <span className="ft-points-unit">points</span>
          </p>
        ) : null}
        {speed != null ? (
          <p className="ft-muted">
            500 for the answer{speed > 0 ? ` + ${speed.toLocaleString("en-US")} for speed` : ""}
          </p>
        ) : null}
        <p className="ft-answer-line">The answer is {correctText ? correctText.charAt(0).toLowerCase() + correctText.slice(1) : ""}.</p>
      </div>
      <DidYouKnow fact={reveal.funFact} />
    </>
  );
}

export function DidYouKnow({ fact }: { fact: string }) {
  return (
    <aside className="ft-dyk">
      <Paperclip />
      <p className="ft-dyk-label">Did you know?</p>
      <p className="ft-dyk-fact">{fact}</p>
    </aside>
  );
}

function RightMark() {
  return (
    <svg className="ft-check" viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="14" fill="#145c34" />
      <path d="M8.5 16.5 13.5 21.5 23.5 10.5" fill="none" stroke="#f4efe4" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Paperclip() {
  return (
    <svg className="ft-clip" viewBox="0 0 48 88" aria-hidden="true">
      <path
        d="M34 22c0-8.2-5.6-14-12.4-14S9.2 13.8 9.2 22v42c0 9.4 6.6 16 15.2 16s15.2-6.6 15.2-16V28.5c0-5.6-3.8-9.6-8.6-9.6s-8.6 4-8.6 9.6V58"
        fill="none"
        stroke="currentColor"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function liveMessage(view: PlayerView | null): string {
  if (!view) return "Loading the game.";
  if (view.phase === "lobby") return "Waiting in the studio.";
  if (view.phase === "wager") {
    return `Final question. Double or nothing. The category is ${view.question?.category ?? "hidden"}.`;
  }
  if (view.phase === "podium") return "Final standings are up.";
  if (view.phase === "reveal" && view.leaderboard) return "Question 5 results and the scoreboard are up.";
  if (view.phase === "reveal") return `Question ${view.questionNumber ?? ""} revealed.`;
  if (view.you?.answerIndex != null) return `Locked in for question ${view.questionNumber ?? ""}.`;
  return `Question ${view.questionNumber ?? ""} of ${view.questionCount}.`;
}
