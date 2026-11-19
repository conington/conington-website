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

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function digitsToWords(token: string): string {
  const number = Number(token);
  if (!Number.isInteger(number) || number < 0 || number > 99) return token;
  if (number < 20) return ONES[number] ?? token;
  const tens = TENS[Math.floor(number / 10)] ?? token;
  const ones = number % 10;
  return ones === 0 ? tens : `${tens} ${ONES[ones]}`;
}

function wordsToDigits(text: string): string {
  let next = ` ${text} `;
  for (let number = 99; number >= 0; number -= 1) {
    const words = digitsToWords(String(number));
    if (words === String(number)) continue;
    next = next.replaceAll(` ${words} `, ` ${number} `);
  }
  return next.replace(/\s+/g, " ").trim();
}

function numberForms(text: string): string[] {
  const digits = wordsToDigits(text);
  const words = text.replace(/\b\d+\b/g, (token) => digitsToWords(token)).replace(/\s+/g, " ").trim();
  return [...new Set([text, digits, words])];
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
  const guesses = numberForms(guess);
  const accepted = [expected, ...alternates].map(foldAnswer).filter(Boolean);
  return accepted.some((answer) => {
    const forms = numberForms(answer);
    if (guesses.some((form) => forms.includes(form))) return true;
    if (answer.length < 5 || guess.length < 5) return false;
    return editDistance(guess, answer) <= 1;
  });
}
