/** Plain join-form copy. Every 409 or network failure must leave the form usable and say what to do next. */

export function joinErrorMessage(err: unknown): string {
  const status = err && typeof err === "object" && "status" in err ? Number((err as { status?: unknown }).status) : null;
  const raw = err instanceof Error ? err.message : "";
  const text = raw.trim();
  if (status === 0 || /can't reach|network|failed to fetch|Load failed/i.test(text)) {
    return "Can't reach the board. Click Join the race to try again.";
  }
  if (/already has that name|name'?s taken|name is taken/i.test(text)) {
    return "That name's taken. Pick another.";
  }
  // The host has a per-racer Remove control under Host tools, including in the lobby.
  if (/race is full|room is full/i.test(text)) {
    return "The race is full. Ask the host to click Remove on a racer, then click Join the race.";
  }
  if (/already started/i.test(text)) {
    return "This race already started. You can join the next one.";
  }
  if (text) return text;
  return "Could not join. Click Join the race to try again.";
}
