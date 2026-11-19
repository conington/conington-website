import raw from "@/content/winter-games.json";

import { GameError } from "./errors";

export type Clue = {
  id: string;
  category: string;
  value: number;
  clue: string;
  answer: string;
  alternates: string[];
};

export type RaceSquare = "plain" | "candyCane" | "meltingSnowman" | "challenge";

export type RaceCard =
  | { type: "trivia"; text: string; answer: string; alternates: string[] }
  | { type: "name3"; text: string; examples: string[] };

export type WinterContent = {
  jeopardy: { categories: string[]; clues: Clue[] };
  survey: { prompts: string[] };
  snowman: { prompts: string[] };
  race: { layout: RaceSquare[]; challenges: RaceCard[] };
  bingo: { squares: string[] };
  boardError: string | null;
};

const SQUARES = new Set<RaceSquare>(["plain", "candyCane", "meltingSnowman", "challenge"]);

function slug(category: string, value: number): string {
  return `${category.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${value}`;
}

export function boardProblems(layout: readonly string[]): string[] {
  const problems: string[] = [];
  if (layout.length !== 30 || layout.some((square) => !SQUARES.has(square as RaceSquare))) {
    problems.push("The race board needs exactly 30 squares.");
    return problems;
  }
  const count = (kind: RaceSquare) => layout.filter((square) => square === kind).length;
  if (count("candyCane") !== 4 || count("meltingSnowman") !== 4 || count("challenge") !== 8 || count("plain") !== 14) {
    problems.push("Use 4 candy canes, 4 melting snowmen, 8 challenges, and 14 plain squares.");
  }
  if (layout[29] !== "plain") problems.push("Square 30 has to be a plain square.");
  let run = 0;
  let pairs = 0;
  for (const square of layout) {
    if (square === "plain") {
      run = 0;
      continue;
    }
    run += 1;
    if (run === 2) pairs += 1;
    if (run >= 3) problems.push("Don't put three special squares in a row.");
  }
  if (pairs > 2) problems.push("Spread the special squares out. Only two pairs can sit together.");
  return problems;
}

function load(): WinterContent {
  const clues: Clue[] = raw.jeopardy.clues.map((clue) => ({
    id: slug(clue.category, clue.value),
    category: clue.category,
    value: clue.value,
    clue: clue.clue,
    answer: clue.answer,
    alternates: clue.alternates ?? [],
  }));
  const challenges: RaceCard[] = raw.race.challenges.map((card) => {
    if (card.type === "trivia") {
      return { type: "trivia" as const, text: card.text, answer: card.answer ?? "", alternates: card.alternates ?? [] };
    }
    return { type: "name3" as const, text: card.text, examples: card.examples ?? [] };
  });
  const problems = boardProblems(raw.race.layout);
  return {
    jeopardy: { categories: raw.jeopardy.categories, clues },
    survey: { prompts: raw.survey.prompts },
    snowman: { prompts: raw.snowman.prompts },
    race: { layout: raw.race.layout as RaceSquare[], challenges },
    bingo: { squares: raw.bingo.squares },
    boardError: problems.length > 0 ? problems.join(" ") : null,
  };
}

export const CONTENT = load();

export function clueById(id: string): Clue {
  const clue = CONTENT.jeopardy.clues.find((item) => item.id === id);
  if (!clue) throw new GameError("That clue isn't on the board.", 400);
  return clue;
}
