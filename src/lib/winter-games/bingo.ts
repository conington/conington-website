import { CONTENT } from "./content";

const LINES = [
  [0, 1, 2, 3, 4],
  [5, 6, 7, 8, 9],
  [10, 11, 12, 13, 14],
  [15, 16, 17, 18, 19],
  [20, 21, 22, 23, 24],
  [0, 5, 10, 15, 20],
  [1, 6, 11, 16, 21],
  [2, 7, 12, 17, 22],
  [3, 8, 13, 18, 23],
  [4, 9, 14, 19, 24],
  [0, 6, 12, 18, 24],
  [4, 8, 12, 16, 20],
];

export function completedLines(marks: readonly boolean[]): number {
  return LINES.filter((line) => line.every((index) => marks[index])).length;
}

export function freshCard(random: () => number = Math.random): { squares: string[]; marks: boolean[] } {
  const pool = [...CONTENT.bingo.squares];
  for (let index = pool.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    const current = pool[index];
    pool[index] = pool[swap] ?? "";
    pool[swap] = current ?? "";
  }
  const squares = pool.slice(0, 24);
  squares.splice(12, 0, "FREE");
  const marks = squares.map((_, index) => index === 12);
  return { squares, marks };
}
