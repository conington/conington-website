import assert from "node:assert/strict";

import { QUESTION_MS } from "./constants";
import { GameError } from "./errors";
import { assertHostCode } from "./host-code";
import {
  applyHostAction,
  freshState,
  joinPlayer,
  pointsFor,
  speedBonus,
  submitAnswer,
  submitWager,
} from "./logic";
import type { GameState } from "./logic";
import { QUESTIONS } from "./questions";
import { backendKind, memoryStoreAllowed, mutateGame, readGame, resetMemoryForTests } from "./store";
import { hostView, playerView } from "./views";

const ADA = "11111111-1111-4111-8111-111111111111";
const BEA = "22222222-2222-4222-8222-222222222222";
const CY = "33333333-3333-4333-8333-333333333333";

function setEnv(name: string, value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

function clearRedisEnv() {
  for (const name of [
    "KV_REST_API_URL",
    "KV_REST_API_TOKEN",
    "UPSTASH_REDIS_REST_URL",
    "UPSTASH_REDIS_REST_TOKEN",
    "VERCEL",
    "VERCEL_ENV",
    "TRIVIA_HOST_CODE",
  ]) {
    setEnv(name, undefined);
  }
}

async function act(fn: (state: GameState) => GameState): Promise<GameState> {
  await mutateGame((state) => {
    const next = fn(state);
    return { state: next, value: undefined };
  });
  return readGame();
}

async function rejects(fn: () => Promise<unknown>, status: number, pattern: RegExp) {
  await assert.rejects(fn, (error: unknown) => {
    assert.ok(error instanceof GameError);
    assert.equal(error.status, status);
    assert.match(error.message, pattern);
    return true;
  });
}

function assertHidden(payload: unknown, questionIndex: number) {
  const json = JSON.stringify(payload);
  const question = QUESTIONS[questionIndex];
  assert.equal(json.includes("correctIndex"), false, "correctIndex leaked");
  assert.equal(json.includes(question.funFact), false, "fun fact leaked");
  assert.equal(json.includes('"correct":true'), false);
  assert.equal(json.includes('"correct":false'), false);
  for (const id of [ADA, BEA, CY]) {
    const viewer = payload as { you?: { id?: string } | null };
    if (viewer.you?.id === id) continue;
    assert.equal(json.includes(id), false, `player id ${id} leaked`);
  }
}

function scoreOf(state: GameState, id: string): number {
  const player = state.players.find((entry) => entry.id === id);
  assert.ok(player);
  return player.score;
}

function testQuestions() {
  assert.equal(QUESTIONS.length, 10);
  assert.deepEqual(
    QUESTIONS.map((question) => ({
      category: question.category,
      prompt: question.prompt,
      options: [...question.options],
      correct: question.options[question.correctIndex],
      funFact: question.funFact,
      wager: question.wager,
    })),
    [
      {
        category: "Movies",
        prompt: "Which 1978 John Carpenter film introduced Michael Myers?",
        options: ["Halloween", "The Fog", "Christine", "Friday the 13th"],
        correct: "Halloween",
        funFact:
          "Michael's mask was a cheap Captain Kirk mask from a costume shop, painted white.",
        wager: false,
      },
      {
        category: "Movies",
        prompt: "In Hocus Pocus, what's the name of the boy turned into a black cat?",
        options: ["Max Dennison", "Thackery Binx", "Billy Butcherson", 'Ernie "Ice"'],
        correct: "Thackery Binx",
        funFact: "Binx the cat was voiced by Jason Marsden.",
        wager: false,
      },
      {
        category: "Candy",
        prompt: "Candy corn's original nickname was:",
        options: ["Chicken Feed", "Harvest Kernels", "Witch's Teeth", "Sugar Cobs"],
        correct: "Chicken Feed",
        funFact: "Much of America was farmland then, and the colors look like corn kernels.",
        wager: false,
      },
      {
        category: "Candy",
        prompt: "Which candy bar is named after the Mars family's favorite horse?",
        options: ["Milky Way", "Snickers", "Baby Ruth", "3 Musketeers"],
        correct: "Snickers",
        funFact: "Snickers came out in 1930.",
        wager: false,
      },
      {
        category: "Fall foods",
        prompt: "Botanically speaking, a pumpkin is a:",
        options: ["Vegetable", "Fruit", "Root", "Legume"],
        correct: "Fruit",
        funFact:
          "Pumpkins are a type of berry called a pepo, in the same family as cucumbers and watermelon.",
        wager: false,
      },
      {
        category: "Fall foods",
        prompt: "Which spice is NOT usually in pumpkin pie spice?",
        options: ["Cinnamon", "Nutmeg", "Ginger", "Cumin"],
        correct: "Cumin",
        funFact: "Starbucks launched the Pumpkin Spice Latte in 2003.",
        wager: false,
      },
      {
        category: "Monsters",
        prompt: "In Mary Shelley's 1818 novel, who is named Frankenstein?",
        options: ["The monster", "The scientist who creates the monster", "The village", "The castle"],
        correct: "The scientist who creates the monster",
        funFact: "Shelley started the story at 18, during a ghost-story contest with Lord Byron.",
        wager: false,
      },
      {
        category: "Monsters",
        prompt: "In Bram Stoker's Dracula, the Count's castle is in:",
        options: ["Bavaria", "Transylvania", "Tuscany", "Normandy"],
        correct: "Transylvania",
        funFact: "Dracula came out in 1897, and Stoker never visited Transylvania.",
        wager: false,
      },
      {
        category: "Halloween history",
        prompt: "Halloween traces back to which ancient Celtic festival?",
        options: ["Samhain", "Beltane", "Imbolc", "Lughnasadh"],
        correct: "Samhain",
        funFact: 'It\'s pronounced "SOW-in," and it marked the end of the harvest.',
        wager: false,
      },
      {
        category: "Halloween history",
        prompt:
          "Before pumpkins, what did people in Ireland and Scotland carve into jack-o'-lanterns?",
        options: ["Turnips", "Apples", "Cabbages", "Onions"],
        correct: "Turnips",
        funFact:
          "Irish immigrants brought the custom to America and switched to pumpkins, which are much easier to carve.",
        wager: true,
      },
    ],
  );
}

function testSpeedFormula() {
  assert.equal(speedBonus(0), 500);
  assert.equal(speedBonus(10_000), 250);
  assert.equal(speedBonus(QUESTION_MS - 1), 0);
  assert.equal(speedBonus(QUESTION_MS), 0);
  assert.equal(speedBonus(-5), 500);
}

function testBackendGuards() {
  clearRedisEnv();
  setEnv("NODE_ENV", "production");
  assert.equal(memoryStoreAllowed(), false);
  assert.equal(backendKind(), "unconfigured");

  setEnv("NODE_ENV", "development");
  setEnv("VERCEL", "1");
  assert.equal(memoryStoreAllowed(), false);
  assert.equal(backendKind(), "unconfigured");
  setEnv("VERCEL", undefined);
  setEnv("VERCEL_ENV", "preview");
  assert.equal(memoryStoreAllowed(), false);
  setEnv("VERCEL_ENV", undefined);
  assert.equal(backendKind(), "memory");

  setEnv("KV_REST_API_URL", "https://example.upstash.io");
  setEnv("KV_REST_API_TOKEN", "token");
  assert.equal(backendKind(), "redis");
  setEnv("KV_REST_API_URL", undefined);
  setEnv("KV_REST_API_TOKEN", undefined);

  setEnv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io");
  setEnv("UPSTASH_REDIS_REST_TOKEN", "token");
  assert.equal(backendKind(), "redis");
  setEnv("UPSTASH_REDIS_REST_URL", undefined);
  setEnv("UPSTASH_REDIS_REST_TOKEN", undefined);

  setEnv("KV_REST_API_URL", "https://example.upstash.io");
  setEnv("UPSTASH_REDIS_REST_TOKEN", "token");
  assert.equal(backendKind(), "redis");
  clearRedisEnv();
  setEnv("NODE_ENV", "development");

  setEnv("KV_REST_API_URL", "   ");
  setEnv("KV_REST_API_TOKEN", "token");
  assert.equal(backendKind(), "memory");
  clearRedisEnv();
  setEnv("NODE_ENV", "development");
}

function testHostCode() {
  clearRedisEnv();
  assert.throws(() => assertHostCode("anything"), (error: unknown) => {
    assert.ok(error instanceof GameError);
    assert.equal(error.status, 503);
    assert.match(error.message, /isn't configured yet/);
    return true;
  });
  setEnv("TRIVIA_HOST_CODE", "   ");
  assert.throws(() => assertHostCode("anything"), (error: unknown) => {
    assert.ok(error instanceof GameError);
    assert.equal(error.status, 503);
    return true;
  });
  setEnv("TRIVIA_HOST_CODE", "pumpkin");
  assert.throws(() => assertHostCode("squash"), (error: unknown) => {
    assert.ok(error instanceof GameError);
    assert.equal(error.status, 401);
    assert.match(error.message, /doesn't match/);
    return true;
  });
  assert.throws(() => assertHostCode("  "), (error: unknown) => {
    assert.ok(error instanceof GameError);
    assert.equal(error.status, 401);
    return true;
  });
  assert.doesNotThrow(() => assertHostCode(" pumpkin "));
  setEnv("TRIVIA_HOST_CODE", undefined);
}

async function testFullGame() {
  clearRedisEnv();
  setEnv("NODE_ENV", "development");
  assert.equal(backendKind(), "memory");
  resetMemoryForTests();

  await rejects(() => readGame().then(() => mutateGame(() => {
    throw new GameError("unused", 500);
  })), 500, /unused/);

  let now = 1_700_000_000_000;
  await act((state) => joinPlayer(state, "  Ada  ", now, ADA));
  await rejects(
    () => act((state) => joinPlayer(state, "ada", now, "dup")),
    409,
    /already grabbed/,
  );
  await rejects(
    () => act((state) => joinPlayer(state, "x".repeat(21), now, "long")),
    400,
    /20 characters/,
  );
  await act((state) => joinPlayer(state, "Bea", now + 1, BEA));
  await act((state) => joinPlayer(state, "Cy", now + 2, CY));

  const joined = await readGame();
  assert.equal(joined.players.length, 3);
  assert.equal(joined.players[0]?.name, "Ada");
  assert.deepEqual(
    joined.players.map((player) => player.id).sort(),
    [ADA, BEA, CY].sort(),
  );

  await rejects(
    () => act((state) => applyHostAction(state, "reveal", now)),
    400,
    /no open question/i,
  );

  now += 1_000;
  let state = await act((current) => applyHostAction(current, "start", now));
  assert.equal(state.phase, "question");
  assert.equal(state.questionIndex, 0);

  const hiddenPlayer = playerView(state, ADA, now);
  const hiddenHost = hostView(state, now);
  assertHidden(hiddenPlayer, 0);
  assertHidden(hiddenHost, 0);
  assert.deepEqual(hiddenPlayer.question?.options, [...QUESTIONS[0].options]);
  assert.equal(hiddenPlayer.question?.prompt, QUESTIONS[0].prompt);
  assert.equal(hiddenHost.reveal, null);
  assert.equal(hiddenPlayer.you?.correct, null);

  const q1Start = now;
  state = await act((current) => submitAnswer(current, ADA, QUESTIONS[0].correctIndex, q1Start));
  await rejects(
    () => act((current) => submitAnswer(current, ADA, 1, q1Start + 50)),
    409,
    /locked in/,
  );
  state = await act((current) => submitAnswer(current, BEA, QUESTIONS[0].correctIndex, q1Start + 10_000));
  state = await act((current) => submitAnswer(current, CY, 1, q1Start + 1_000));

  state = await act((current) => applyHostAction(current, "reveal", q1Start + QUESTION_MS));
  assert.equal(scoreOf(state, ADA), 1000);
  assert.equal(scoreOf(state, BEA), 750);
  assert.equal(scoreOf(state, CY), 0);
  const q1View = playerView(state, ADA, q1Start + QUESTION_MS);
  assert.equal(q1View.reveal?.correctIndex, QUESTIONS[0].correctIndex);
  assert.equal(q1View.reveal?.funFact, QUESTIONS[0].funFact);
  assert.equal(q1View.you?.points, 1000);
  assert.equal(q1View.you?.speedBonus, 500);
  assert.equal(q1View.leaderboard, null);
  assert.equal(q1View.you?.correct, true);
  assert.equal(playerView(state, CY, q1Start + QUESTION_MS).you?.correct, false);

  // Question 2: an answer on the exact deadline does not count.
  now = q1Start + 30_000;
  state = await act((current) => applyHostAction(current, "next", now));
  const q2Start = now;
  await rejects(
    () => act((current) => submitAnswer(current, CY, QUESTIONS[1].correctIndex, q2Start + QUESTION_MS)),
    400,
    /Time's up/,
  );
  state = await act((current) => submitAnswer(current, ADA, QUESTIONS[1].correctIndex, q2Start));
  state = await act((current) => submitAnswer(current, BEA, QUESTIONS[1].correctIndex, q2Start));
  state = await act((current) => applyHostAction(current, "reveal", q2Start + QUESTION_MS));
  assert.equal(scoreOf(state, ADA), 2000);
  assert.equal(scoreOf(state, BEA), 1750);
  assert.equal(scoreOf(state, CY), 0);
  assert.equal(state.questionIndex, 1);
  assert.equal(state.phase, "reveal");

  // Questions 3 through 9. Everyone who answers does so instantly and correctly.
  for (let index = 2; index <= 8; index += 1) {
    now += 25_000;
    state = await act((current) => applyHostAction(current, "next", now));
    assert.equal(state.questionIndex, index);
    assertHidden(playerView(state, BEA, now), index);
    assertHidden(hostView(state, now), index);
    for (const id of [ADA, BEA, CY]) {
      state = await act((current) => submitAnswer(current, id, QUESTIONS[index].correctIndex, now));
    }
    state = await act((current) => applyHostAction(current, "reveal", now + 1_000));
    if (index === 4) {
      const board = playerView(state, BEA, now + 1_000);
      assert.ok(board.leaderboard);
      assert.deepEqual(
        board.leaderboard.map((row) => row.name),
        ["Ada", "Bea", "Cy"],
      );
      assert.equal(board.leaderboard.find((row) => row.name === "Bea")?.isYou, true);
      assert.equal(board.leaderboard[0]?.rank, 1);
      assert.equal(hostView(state, now + 1_000).leaderboard?.length, 3);
      assert.equal(board.podium, null);
    } else {
      assert.equal(playerView(state, ADA, now + 1_000).leaderboard, null);
    }
  }

  assert.equal(state.questionIndex, 8);
  assert.equal(scoreOf(state, ADA), 9000);
  assert.equal(scoreOf(state, BEA), 8750);
  assert.equal(scoreOf(state, CY), 7000);

  await rejects(
    () => act((current) => applyHostAction(current, "next", now + 2_000)),
    400,
    /wager/,
  );
  state = await act((current) => applyHostAction(current, "open-wager", now + 2_000));
  assert.equal(state.phase, "wager");
  const wagerView = playerView(state, ADA, now + 2_000);
  assert.equal(wagerView.question?.category, "Halloween history");
  assert.equal(wagerView.question?.prompt, null);
  assert.equal(wagerView.question?.options, null);
  const wagerJson = JSON.stringify(wagerView);
  assert.equal(wagerJson.includes("Turnips"), false);
  assert.equal(wagerJson.includes("jack-o'-lanterns"), false);
  assert.equal(wagerJson.includes(QUESTIONS[9].funFact), false);
  assert.equal(JSON.stringify(hostView(state, now + 2_000)).includes("Turnips"), false);

  await rejects(
    () => act((current) => submitWager(current, CY, 7001)),
    400,
    /up to 7000/,
  );
  await rejects(
    () => act((current) => submitWager(current, ADA, 1.5)),
    400,
    /whole number/,
  );
  state = await act((current) => submitWager(current, ADA, 9000));
  state = await act((current) => submitWager(current, BEA, 1000));
  state = await act((current) => submitWager(current, CY, 7000));

  now += 5_000;
  state = await act((current) => applyHostAction(current, "show-question", now));
  assert.equal(state.phase, "question");
  assert.equal(state.questionIndex, 9);
  assert.equal(playerView(state, ADA, now).question?.prompt, QUESTIONS[9].prompt);
  assertHidden(playerView(state, ADA, now), 9);

  const wagerStart = now;
  state = await act((current) => submitAnswer(current, ADA, QUESTIONS[9].correctIndex, wagerStart));
  state = await act((current) => submitAnswer(current, BEA, 1, wagerStart + 100));
  state = await act((current) => applyHostAction(current, "reveal", wagerStart + 500));

  assert.equal(state.phase, "podium");
  assert.equal(scoreOf(state, ADA), 18000);
  assert.equal(scoreOf(state, BEA), 7750);
  assert.equal(scoreOf(state, CY), 0);
  const adaFinal = playerView(state, ADA, wagerStart + 500);
  assert.equal(adaFinal.you?.points, 9000);
  assert.equal(adaFinal.you?.speedBonus, null);
  assert.equal(adaFinal.you?.correct, true);
  assert.equal(playerView(state, BEA, wagerStart + 500).you?.points, -1000);
  assert.equal(playerView(state, CY, wagerStart + 500).you?.points, -7000);
  assert.equal(playerView(state, CY, wagerStart + 500).you?.correct, false);
  assert.ok(adaFinal.podium);
  assert.deepEqual(
    adaFinal.podium.places.map((place) => place.name),
    ["Ada", "Bea", "Cy"],
  );
  assert.equal(adaFinal.podium.everyone.length, 3);
  assert.equal(adaFinal.reveal?.funFact, QUESTIONS[9].funFact);
  assert.equal(adaFinal.leaderboard, null);

  const beforeReset = state.revision;
  state = await act((current) => applyHostAction(current, "reset", now + 10_000));
  assert.equal(state.phase, "lobby");
  assert.equal(state.players.length, 3);
  assert.equal(scoreOf(state, ADA), 0);
  assert.equal(scoreOf(state, BEA), 0);
  assert.equal(scoreOf(state, CY), 0);
  assert.ok(state.revision > beforeReset);
  assert.equal(Object.keys(state.answers).length, 0);
  assert.equal(Object.keys(state.wagers).length, 0);
}

async function testProductionReadRefuses() {
  clearRedisEnv();
  setEnv("NODE_ENV", "production");
  await assert.rejects(() => readGame(), (error: unknown) => {
    assert.ok(error instanceof GameError);
    assert.equal(error.status, 503);
    assert.match(error.message, /isn't set up yet/);
    return true;
  });
  assert.throws(() => resetMemoryForTests(), /not available/);
  setEnv("NODE_ENV", "development");
}

function testPointsHelperOnWager() {
  let state = freshState();
  const start = 5_000;
  state = {
    ...state,
    phase: "question",
    questionIndex: 9,
    questionStartedAt: start,
    players: [{ id: ADA, name: "Ada", score: 400, joinedAt: 1 }],
    wagers: { [ADA]: 400 },
    answers: { [ADA]: { optionIndex: 0, answeredAt: start } },
  };
  assert.equal(pointsFor(state, state.players[0]!), 400);

  state = {
    ...state,
    answers: { [ADA]: { optionIndex: 2, answeredAt: start } },
  };
  assert.equal(pointsFor(state, state.players[0]!), -400);

  state = { ...state, answers: {} };
  assert.equal(pointsFor(state, state.players[0]!), -400);
}

async function main() {
  testQuestions();
  testSpeedFormula();
  testBackendGuards();
  testHostCode();
  testPointsHelperOnWager();
  await testProductionReadRefuses();
  await testFullGame();
  console.log("fall trivia logic tests passed");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
