import {
  MAX_PHOTO_BYTES,
  MAX_PHOTO_TOTAL_BYTES,
  MAX_PHOTOS,
  PHOTO_SLOTS,
  type AllowedPhotoType,
  type PhotoSlot,
  type PromenadeProblem,
  type PromenadeText,
  normalizePhotoType,
  validatePromenadeText,
} from "@/lib/promenade-fields";

export type PromenadePhoto = {
  slot: PhotoSlot;
  mimeType: AllowedPhotoType;
  base64: string;
};

export type PromenadeSubmission = PromenadeText & {
  photos: PromenadePhoto[];
};

export class PromenadeError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "PromenadeError";
  }
}

function envValue(name: string): string {
  return (process.env[name] || "").trim();
}

/**
 * Submissions stay closed until the Apps Script URL, shared secret, sheet id,
 * and photos folder id are all set. The page must not pretend a missing
 * backend accepted an application.
 */
export function promenadeApplicationsOpen(): boolean {
  return Boolean(
    envValue("PROMENADE_SCRIPT_URL") &&
      envValue("PROMENADE_SCRIPT_SECRET") &&
      envValue("PROMENADE_SHEET_ID") &&
      envValue("PROMENADE_PHOTOS_FOLDER_ID"),
  );
}

/** Preview deploys can show the form for a screenshot. Production ignores the flag. */
export function promenadeFormPreviewRequested(preview: string | undefined): boolean {
  return preview === "form" && process.env.VERCEL_ENV === "preview";
}

function textField(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

function checked(form: FormData, name: string): boolean {
  return textField(form, name) === "yes";
}

async function readPhoto(
  form: FormData,
  slot: PhotoSlot,
  label: string,
): Promise<{ ok: true; photo: PromenadePhoto | null } | PromenadeProblem> {
  const value = form.get(slot);
  if (value == null || typeof value === "string") return { ok: true, photo: null };
  if (typeof value !== "object" || !("arrayBuffer" in value) || !("size" in value)) {
    return { ok: true, photo: null };
  }
  const file = value as File;
  if (!file.size) return { ok: true, photo: null };
  if (file.size > MAX_PHOTO_BYTES) {
    return {
      ok: false,
      field: slot,
      error: `${label} is still too big. Please choose a different photo.`,
    };
  }
  const mimeType = normalizePhotoType(file.type || "", file.name || "");
  if (!mimeType) {
    return {
      ok: false,
      field: slot,
      error: `${label}: we can't use that photo. Please choose a JPG or PNG.`,
    };
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  return {
    ok: true,
    photo: { slot, mimeType, base64: bytes.toString("base64") },
  };
}

export async function parsePromenadeForm(
  form: FormData,
): Promise<{ ok: true; value: PromenadeSubmission } | PromenadeProblem> {
  const text = validatePromenadeText({
    firstName: textField(form, "firstName"),
    lastName: textField(form, "lastName"),
    email: textField(form, "email"),
    confirmEmail: textField(form, "confirmEmail"),
    businessName: textField(form, "businessName"),
    phone: textField(form, "phone"),
    whatYouSell: textField(form, "whatYouSell"),
    website: textField(form, "website"),
    facebook: textField(form, "facebook"),
    instagram: textField(form, "instagram"),
    otherSocial: textField(form, "otherSocial"),
    agree: checked(form, "agree"),
    promotion: checked(form, "promotion"),
    extraBadge: checked(form, "extraBadge"),
    spots: textField(form, "spots"),
  });
  if (!text.ok) return text;

  const photos: PromenadePhoto[] = [];
  let total = 0;
  for (const slot of PHOTO_SLOTS) {
    const read = await readPhoto(form, slot.name, slot.label);
    if (!read.ok) return read;
    if (!read.photo) continue;
    const size = Buffer.byteLength(read.photo.base64, "base64");
    total += size;
    photos.push(read.photo);
  }
  if (photos.length > MAX_PHOTOS) {
    return { ok: false, field: "photos", error: "You can add up to 4 photos." };
  }
  if (total > MAX_PHOTO_TOTAL_BYTES) {
    return {
      ok: false,
      field: "photos",
      error: "Those photos are too big together. Please remove one.",
    };
  }

  return { ok: true, value: { ...text.value, photos } };
}

const SCRIPT_CODES: Record<string, { message: string; status: number }> = {
  unauthorized: { message: "Applications aren't open yet.", status: 503 },
  not_configured: { message: "Applications aren't open yet.", status: 503 },
  header_mismatch: {
    message: "Applications aren't open yet. The sheet headers need to match the form.",
    status: 503,
  },
  folder_unavailable: { message: "Applications aren't open yet.", status: 503 },
  email_failed: {
    message:
      "We saved your application but could not send the email. Please email shaunsmith@conington.org so we know it arrived.",
    status: 502,
  },
  sheet_failed: {
    message: "We couldn't save that application. Please try again.",
    status: 502,
  },
};

export async function submitPromenadeApplication(application: PromenadeSubmission): Promise<void> {
  if (!promenadeApplicationsOpen()) {
    throw new PromenadeError("Applications aren't open yet.", 503);
  }

  const scriptUrl = envValue("PROMENADE_SCRIPT_URL");
  let response: Response;
  try {
    response = await fetch(scriptUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        secret: envValue("PROMENADE_SCRIPT_SECRET"),
        sheetId: envValue("PROMENADE_SHEET_ID"),
        photosFolderId: envValue("PROMENADE_PHOTOS_FOLDER_ID"),
        application: {
          firstName: application.firstName,
          lastName: application.lastName,
          email: application.email,
          businessName: application.businessName,
          phone: application.phone,
          whatYouSell: application.whatYouSell,
          website: application.website,
          facebook: application.facebook,
          instagram: application.instagram,
          otherSocial: application.otherSocial,
          vendorAgreement: application.vendorAgreement,
          promotion: application.promotion,
          spots: application.spots,
          spotsLabel: application.spotsLabel,
          extraBadge: application.extraBadge,
          extraBadgeLabel: application.extraBadgeLabel,
        },
        photos: application.photos,
      }),
      signal: AbortSignal.timeout(25_000),
      redirect: "follow",
    });
  } catch (error) {
    console.error("promenade script request failed", error instanceof Error ? error.name : "error");
    throw new PromenadeError("We couldn't send that application. Please try again.", 502);
  }

  let body: { ok?: boolean; code?: string } | null = null;
  try {
    body = (await response.json()) as { ok?: boolean; code?: string };
  } catch {
    body = null;
  }

  if (!response.ok || !body || body.ok !== true) {
    const mapped = body?.code ? SCRIPT_CODES[body.code] : undefined;
    if (mapped) throw new PromenadeError(mapped.message, mapped.status);
    throw new PromenadeError("We couldn't send that application. Please try again.", 502);
  }
}
