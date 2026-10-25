/**
 * Promenade vendor application fields.
 * Labels and required flags match the live Cardboard Connect form
 * (register block ldrrzeng, form ogy5acob) plus the two booth items and
 * the extra-badge item on that same page. Confirm e-mail is a match
 * check only and is not a sheet column.
 */

export const PROMENADE_AGREEMENT_URL =
  "https://conington.org/vendor-agreement/promenade";

export const MAX_PHOTOS = 4;
/** Each photo, after the browser has shrunk it. Four of these stay under the host request limit. */
export const MAX_PHOTO_BYTES = 1024 * 1024;
export const MAX_PHOTO_TOTAL_BYTES = Math.floor(3.5 * 1024 * 1024);
export const PHOTO_HELP =
  "Up to 4 photos: your logo and 3 product photos. JPG or PNG from your phone is fine; we shrink big photos for you.";

export const PHOTO_SLOTS = [
  { name: "logo", label: "Logo" },
  { name: "productPhoto1", label: "Product photo 1" },
  { name: "productPhoto2", label: "Product photo 2" },
  { name: "productPhoto3", label: "Product photo 3" },
] as const;

export type PhotoSlot = (typeof PHOTO_SLOTS)[number]["name"];

export const ALLOWED_PHOTO_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export type AllowedPhotoType = (typeof ALLOWED_PHOTO_TYPES)[number];

/** Row 1 of the review sheet. Column A is Status and is left blank on submit. */
export const PROMENADE_SHEET_HEADERS = [
  "Status",
  "First Name",
  "Last Name",
  "E-mail",
  "Business name",
  "Phone number",
  "What you sell",
  "Website",
  "Facebook",
  "Instagram",
  "Other social link",
  "Logo",
  "Product photo 1",
  "Product photo 2",
  "Product photo 3",
  "Vendor agreement",
  "Promotion",
  "Spots",
  "Extra vendor badge",
  "Submitted (Eastern)",
  "Photo links",
] as const;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type PromenadeField =
  | "firstName"
  | "lastName"
  | "email"
  | "confirmEmail"
  | "businessName"
  | "phone"
  | "whatYouSell"
  | "website"
  | "facebook"
  | "instagram"
  | "otherSocial"
  | "agree"
  | "spots"
  | "photos"
  | PhotoSlot;

export type PromenadeText = {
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
  spotsLabel: string;
  extraBadge: boolean;
  extraBadgeLabel: string;
};

export type PromenadeProblem = {
  ok: false;
  error: string;
  field: PromenadeField;
};

export function spotsLabel(spots: "1" | "2"): string {
  return spots === "1"
    ? "Outdoor Vendor Booth (1 spot) - $180. Includes 2 vendor badges."
    : "Outdoor Vendor Booth (2 spots) - $360. Two 10x10 spots side by side. Includes 4 vendor badges.";
}

export function extraBadgeLabel(extraBadge: boolean): string {
  return extraBadge ? "Yes - $50" : "No";
}

