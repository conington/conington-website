import { createHash, randomBytes } from "node:crypto";
import { Redis } from "@upstash/redis";
import { revalidateTag, unstable_cache } from "next/cache";
import { GAME_TYPE_LABELS, LISTINGS, type GameType, type Listing, type ListingCategory } from "@/data/gaming-listings";
import { detectFeed, type ApprovedListing, type Feed, type FeedCheck } from "@/lib/calendar-feeds";
import { easternCalendarDay } from "@/lib/eastern-day";
import { readRedisCredentials } from "@/lib/fall-trivia/store";
import { geocodePlace } from "@/lib/geocode";
import { hostKey } from "@/lib/listing-host";
import { easternTimestamp } from "@/lib/promenade-time";
import {
  DAYS,
  parseSubmittedSchedule,
  realDate,
  scheduleLine,
  type Nth,
  type Repeats,
  type ScheduleFields,
} from "@/lib/submission-schedule";

// Games sent in through "Add your game". Each one is stored here, and the
// email about it carries a private link where Shaun approves or rejects it.
// Approved listings are kept in Redis and join the calendar right away, with
// no deploy. The submitter's email address is only ever in the email, never
// stored here, and nobody but CONington is emailed.

export class SubmissionError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "SubmissionError";
  }
}

const DOWN = "Couldn't reach the calendar's storage. Try again in a minute.";
const PENDING_TTL_SECONDS = 60 * 60 * 24 * 180;
const APPROVED_TAG = "calendar-approved";
const EMAIL_TIMEOUT_MS = 10_000;

export type Submission = {
  name: string;
  type: string;
  gameType: string;
  city: string;
  schedule: string;
  cost: string;
  link: string;
  notes: string;
  submittedAt: string;
};

export type Status = "pending" | "approved" | "rejected" | "removed";

/** What the review page edits. */
export type Draft = {
  name: string;
  category: ListingCategory;
  venue: string;
  address: string;
  city: string;
  cost: string;
  link: string;
  note: string;
  /** "tabletop" uses gameTypes; "other" is a game night that isn't tabletop. */
  games: "tabletop" | "other";
  gameTypes: GameType[];
  schedule: ScheduleFields;
  useFeed: boolean;
};

type StoredRecord = {
  id: string;
  status: Status;
  submission: Submission;
  draft?: Draft;
  /** The host's own calendar an approved listing pulls from. */
  feed?: Feed;
};

let client: Redis | null = null;
let clientKey = "";

function redis(): Redis {
  const found = readRedisCredentials();
  if (!found) throw new SubmissionError(DOWN, 503);
  const key = `${found.url}\n${found.token}`;
  if (!client || clientKey !== key) {
    client = new Redis({ url: found.url, token: found.token, signal: () => AbortSignal.timeout(6000) });
    clientKey = key;
  }
  return client;
}

// Previews and local runs never touch the live calendar.
function root(): string {
  return process.env.VERCEL_ENV === "production" ? "calendar-submissions:live:" : "calendar-submissions:preview:";
}

function sha(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

// Only a hash of the link's secret is stored, so the database alone can't
// be used to approve anything.
function recordKey(token: string): string {
  return `${root()}item:${sha(token)}`;
}
function approvedKey(): string {
  return `${root()}approved`;
}

async function guarded<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof SubmissionError) throw error;
    throw new SubmissionError(DOWN, 503);
  }
}

/** Caps how many games one connection can send in. */
export async function allowSubmission(ip: string): Promise<void> {
  await guarded(async () => {
    const r = redis();
    const key = `${root()}rl:${sha(`${readRedisCredentials()?.token}:${ip}`).slice(0, 24)}`;
    const hits = await r.incr(key);
    if (hits === 1) await r.expire(key, 3600);
    if (hits > 10) throw new SubmissionError("That's a lot of submissions at once. Please try again in an hour.", 429);
  });
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

function webLink(value: unknown): string | null {
  const raw = text(value, 2000);
  try {
    const url = new URL(raw);
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".") ? url.toString() : null;
  } catch {
    return null;
  }
}

