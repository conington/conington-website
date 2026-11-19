/** Fold case, spacing, accents, and one trailing s. */
export function foldAnswer(value: string): string {
  const folded = value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9°]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return folded.endsWith("s") ? folded.slice(0, -1) : folded;
}

function editDistance(left: string, right: string): number {
  if (Math.abs(left.length - right.length) > 2) return 3;
  const row = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    let previous = row[0] ?? 0;
    row[0] = i;
    for (let j = 1; j <= right.length; j += 1) {
      const current = row[j] ?? 0;
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      row[j] = Math.min((row[j] ?? 0) + 1, (row[j - 1] ?? 0) + 1, previous + cost);
      previous = current;
    }
  }
  return row[right.length] ?? 3;
}

export function answersMatch(given: string, expected: string, alternates: readonly string[] = []): boolean {
  const guess = foldAnswer(given);
  if (!guess) return false;
  const accepted = [expected, ...alternates].map(foldAnswer).filter(Boolean);
  return accepted.some((answer) => {
    if (guess === answer) return true;
    if (answer.length < 5 || guess.length < 5) return false;
    return editDistance(guess, answer) <= 1;
  });
}
