"use client";

import { useState } from "react";
import { CalendarPanel } from "@/components/CalendarPanel";
import type { GameType } from "@/data/gaming-listings";

// "Find me a game": three taps (what, when, who) that set the calendar's
// filters. The answers stay on this device; nothing is sent anywhere.

export type QuizAnswers = {
  game: GameType | "all";
  when: "today" | "week";
  who: "new" | "kids" | "any";
};

type Choice<T> = { value: T; label: string; hint?: string };

const GAME_CHOICES: Choice<QuizAnswers["game"]>[] = [
  { value: "board", label: "Board games" },
  { value: "ttrpg", label: "Tabletop RPGs", hint: "D&D, Pathfinder and more" },
  { value: "card", label: "Card games", hint: "Magic, Pokemon, Lorcana" },
  { value: "miniatures", label: "Minis and wargames" },
  { value: "larp", label: "LARP" },
  { value: "all", label: "Anything" },
];
const WHEN_CHOICES: Choice<QuizAnswers["when"]>[] = [
  { value: "today", label: "Today" },
  { value: "week", label: "This week" },
];
const WHO_CHOICES: Choice<QuizAnswers["who"]>[] = [
  { value: "new", label: "I'm new to it", hint: "Nights that welcome new players" },
  { value: "kids", label: "Bringing kids", hint: "Nights for kids, teens or families" },
  { value: "any", label: "I've played before" },
];

const STEPS = ["What do you want to play?", "When?", "Who's coming?"] as const;

export const QUIZ_DONE_KEY = "conington-calendar-quiz";

/** True once this device has finished or skipped the quiz. */
export function quizDone(): boolean {
  try {
    return window.localStorage.getItem(QUIZ_DONE_KEY) !== null;
  } catch {
    return true;
  }
}

export function markQuizDone() {
  try {
    window.localStorage.setItem(QUIZ_DONE_KEY, "1");
  } catch {
    // Private mode: the quiz may show again next visit, which is fine.
  }
}

export function CalendarQuiz({
  open,
  onClose,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  onDone: (answers: QuizAnswers) => void;
}) {
  const [step, setStep] = useState(0);
  const [game, setGame] = useState<QuizAnswers["game"]>("all");
  const [when, setWhen] = useState<QuizAnswers["when"]>("week");

  function close() {
    markQuizDone();
    setStep(0);
    onClose();
  }

  function finish(who: QuizAnswers["who"]) {
    markQuizDone();
    setStep(0);
    onDone({ game, when, who });
  }

  return (
    <CalendarPanel
      open={open}
      title="Find me a game"
      onClose={close}
      footer={
        <div className="flex items-center justify-between gap-3">
          <p className="font-mono text-xs text-paper/60" aria-live="polite">
            Step {step + 1} of 3
          </p>
          {step > 0 ? (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              className="font-display min-h-12 border-2 border-paper/60 px-4 text-lg tracking-widest text-paper uppercase hover:bg-paper hover:text-ink"
            >
              Back
            </button>
          ) : (
            <button
              type="button"
              onClick={close}
              className="font-display min-h-12 border-2 border-paper/60 px-4 text-lg tracking-widest text-paper uppercase hover:bg-paper hover:text-ink"
            >
              Skip
            </button>
          )}
        </div>
      }
    >
      <h3 className="font-display text-2xl tracking-[0.08em] text-pink uppercase sm:text-3xl">{STEPS[step]}</h3>
      <p className="mt-1 text-sm text-paper/60">Three taps. Your answers stay on this device.</p>
      {step === 0 && (
        <ChoiceList
          name="game"
          choices={GAME_CHOICES}
          onPick={(value) => {
            setGame(value);
            setStep(1);
          }}
        />
      )}
      {step === 1 && (
        <ChoiceList
          name="when"
          choices={WHEN_CHOICES}
          onPick={(value) => {
            setWhen(value);
            setStep(2);
          }}
        />
      )}
      {step === 2 && <ChoiceList name="who" choices={WHO_CHOICES} onPick={finish} />}
    </CalendarPanel>
  );
}

function ChoiceList<T extends string>({
  name,
  choices,
  onPick,
}: {
  name: string;
  choices: Choice<T>[];
  onPick: (value: T) => void;
}) {
  return (
    <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2" data-quiz-step={name}>
      {choices.map((c) => (
        <li key={c.value}>
          <button
            type="button"
            onClick={() => onPick(c.value)}
            className="flex min-h-14 w-full flex-col items-start justify-center border-2 border-paper/60 px-4 py-2 text-left text-paper hover:border-paper hover:bg-paper hover:text-ink"
          >
            <span className="font-display text-xl leading-tight tracking-widest uppercase">{c.label}</span>
            {c.hint && <span className="text-sm opacity-70">{c.hint}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}
