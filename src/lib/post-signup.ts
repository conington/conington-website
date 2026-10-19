/** Sender group for The CONington Post. The form id and the group id are the same. */
export const SENDER_GROUP_ID = "bDkvjB";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type SignupStatus = "subscribed" | "already";

export class SignupError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "SignupError";
  }
}

function envValue(name: string): string | undefined {
  return process.env[name];
}

/** The native form is shown only when a token is configured. The value stays on the server. */
export function postSignupEnabled(): boolean {
  return Boolean(envValue("SENDER_API_TOKEN"));
}

/**
 * Dry-run is only for an explicit preview or development deploy.
 * Production, and any server whose deploy env is unset, never invents a subscriber.
 */
export function postSignupDryRun(): boolean {
  if (envValue("SENDER_API_DRY_RUN") !== "1") return false;
  const env = envValue("VERCEL_ENV");
  return env === "preview" || env === "development";
}

export function normalizeSignupEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !EMAIL.test(email)) return null;
  return email;
}

type SenderFetch = (path: string, body: unknown) => Promise<{ status: number; body: unknown }>;

function messageText(body: unknown): string {
  if (!body || typeof body !== "object") return "";
  const message = (body as { message?: unknown }).message;
  return typeof message === "string" ? message.toLowerCase() : "";
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function alreadyOnRecord(status: number, body: unknown): boolean {
  const text = messageText(body);
  return status === 409 || status === 422 || text.includes("already") || text.includes("taken") || text.includes("exists");
}

function groupOutcome(body: unknown, email: string): SignupStatus | "invalid" | "missing" {
  const message =
    body && typeof body === "object" ? (body as { message?: unknown }).message : undefined;
  const record = message && typeof message === "object" ? (message as Record<string, unknown>) : {};
  const matches = (list: string[]) => list.some((item) => item.toLowerCase() === email);
  if (matches(stringList(record.subscribers_with_group_already))) return "already";
  if (matches(stringList(record.subscribers_added_to_group))) return "subscribed";
  if (matches(stringList(record.invalid_emails))) return "invalid";
  if (matches(stringList(record.non_existing_subscribers))) return "missing";
  const success = body && typeof body === "object" ? (body as { success?: unknown }).success : undefined;
  if (success === true) return "subscribed";
  return "missing";
}

async function defaultSenderFetch(path: string, body: unknown): Promise<{ status: number; body: unknown }> {
  const token = envValue("SENDER_API_TOKEN");
  if (!token) throw new SignupError("Signup isn't available yet.", 503);
  const response = await fetch(`https://api.sender.net/v2${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  let parsed: unknown = null;
  try {
    parsed = await response.json();
  } catch {
    parsed = null;
  }
  return { status: response.status, body: parsed };
}

/**
 * Create the subscriber, then make sure they are on the Post group.
 * `trigger_automation` stays false so this request does not fire a campaign.
 */
export async function subscribeToPost(
  email: string,
  senderFetch: SenderFetch = defaultSenderFetch,
): Promise<SignupStatus> {
  if (!postSignupEnabled()) throw new SignupError("Signup isn't available yet.", 503);
  if (postSignupDryRun()) {
    if (email.startsWith("fail@")) throw new SignupError("Signup is down for a minute. Please try again.", 503);
    if (email.startsWith("already@")) return "already";
    return "subscribed";
  }

  const created = await senderFetch("/subscribers", {
    email,
    groups: [SENDER_GROUP_ID],
    trigger_automation: false,
  });
  const createdOk = created.status >= 200 && created.status < 300 && !alreadyOnRecord(created.status, created.body);
  if (!createdOk && !alreadyOnRecord(created.status, created.body)) {
    throw new SignupError("Signup is down for a minute. Please try again.", 502);
  }

  const grouped = await senderFetch(`/subscribers/groups/${SENDER_GROUP_ID}`, {
    subscribers: [email],
    trigger_automation: false,
  });
  if (grouped.status < 200 || grouped.status >= 300) {
    if (createdOk) return "subscribed";
    throw new SignupError("Signup is down for a minute. Please try again.", 502);
  }
  const outcome = groupOutcome(grouped.body, email);
  if (outcome === "invalid") throw new SignupError("That email doesn't look right.", 400);
  if (outcome === "missing") {
    if (createdOk) return "subscribed";
    throw new SignupError("Signup is down for a minute. Please try again.", 502);
  }
  // A subscriber we just created can already be in the group from that create call.
  if (createdOk) return "subscribed";
  return outcome;
}
