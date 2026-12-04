import assert from "node:assert/strict";

import { RequestError } from "./client";
import { joinErrorMessage } from "./join-error";

assert.equal(joinErrorMessage(new RequestError("Someone already has that name. Add a letter to make it yours.", 409)), "That name's taken. Pick another.");
assert.equal(
  joinErrorMessage(new RequestError("The race is full.", 409)),
  "The race is full. Ask the host to click Remove on a racer, then click Join the race.",
);
assert.equal(joinErrorMessage(new RequestError("The race already started.", 409)), "This race already started. You can join the next one.");
assert.equal(joinErrorMessage(new RequestError("Can't reach the board. Trying again…", 0)), "Can't reach the board. Click Join the race to try again.");
assert.equal(joinErrorMessage(new TypeError("Failed to fetch")), "Can't reach the board. Click Join the race to try again.");
assert.equal(joinErrorMessage(new RequestError("Type your name first.", 400)), "Type your name first.");
const full = joinErrorMessage(new RequestError("The race is full.", 409));
const started = joinErrorMessage(new RequestError("The race already started.", 409));
assert.ok(!/tap/i.test(full) && !/tap/i.test(started));
assert.ok(!/clear the room/i.test(started), "a latecomer must not be told to wipe the current race");
assert.ok(/Remove/.test(full), "the full-race line names the host's Remove control");

console.log("ok - join errors have a plain way forward, never say tap, and never ask to clear a live race");
