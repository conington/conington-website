import { createHmac, timingSafeEqual } from "crypto";

import { isCharacterId, type CharacterId } from "./characters";

export const QUEST_VOTE_COOKIE = "quest_vote";
export const PREVIEW_VOTE_COOKIE = "quest_vote_preview_test";

const VOTER_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isVoterId(value: unknown): value is string {
  return typeof value === "string" && VOTER_ID.test(value);
}

export type VoteCookie = {
  voterId: string;
  choice: CharacterId;
};

function mac(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function signVoteCookie(vote: VoteCookie, secret: string): string {
  const payload = `${vote.voterId}.${vote.choice}`;
  return `${payload}.${mac(payload, secret)}`;
}

export function readVoteCookie(token: string | undefined, secret: string): VoteCookie | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [voterId, choice, signature] = parts;
  if (!voterId || !choice || !signature || !isVoterId(voterId) || !isCharacterId(choice)) return null;
  const payload = `${voterId}.${choice}`;
  const expected = mac(payload, secret);
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  return { voterId, choice };
}
