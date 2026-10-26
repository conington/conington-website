/**
 * Best-effort notice after a Promenade application is stored.
 * The applicant's response must not wait on this, and a failure here
 * must not change that response. Nothing in this file is public to the browser.
 */

const TIMEOUT_MS = 5_000;

const PRODUCT_SLOTS = ["productPhoto1", "productPhoto2", "productPhoto3"] as const;

export type PromenadeWebhookPhoto = {
  slot: "logo" | (typeof PRODUCT_SLOTS)[number];
  url: string;
};

/** Fields copied from the stored application, including the photo URLs that were saved. */
export type PromenadeWebhookSource = {
  id: string;
  submittedAt: string;
  firstName: string;
  lastName: string;
  email: string;
  businessName: string;
  phone: string;
  whatYouSell: string;
  website: string;
  facebook: string;
  instagram: string;
  otherSocial: string;
  vendorAgreement: "Yes";
  promotion: "Yes" | "No";
  spots: "1" | "2";
  photos: PromenadeWebhookPhoto[];
};

export type PromenadeWebhookPayload = {
  type: "promenade-application";
  id: string;
  submittedAt: string;
  firstName: string;
  lastName: string;
  email: string;
  businessName: string;
  phone: string;
  whatYouSell: string;
  website: string;
  facebook: string;
  instagram: string;
  otherSocial: string;
  logoUrl: string;
  productPhotoUrls: string[];
  vendorAgreement: "Yes";
  promotion: "Yes" | "No";
  spots: "1" | "2";
};

export type PromenadeWebhookTask = () => Promise<void>;

function envValue(name: string): string {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : "";
}

function publicPhotoUrl(url: string | undefined): string {
  if (!url) return "";
  if (url.startsWith("https://") || url.startsWith("http://")) return url;
  return "";
}

export function buildPromenadeWebhookPayload(source: PromenadeWebhookSource): PromenadeWebhookPayload {
  const logoUrl = publicPhotoUrl(source.photos.find((photo) => photo.slot === "logo")?.url);
  const productPhotoUrls = PRODUCT_SLOTS.flatMap((slot) => {
    const url = publicPhotoUrl(source.photos.find((photo) => photo.slot === slot)?.url);
    return url ? [url] : [];
  });
  return {
    type: "promenade-application",
    id: source.id,
    submittedAt: source.submittedAt,
    firstName: source.firstName,
    lastName: source.lastName,
    email: source.email,
    businessName: source.businessName,
    phone: source.phone,
    whatYouSell: source.whatYouSell,
    website: source.website,
    facebook: source.facebook,
    instagram: source.instagram,
    otherSocial: source.otherSocial,
    logoUrl,
    productPhotoUrls,
    vendorAgreement: source.vendorAgreement,
    promotion: source.promotion,
    spots: source.spots,
  };
}

function headerNameIsSafe(name: string): boolean {
  return /^[A-Za-z0-9-]+$/.test(name);
}

function keyIsHeaderSafe(key: string): boolean {
  return key.length > 0 && !/[\r\n\0]/.test(key);
}

/**
 * Authorization (any capitalization) is sent as `Bearer <key>`.
 * Any other header name receives the key unchanged.
 * Returns null when there is no key to send.
 */
export function promenadeWebhookAuthHeader(
  headerName: string,
  key: string,
): { name: string; value: string } | null {
  if (!keyIsHeaderSafe(key)) return null;
  const name = headerName.trim() || "Authorization";
  if (!headerNameIsSafe(name)) return null;
  if (name.toLowerCase() === "authorization") {
    return { name: "Authorization", value: `Bearer ${key}` };
  }
  return { name, value: key };
}

async function postPromenadeWebhook(payload: PromenadeWebhookPayload, fetchImpl: typeof fetch): Promise<void> {
  const url = envValue("PROMENADE_WEBHOOK_URL");
  if (!url) return;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const auth = promenadeWebhookAuthHeader(
    envValue("PROMENADE_WEBHOOK_KEY_HEADER") || "Authorization",
    envValue("PROMENADE_WEBHOOK_KEY"),
  );
  if (auth) headers[auth.name] = auth.value;
  const response = await fetchImpl(url, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  await response.body?.cancel().catch(() => undefined);
  if (!response.ok) {
    console.error("promenade webhook failed", response.status);
  }
}

/**
 * Schedules the notice after the response. `schedule` is `after` from `next/server`
 * in the route, and a test double locally. No-ops when PROMENADE_WEBHOOK_URL is unset.
 * Scheduling and delivery both swallow errors so a webhook problem cannot fail the submit.
 */
export function queuePromenadeWebhook(
  source: PromenadeWebhookSource,
  schedule: (task: PromenadeWebhookTask) => void,
  fetchImpl: typeof fetch = fetch,
): void {
  if (!envValue("PROMENADE_WEBHOOK_URL")) return;
  try {
    const payload = buildPromenadeWebhookPayload(source);
    schedule(async () => {
      try {
        await postPromenadeWebhook(payload, fetchImpl);
      } catch (error) {
        console.error("promenade webhook failed", error instanceof Error ? error.name : "error");
      }
    });
  } catch (error) {
    console.error("promenade webhook failed", error instanceof Error ? error.name : "error");
  }
}