function clean(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function optionalText(
  value: string,
  field: PromenadeField,
  label: string,
  max: number,
): { ok: true; value: string } | PromenadeProblem {
  const text = clean(value);
  if (text.length > max) {
    return { ok: false, field, error: `${label} must be ${max} characters or fewer.` };
  }
  return { ok: true, value: text };
}

export function validatePromenadeText(input: {
  firstName: string;
  lastName: string;
  email: string;
  confirmEmail: string;
  businessName: string;
  phone: string;
  whatYouSell: string;
  website: string;
  facebook: string;
  instagram: string;
  otherSocial: string;
  agree: boolean;
  promotion: boolean;
  extraBadge: boolean;
  spots: string;
}): { ok: true; value: PromenadeText } | PromenadeProblem {
  const firstName = clean(input.firstName);
  if (!firstName) {
    return { ok: false, field: "firstName", error: "Enter your first name." };
  }
  if (firstName.length > 64) {
    return { ok: false, field: "firstName", error: "First name must be 64 characters or fewer." };
  }

  const lastName = clean(input.lastName);
  if (!lastName) {
    return { ok: false, field: "lastName", error: "Enter your last name." };
  }
  if (lastName.length > 64) {
    return { ok: false, field: "lastName", error: "Last name must be 64 characters or fewer." };
  }

  const email = clean(input.email).toLowerCase();
  if (!email || email.length > 128 || !EMAIL.test(email)) {
    return { ok: false, field: "email", error: "Enter a valid e-mail address." };
  }

  const confirmEmail = clean(input.confirmEmail).toLowerCase();
  if (!confirmEmail) {
    return { ok: false, field: "confirmEmail", error: "Re-enter your e-mail address." };
  }
  if (confirmEmail !== email) {
    return { ok: false, field: "confirmEmail", error: "Those e-mail addresses do not match." };
  }

  const businessName = clean(input.businessName);
  if (!businessName) {
    return { ok: false, field: "businessName", error: "Enter your business name." };
  }
  if (businessName.length > 120) {
    return {
      ok: false,
      field: "businessName",
      error: "Business name must be 120 characters or fewer.",
    };
  }

  const phone = clean(input.phone);
  const digits = phone.replace(/\D/g, "");
  if (!phone || digits.length < 7 || phone.length > 40) {
    return { ok: false, field: "phone", error: "Enter a phone number." };
  }

  const whatYouSell = input.whatYouSell.replace(/\r\n/g, "\n").trim();
  if (!whatYouSell) {
    return { ok: false, field: "whatYouSell", error: "Tell us what you sell." };
  }
  if (whatYouSell.length > 4000) {
    return {
      ok: false,
      field: "whatYouSell",
      error: "What you sell must be 4000 characters or fewer.",
    };
  }

  const website = optionalText(input.website, "website", "Website", 300);
  if (!website.ok) return website;
  const facebook = optionalText(input.facebook, "facebook", "Facebook", 300);
  if (!facebook.ok) return facebook;
  const instagram = optionalText(input.instagram, "instagram", "Instagram", 300);
  if (!instagram.ok) return instagram;
  const otherSocial = optionalText(input.otherSocial, "otherSocial", "Other social link", 300);
  if (!otherSocial.ok) return otherSocial;

  if (!input.agree) {
    return {
      ok: false,
      field: "agree",
      error: "Check the box to agree to the Promenade vendor agreement.",
    };
  }

  if (input.spots !== "1" && input.spots !== "2") {
    return { ok: false, field: "spots", error: "Choose 1 spot or 2 spots." };
  }

  return {
    ok: true,
    value: {
      firstName,
      lastName,
      email,
      businessName,
      phone,
      whatYouSell,
      website: website.value,
      facebook: facebook.value,
      instagram: instagram.value,
      otherSocial: otherSocial.value,
      vendorAgreement: "Yes",
      promotion: input.promotion ? "Yes" : "No",
      spots: input.spots,
      spotsLabel: spotsLabel(input.spots),
      extraBadge: input.extraBadge,
      extraBadgeLabel: extraBadgeLabel(input.extraBadge),
    },
  };
}

const EXT_MIME: Record<string, AllowedPhotoType> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

export function normalizePhotoType(type: string, filename: string): AllowedPhotoType | null {
  const lower = type.toLowerCase();
  const normalized = lower === "image/jpg" ? "image/jpeg" : lower;
  const fromType = (ALLOWED_PHOTO_TYPES as readonly string[]).includes(normalized)
    ? (normalized as AllowedPhotoType)
    : null;
  const ext = filename.toLowerCase().split(".").pop() || "";
  const fromExt = EXT_MIME[ext] || null;
  if (fromType && fromExt && fromType !== fromExt) return null;
  if (fromType) return fromType;
  if (normalized === "" || normalized === "application/octet-stream") return fromExt;
  return null;
}

