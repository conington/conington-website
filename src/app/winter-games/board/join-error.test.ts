import assert from "node:assert/strict";

import { RequestError } from "./client";
import { joinErrorMessage } from "./join-error";

assert.equal(joinErrorMessage(new RequestError("Someone already has that name. Add a letter to make it yours.", 409)), "That name's taken. Pick another.");
assert.equal(joinErrorMessage(new RequestError("The race is full.", 409)), "The race is full. Ask the host to make room, then click Join the race.");
assert.equal(joinErrorMessage(new RequestError("The race already started.", 409)), "The race already started. Ask the host to clear the room, then click Join the race.");
assert.equal(joinErrorMessage(new RequestError("Can't reach the board. Trying again…", 0)), "Can't reach the board. Click Join the race to try again.");
assert.equal(joinErrorMessage(new TypeError("Failed to fetch")), "Can't reach the board. Click Join the race to try again.");
assert.equal(joinErrorMessage(new RequestError("Type your name first.", 400)), "Type your name first.");
assert.ok(!/tap/i.test(joinErrorMessage(new RequestError("The race is full.", 409))));
assert.ok(!/tap/i.test(joinErrorMessage(new RequestError("Can't reach the board. Trying again…", 0))));

console.log("ok - join errors have a plain way forward and never say tap");
