import assert from "node:assert/strict";

import { freshPlay, isPlayGame, isPlayState, PLAY_GAMES, PlayError, setActive, SLEIGH_KART_CANT_JOIN_YET, SLEIGH_KART_EMPTY_LINE, sleighKartBarShouldGlow, sleighKartLobbyEmptyLine } from "./play";

const start = freshPlay();
assert.equal(start.active, "waiting");
assert.ok(isPlayState(start));
assert.deepEqual([...PLAY_GAMES], ["waiting", "board", "trivia", "doodles"]);
assert.equal(isPlayGame("bingo"), false, "Bingo stays standalone");

const board = setActive(start, "board", 10);
assert.equal(board.active, "board");
assert.equal(board.revision, 1);
assert.equal(setActive(board, "board", 20), board, "same game is a no-op");
const trivia = setActive(board, "trivia", 30);
assert.equal(trivia.revision, 2);
assert.throws(() => setActive(trivia, "bingo", 40), PlayError);
assert.throws(() => setActive(trivia, undefined, 40), PlayError);
assert.equal(isPlayState({ active: "nope", revision: 1, changedAt: 1 }), false);

assert.equal(sleighKartLobbyEmptyLine(null), SLEIGH_KART_EMPTY_LINE);
assert.equal(sleighKartLobbyEmptyLine("board"), SLEIGH_KART_EMPTY_LINE);
assert.equal(sleighKartLobbyEmptyLine("waiting"), SLEIGH_KART_CANT_JOIN_YET);
assert.equal(sleighKartLobbyEmptyLine("trivia"), SLEIGH_KART_CANT_JOIN_YET);
assert.equal(sleighKartLobbyEmptyLine("doodles"), SLEIGH_KART_CANT_JOIN_YET);
assert.equal(SLEIGH_KART_CANT_JOIN_YET, "Players can't join yet. Click Sleigh Kart above.");
assert.equal(sleighKartBarShouldGlow("waiting"), true);
assert.equal(sleighKartBarShouldGlow("board"), false);
assert.equal(sleighKartBarShouldGlow("trivia"), false);
assert.equal(sleighKartBarShouldGlow(null), false);
assert.ok(!/tap/i.test(SLEIGH_KART_CANT_JOIN_YET));

console.log("winter play tests passed");