// Too long is said out loud, never cut: the email is all CONington sees.
function field(value: unknown, max: number, label: string): string {
  const full = text(value, 20_000);
  if (full.length > max) throw new SubmissionError(`Please shorten the ${label} (${max} characters at most).`, 400);
  return full;
}

export function parseSubmission(body: Record<string, unknown>): Submission {
  const link = webLink(body["Link"]);
  const out: Submission = {
    name: field(body["Name"], 120, "name"),
    type: text(body["Type"], 60),
    gameType: text(body["Game Type"], 60),
    city: field(body["City"], 200, "city"),
    schedule: field(body["Schedule / date"], 500, "schedule"),
    cost: field(body["Cost"], 80, "cost"),
    link: link ?? "",
    notes: field(body["Notes"], 4000, "notes"),
    submittedAt: easternTimestamp(new Date()),
  };
  if (!out.name || !out.city || !out.schedule) throw new SubmissionError("Please fill in the name, city and schedule.", 400);
  if (!link) throw new SubmissionError("Please check the link. It should start with https://", 400);
  return out;
}

/** Saves a submission and returns the secret for its review link. */
export async function saveSubmission(submission: Submission): Promise<string> {
  const token = randomBytes(24).toString("base64url");
  const slug = hostKey(submission.name).replace(/ /g, "-").slice(0, 50) || "game";
  const record: StoredRecord = { id: `sent-${slug}-${randomBytes(3).toString("hex")}`, status: "pending", submission };
  await guarded(() => redis().set(recordKey(token), JSON.stringify(record), { ex: PENDING_TTL_SECONDS }));
  return token;
}

function siteOrigin(): string {
  if (process.env.VERCEL_ENV === "production") return "https://conington.org";
  return process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000";
}

// The only address this ever emails.
const INBOX = "shaunsmith@conington.org";
export const SENDER_MESSAGE_URL = "https://api.sender.net/v2/message/send";

function html(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    // Sender fills in {{name}} style blanks. What a host typed is never one.
    .replace(/[{}]/g, (c) => `&#${c.charCodeAt(0)};`);
}

export type EmailResult = { state: "sent" | "refused" | "unclear"; code?: number };

/**
 * Emails the submission to CONington through Sender, from the server so the
 * review link never passes through the submitter's browser. (FormSubmit only
 * takes forms sent by a browser.) The secret sits after the #, which browsers
 * don't send to servers or analytics.
 */
export async function emailSubmission(submission: Submission, contact: string, token: string, url: string): Promise<EmailResult> {
  const key = process.env.SENDER_API_TOKEN?.trim();
  if (!key) return { state: "refused" };
  const review = `${siteOrigin()}/calendar-review#${token}`;
  const rows: [string, string][] = [
    ["Name", submission.name],
    ["Type", submission.type],
    ["Game type", submission.gameType],
    ["City", submission.city],
    ["Schedule", submission.schedule],
    ["Cost", submission.cost],
    ["Link", submission.link],
    ["Their email", contact],
    ["Notes", submission.notes],
    ["Sent", submission.submittedAt],
  ];
  const cell = "border:1px solid #ddd;padding:8px;text-align:left;vertical-align:top";
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        from: { email: INBOX, name: "CONington Gaming Calendar" },
        to: { email: INBOX, name: "CONington" },
        subject: `Gaming Calendar submission: ${submission.name.replace(/[{}]/g, "")}`,
        text: `Approve or reject: ${review}\n\n${rows.map(([k, v]) => `${k}: ${(v || "Not given").replace(/[{}]/g, "")}`).join("\n")}`,
        html: `<div style="font-family:Arial,sans-serif;font-size:16px;color:#111">
<p>Someone sent in a game for the calendar.</p>
<p><a href="${review}" style="display:inline-block;background:#ea4383;color:#fff;padding:14px 24px;font-weight:bold;text-decoration:none">Approve or reject</a></p>
<table style="border-collapse:collapse;width:100%">${rows
          .map(([k, v]) => `<tr><th style="${cell};white-space:nowrap">${k}</th><td style="${cell}">${html(v || "Not given")}</td></tr>`)
          .join("")}</table>
<p style="font-size:13px;color:#555">Button not working? Copy this link: ${review}</p>
</div>`,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(EMAIL_TIMEOUT_MS),
    });
    const body = (await res.json().catch(() => null)) as { success?: unknown } | null;
    if (res.ok && String(body?.success) === "true") return { state: "sent" };
    console.error("calendar submission email refused", res.status);
    return { state: "refused", code: res.status };
  } catch (error) {
    console.error("calendar submission email failed", error instanceof Error ? error.name : "error");
    return { state: "unclear" };
  }
}

