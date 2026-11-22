import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { BINGO_SYMBOLS, dealCard, drawSymbol, FREE_ID, isBingo, symbolLabel, validCalled, validCard } from "./bingo";
import { BINGO_CALLER_KEY, BINGO_STORAGE_KEY } from "./storage";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");

function iconIds(): string[] {
  const source = readFileSync(join(root, "app/winter-games/bingo/bingo-icons.tsx"), "utf8");
  const block = source.slice(source.indexOf("const ICONS"));
  return [...block.matchAll(/^\s{2}"?([a-z-]+)"?: /gm)].map((match) => match[1]);
}

function testSymbols() {
  const ids: string[] = BINGO_SYMBOLS.map((symbol) => symbol.id);
  assert.equal(ids.length, 44);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual([...iconIds()].sort(), [...ids].sort(), "every symbol has a picture");
  for (const symbol of BINGO_SYMBOLS) assert.equal(symbol.label, symbol.label.toUpperCase());
  assert.equal(symbolLabel("snowman"), "SNOWMAN");
  assert.equal(symbolLabel("nope"), "");
}

function testCard() {
  const card = dealCard(() => 0.37);
  assert.equal(card.cells.length, 25);
  assert.equal(card.cells[12], FREE_ID);
  assert.equal(card.marks[12], true);
  const picked = card.cells.filter((id) => id !== FREE_ID);
  assert.equal(new Set(picked).size, 24);
  assert.ok(validCard(card));
  assert.equal(validCard({ cells: card.cells, marks: card.marks.map(() => false) }), false);
  assert.equal(validCard({ cells: card.cells.slice(1), marks: card.marks }), false);
  assert.equal(validCard(null), false);
  // Two players get different cards.
  let seed = 3;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  assert.notDeepEqual(dealCard(random).cells, dealCard(random).cells);
}

function testLines() {
  const quiet = Array.from({ length: 25 }, (_, index) => index === 12);
  assert.equal(isBingo(quiet), false);
  for (const line of [
    [0, 1, 2, 3, 4],
    [2, 7, 12, 17, 22],
    [0, 6, 12, 18, 24],
    [4, 8, 12, 16, 20],
  ]) {
    const marks = [...quiet];
    for (const index of line) marks[index] = true;
    assert.equal(isBingo(marks), true, line.join());
    marks[line[0] === 12 ? line[1] : line[0]] = false;
    assert.equal(isBingo(marks), false);
  }
}

function testCaller() {
  let seed = 17;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const called: string[] = [];
  for (let i = 0; i < BINGO_SYMBOLS.length; i += 1) {
    const next = drawSymbol(called, random);
    assert.ok(next);
    assert.equal(called.includes(next), false);
    called.push(next);
    assert.ok(validCalled(called));
  }
  assert.equal(drawSymbol(called, random), null);
  assert.equal(validCalled(["snowman", "snowman"]), false);
  assert.equal(validCalled(["not-a-symbol"]), false);
}

function testStandalone() {
  // Bingo lives in the browser only. It must not lean on any other Winter Games code.
  assert.notEqual(BINGO_STORAGE_KEY, BINGO_CALLER_KEY);
  for (const file of ["app/winter-games/bingo/bingo-app.tsx", "app/winter-games/bingo/caller-app.tsx", "lib/winter-bingo/bingo.ts"]) {
    const source = readFileSync(join(root, file), "utf8");
    const imports = [...source.matchAll(/from "([^"]+)"/g)].map((match) => match[1]);
    for (const path of imports) {
      assert.ok(
        path === "react" || path.startsWith("./") || path.startsWith("@/lib/winter-bingo/"),
        `${file} imports ${path}`,
      );
    }
    assert.equal(/fetch\(|\/api\//.test(source), false, `${file} talks to the server`);
  }
}

testSymbols();
testCard();
testLines();
testCaller();
testStandalone();
console.log("winter bingo tests passed");
