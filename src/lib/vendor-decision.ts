/**
 * Server side of the Approve and Reject buttons in the vendor application
 * emails. The email script (PROMENADE_WEBHOOK_URL) holds the applications and
 * sends the emails; asking it from our server means it no longer matters which
 * Google account the person tapping the button is signed in to.
 */

// A decision takes the script about 5 seconds, longer when it is waiting its turn.
const TIMEOUT_MS = 40_000;

export type VendorDecision = { t: string; d: "approve" | "reject"; w: string };

export type VendorDecisionReply =
  | { state: "ready"; business: string; person: string; email: string }
  /** `sent` is false when there was nothing to do, such as a vendor already decided. */
  | { state: "done"; sent: boolean; title: string; message: string };

export function readVendorDecision(value: unknown): VendorDecision | null {
  if (!value || typeof value !== "object") return null;
  const { t, d, w } = value as Record<string, unknown>;
  if (typeof t !== "string" || !/^[0-9a-f-]{36}$/i.test(t)) return null;
  if (d !== "approve" && d !== "reject") return null;
  if (typeof w !== "string" || !/^[a-z]{1,20}$/.test(w)) return null;
  return { t, d, w };
}

function readReply(value: unknown): VendorDecisionReply | null {
  if (!value || typeof value !== "object") return null;
  const r = value as Record<string, unknown>;
  const text = (key: string) => (typeof r[key] === "string" ? r[key] : "");
  if (r.state === "ready") return { state: "ready", business: text("business"), person: text("person"), email: text("email") };
  if (r.state === "done") return { state: "done", sent: r.sent === true, title: text("title"), message: text("message") };
  return null;
}

/** "look" only reads. "decide" emails the vendor; the script never does that twice. */
export async function askVendorScript(
  action: "look" | "decide",
  decision: VendorDecision,
  fetchImpl: typeof fetch = fetch,
): Promise<VendorDecisionReply> {
  const url = process.env.PROMENADE_WEBHOOK_URL?.trim();
  if (!url) throw new Error("PROMENADE_WEBHOOK_URL is not set");
  const response = await fetchImpl(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "promenade-decision", action, ...decision }),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const reply = response.ok ? readReply(await response.json()) : null;
  if (!reply) throw new Error(`unexpected answer from the email script (${response.status})`);
  return reply;
}