export async function dropSubmission(token: string): Promise<void> {
  await redis().del(recordKey(token)).catch(() => undefined);
}

const TOKEN_RE = /^[A-Za-z0-9_-]{32}$/;

async function readRecord(token: unknown): Promise<{ token: string; record: StoredRecord }> {
  const missing = new SubmissionError("This review link doesn't work. It may be old, or cut short in the email.", 404);
  if (typeof token !== "string" || !TOKEN_RE.test(token)) throw missing;
  const raw = await guarded(() => redis().get<StoredRecord | string>(recordKey(token)));
  if (!raw) throw missing;
  return { token, record: typeof raw === "string" ? (JSON.parse(raw) as StoredRecord) : raw };
}

// "3143 Harrison Ave, Cincinnati, OH 45211" or just "Lexington".
export function splitPlace(raw: string): { address: string; city: string } {
  const clean = raw.replace(/,?\s*(usa|united states)$/i, "").replace(/\s+\d{5}(-\d{4})?$/, "").trim();
  const parts = clean.split(",").map((p) => p.trim()).filter(Boolean);
  const last = parts[parts.length - 1] ?? "";
  if (parts.length >= 2 && /^[A-Za-z]{2}$/.test(last)) {
    return { address: parts.slice(0, -2).join(", "), city: `${parts[parts.length - 2]}, ${last.toUpperCase()}` };
  }
  const spaced = clean.match(/^([A-Za-z .'-]+)\s+([A-Z]{2})$/);
  if (spaced) return { address: "", city: `${spaced[1]}, ${spaced[2]}` };
  // A town with no state: use the one already on the calendar, if any.
  const known = LISTINGS.find((l) => l.city.toLowerCase().startsWith(`${clean.toLowerCase()}, `));
  return { address: "", city: known?.city ?? clean };
}

export function draftFrom(submission: Submission, today: string): Draft {
  const type = submission.type.toLowerCase();
  const game = (Object.keys(GAME_TYPE_LABELS) as GameType[]).find((k) => GAME_TYPE_LABELS[k] === submission.gameType);
  const fromTitle = parseSubmittedSchedule(submission.schedule, today);
  return {
    name: submission.name,
    category: type.includes("convention") ? "convention" : type.includes("store") ? "store" : "community",
    venue: "",
    ...splitPlace(submission.city),
    cost: submission.cost || "See link for cost",
    link: submission.link,
    note: submission.notes.slice(0, 300),
    games: "tabletop",
    gameTypes: game ? [game] : [],
    schedule: fromTitle,
    useFeed: false,
  };
}

/** Listings that may already cover this game. */
function lookalikes(draft: Draft, others: Listing[]): string[] {
  const name = hostKey(draft.name);
  const bare = (link: string) => link.toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/[/?#]+$/, "");
  return others
    .filter((l) => {
      const other = hostKey(`${l.name} ${l.venue ?? ""}`);
      return bare(l.link) === bare(draft.link) || (name.length >= 5 && (other.includes(name) || name.includes(hostKey(l.name))));
    })
    .slice(0, 5)
    .map((l) => `${l.name} (${l.city}): ${l.schedule}`);
}

export type ReviewData = {
  status: Status;
  submission: Submission;
  draft: Draft;
  lookalikes: string[];
  listingId: string;
};

export async function loadReview(token: unknown): Promise<ReviewData> {
  const { record } = await readRecord(token);
  const draft = record.draft ?? draftFrom(record.submission, record.submission.submittedAt.slice(0, 10));
  const others = [...LISTINGS, ...(await readApproved())].filter((l) => l.id !== record.id);
  return {
    status: record.status,
    submission: record.submission,
    draft,
    lookalikes: lookalikes(draft, others),
    listingId: record.id,
  };
}

/** A calendar we can read behind the link, unless another listing pulls it. */
async function freeFeed(link: string, record: StoredRecord): Promise<FeedCheck | null> {
  const id = record.id;
  // A calendar already in use is kept when it's down or empty just now.
  const kept = record.feed && record.draft?.link === link ? { feed: record.feed, count: 0, titles: [] } : null;
  const found = (await detectFeed(link)) ?? kept;
  if (!found) return null;
  const taken = (await readApproved()).some((l) => l.id !== id && l.feed?.url === found.feed.url);
  return taken ? null : found;
}

export async function checkLink(token: unknown, link: unknown): Promise<FeedCheck | null> {
  const { record } = await readRecord(token);
  const url = webLink(link);
  return url ? freeFeed(url, record) : null;
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function dateField(value: unknown): string {
  const raw = text(value, 10);
  const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m && realDate(Number(m[1]), Number(m[2]), Number(m[3])) ? raw : "";
}

function parseDraft(value: unknown): Draft {
  const d = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const s = (d.schedule && typeof d.schedule === "object" ? d.schedule : {}) as Record<string, unknown>;
  const need = (ok: unknown, message: string) => {
    if (!ok) throw new SubmissionError(message, 400);
  };
  const repeats = (["weekly", "monthly", "once", "none"] as Repeats[]).find((r) => r === s.repeats);
  const time = (v: unknown) => (typeof v === "string" && TIME_RE.test(v) ? v : "");
  const schedule: ScheduleFields = {
    repeats: repeats ?? "none",
    days: DAYS.filter((day) => Array.isArray(s.days) && s.days.includes(day)),
    nth: ([1, 2, 3, 4] as Nth[]).find((n) => n === s.nth) ?? 1,
    date: dateField(s.date),
    endDate: dateField(s.endDate),
    startTime: time(s.startTime),
    endTime: time(s.endTime),
    text: text(s.text, 200),
  };
  const link = webLink(d.link);
  const draft: Draft = {
    name: text(d.name, 120),
    category: (["convention", "store", "community"] as const).find((c) => c === d.category) ?? "community",
    venue: text(d.venue, 120),
    address: text(d.address, 160),
    city: text(d.city, 80),
    cost: text(d.cost, 80) || "See link for cost",
    link: link ?? "",
    note: text(d.note, 300),
    games: d.games === "other" ? "other" : "tabletop",
    gameTypes: (Object.keys(GAME_TYPE_LABELS) as GameType[]).filter((g) => Array.isArray(d.gameTypes) && d.gameTypes.includes(g)),
    schedule,
    useFeed: d.useFeed === true && schedule.repeats !== "once",
  };
  need(draft.name, "Add a name.");
  need(/^[^,]+, [A-Z]{2}$/.test(draft.city), "Write the city as Town, ST. For example: Covington, KY");
  need(link, "Check the link. It should start with https://");
  if (repeats === "weekly") need(schedule.days.length > 0, "Pick at least one day.");
  if (repeats === "monthly") need(schedule.days.length === 1, "Pick one day for a monthly game.");
  if (repeats === "once") {
    need(schedule.date, "Add the date.");
    need(!schedule.endDate || schedule.endDate >= schedule.date, "The last day is before the first day.");
  }
  if (schedule.repeats === "none") need(schedule.text, "Write what visitors should see for the schedule.");
  return draft;
}

export function buildListing(id: string, draft: Draft, today: string, point: { lat: number; lng: number } | null): Listing {
  const s = draft.schedule;
  return {
    id,
    name: draft.name,
    category: draft.category,
    city: draft.city,
    venue: [draft.venue, draft.address].filter(Boolean).join(", ") || undefined,
    schedule: scheduleLine(s),
    days: s.repeats === "weekly" ? s.days : undefined,
    monthlyOn: s.repeats === "monthly" ? { day: s.days[0], nth: s.nth } : undefined,
    date: s.repeats === "once" ? `${s.date}T${s.startTime || "00:00"}:00` : undefined,
    endDate: s.repeats === "once" && s.endDate ? `${s.endDate}T${s.endTime || "23:59"}:00` : undefined,
    startsOn: (s.repeats === "weekly" || s.repeats === "monthly") && s.date ? s.date : undefined,
    cost: draft.cost,
    link: draft.link,
    note: draft.note || undefined,
    // An empty list means "not a tabletop game" to the filters.
    gameTypes: draft.games === "other" ? [] : draft.gameTypes.length > 0 ? draft.gameTypes : undefined,
    lat: point?.lat,
    lng: point?.lng,
    checkedOn: today,
  };
}

async function writeRecord(token: string, record: StoredRecord): Promise<void> {
  // Approved ones never expire, so the same link can always take them down.
  const options = record.status === "approved" ? undefined : { ex: PENDING_TTL_SECONDS };
  await redis().set(recordKey(token), JSON.stringify(record), options);
}

export type ApproveResult = { listing: Listing; pulled: number | null; placed: "address" | "town" | "none" };

export async function approve(token: unknown, value: unknown): Promise<ApproveResult> {
  const { token: secret, record } = await readRecord(token);
  const draft = parseDraft(value);
  const [exact, town, found] = await Promise.all([
    draft.address ? geocodePlace(`${draft.address}, ${draft.city}`) : null,
    geocodePlace(draft.city),
    draft.useFeed ? freeFeed(draft.link, record) : null,
  ]);
  const listing: ApprovedListing = {
    ...buildListing(record.id, draft, easternCalendarDay(), exact ?? town),
    ...(found ? { feed: found.feed } : {}),
  };
  await guarded(async () => {
    await writeRecord(secret, { ...record, status: "approved", draft, feed: found?.feed });
    await redis().hset(approvedKey(), { [record.id]: JSON.stringify(listing) });
  });
  revalidateTag(APPROVED_TAG, { expire: 0 });
  return { listing, pulled: found ? found.count : null, placed: exact ? "address" : town ? "town" : "none" };
}

/** Rejects a submission, or takes an approved one off the calendar. */
export async function takeDown(token: unknown): Promise<Status> {
  const { token: secret, record } = await readRecord(token);
  const status: Status = record.status === "approved" || record.status === "removed" ? "removed" : "rejected";
  await guarded(async () => {
    await redis().hdel(approvedKey(), record.id);
    await writeRecord(secret, { ...record, status });
  });
  revalidateTag(APPROVED_TAG, { expire: 0 });
  return status;
}

async function readApproved(): Promise<ApprovedListing[]> {
  return guarded(async () => {
    const all = await redis().hgetall<Record<string, ApprovedListing | string>>(approvedKey());
    return Object.values(all ?? {})
      .map((v) => (typeof v === "string" ? (JSON.parse(v) as ApprovedListing) : v))
      .sort((a, b) => a.id.localeCompare(b.id));
  });
}

const readApprovedCached = unstable_cache(readApproved, ["calendar-approved-v1"], {
  revalidate: 300,
  tags: [APPROVED_TAG],
});

/** Approved listings for the calendar. Storage trouble never breaks the page. */
export async function getApprovedListings(): Promise<ApprovedListing[]> {
  if (!readRedisCredentials()) return [];
  try {
    return await readApprovedCached();
  } catch {
    console.error("approved calendar listings unavailable");
    return [];
  }
}
