import { del, put } from "@vercel/blob";
import { Redis } from "@upstash/redis";

import { readRedisCredentials } from "@/lib/fall-trivia/store";
import type { PromenadeSubmission } from "@/lib/promenade-application";
import { PromenadeError } from "@/lib/promenade-error";
import type { AllowedPhotoType, PhotoSlot } from "@/lib/promenade-fields";
import { easternTimestamp } from "@/lib/promenade-time";

export { parseSinceParam } from "@/lib/promenade-time";

/**
 * Same Upstash database as the Fall Fest games. Game keys expire. These do not.
 * Photos use Vercel Blob when BLOB_READ_WRITE_TOKEN is set. The free Redis plan
 * allows a 1 MB request, so a shrunk JPEG is stored in Redis only when the
 * bytes sit comfortably under that cap.
 */
const INDEX_KEY = "promenade:index";
const APPLICATION_PREFIX = "promenade:application:";
const PHOTO_PREFIX = "promenade:photo:";

/** Raw photo bytes we will put in one Redis request. Base64 plus JSON stays under 1 MB. */
const REDIS_PHOTO_COMFORT_BYTES = 256 * 1024;

export type StoredPromenadePhoto = {
  slot: PhotoSlot;
  mimeType: AllowedPhotoType;
  url: string;
};

export type StoredPromenadeApplication = {
  id: string;
  submittedAt: string;
  submittedAtEastern: string;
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
  extraVendorBadge: "";
  photos: StoredPromenadePhoto[];
};

type SavedPhoto = StoredPromenadePhoto & {
  redisKey?: string;
};

let redisClient: Redis | null = null;

function blobConfigured(): boolean {
  return Boolean((process.env.BLOB_READ_WRITE_TOKEN || "").trim());
}

export function promenadeStorageKind(): "blob" | "redis" | "none" {
  if (!readRedisCredentials()) return "none";
  return blobConfigured() ? "blob" : "redis";
}

function redis(): Redis {
  const creds = readRedisCredentials();
  if (!creds) throw new PromenadeError("Applications aren't open yet.", 503);
  if (!redisClient) redisClient = new Redis({ url: creds.url, token: creds.token });
  return redisClient;
}

function applicationKey(id: string): string {
  return `${APPLICATION_PREFIX}${id}`;
}

function photoKey(id: string, slot: PhotoSlot): string {
  return `${PHOTO_PREFIX}${id}:${slot}`;
}

async function assertNoExpiry(client: Redis, key: string): Promise<void> {
  await client.persist(key);
  const ttl = await client.ttl(key);
  if (ttl !== -1) {
    throw new PromenadeError("We couldn't save that application. Please try again.", 502);
  }
}

function extensionFor(mimeType: AllowedPhotoType): string {
  if (mimeType === "image/png") return "png";
  if (mimeType === "image/webp") return "webp";
  if (mimeType === "image/gif") return "gif";
  return "jpg";
}

function text(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

function asPhotos(value: unknown): SavedPhoto[] {
  const parsed = typeof value === "string" ? safeJson(value) : value;
  if (!Array.isArray(parsed)) return [];
  return parsed.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const photo = item as Partial<SavedPhoto>;
    if (photo.slot !== "logo" && photo.slot !== "productPhoto1" && photo.slot !== "productPhoto2" && photo.slot !== "productPhoto3") {
      return [];
    }
    if (
      photo.mimeType !== "image/jpeg" &&
      photo.mimeType !== "image/png" &&
      photo.mimeType !== "image/webp" &&
      photo.mimeType !== "image/gif"
    ) {
      return [];
    }
    return [
      {
        slot: photo.slot,
        mimeType: photo.mimeType,
        url: typeof photo.url === "string" ? photo.url : "",
        redisKey: typeof photo.redisKey === "string" ? photo.redisKey : undefined,
      },
    ];
  });
}

function safeJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function recordFromHash(hash: Record<string, unknown>): StoredPromenadeApplication | null {
  const id = text(hash.id);
  const submittedAt = text(hash.submittedAt);
  const spots = text(hash.spots);
  if (!id || !submittedAt || (spots !== "1" && spots !== "2")) return null;
  const promotion = text(hash.promotion) === "Yes" ? "Yes" : "No";
  return {
    id,
    submittedAt,
    submittedAtEastern: text(hash.submittedAtEastern),
    firstName: text(hash.firstName),
    lastName: text(hash.lastName),
    email: text(hash.email),
    businessName: text(hash.businessName),
    phone: text(hash.phone),
    whatYouSell: text(hash.whatYouSell),
    website: text(hash.website),
    facebook: text(hash.facebook),
    instagram: text(hash.instagram),
    otherSocial: text(hash.otherSocial),
    vendorAgreement: "Yes",
    promotion,
    spots,
    spotsLabel: text(hash.spotsLabel),
    extraVendorBadge: "",
    photos: asPhotos(hash.photos).map(({ slot, mimeType, url }) => ({ slot, mimeType, url })),
  };
}

async function readSaved(id: string): Promise<{ record: StoredPromenadeApplication; photos: SavedPhoto[] } | null> {
  const hash = await redis().hgetall<Record<string, unknown>>(applicationKey(id));
  if (!hash || Object.keys(hash).length === 0) return null;
  const record = recordFromHash(hash);
  if (!record) return null;
  return { record, photos: asPhotos(hash.photos) };
}

export function photoUrlForRequest(origin: string, id: string, photo: SavedPhoto): string {
  if (photo.url) return photo.url;
  if (!photo.redisKey) return "";
  const url = new URL("/api/promenade-application/photo", origin);
  url.searchParams.set("id", id);
  url.searchParams.set("slot", photo.slot);
  return url.toString();
}

export async function listPromenadeApplications(
  sinceMs: number | null,
  origin: string,
): Promise<StoredPromenadeApplication[]> {
  const client = redis();
  const ids =
    sinceMs == null
      ? await client.zrange<string[]>(INDEX_KEY, 0, -1)
      : await client.zrange<string[]>(INDEX_KEY, `(${sinceMs}` as `(${number}`, "+inf", { byScore: true });
  const applications: StoredPromenadeApplication[] = [];
  for (const id of ids) {
    if (typeof id !== "string" || !id) continue;
    const saved = await readSaved(id);
    if (!saved) {
      await client.zrem(INDEX_KEY, id);
      continue;
    }
    if (sinceMs != null && Date.parse(saved.record.submittedAt) <= sinceMs) continue;
    applications.push({
      ...saved.record,
      photos: saved.photos.map((photo) => ({
        slot: photo.slot,
        mimeType: photo.mimeType,
        url: photoUrlForRequest(origin, id, photo),
      })),
    });
  }
  return applications;
}

export async function readPromenadePhoto(
  id: string,
  slot: string,
): Promise<{ mimeType: AllowedPhotoType; bytes: Buffer } | null> {
  const saved = await readSaved(id);
  if (!saved) return null;
  const photo = saved.photos.find((item) => item.slot === slot && item.redisKey);
  if (!photo?.redisKey) return null;
  const raw = await redis().get<string>(photo.redisKey);
  if (typeof raw !== "string" || !raw) return null;
  return { mimeType: photo.mimeType, bytes: Buffer.from(raw, "base64") };
}

async function storePhotos(id: string, application: PromenadeSubmission): Promise<SavedPhoto[]> {
  if (application.photos.length === 0) return [];
  if (blobConfigured()) return storeBlobPhotos(id, application);
  const oversized = application.photos.some((photo) => Buffer.byteLength(photo.base64, "base64") > REDIS_PHOTO_COMFORT_BYTES);
  if (oversized) {
    throw new PromenadeError("We couldn't save those photos. Please try a smaller picture.", 503);
  }
  return storeRedisPhotos(id, application);
}

async function storeBlobPhotos(id: string, application: PromenadeSubmission): Promise<SavedPhoto[]> {
  const saved: SavedPhoto[] = [];
  try {
    for (const photo of application.photos) {
      const bytes = Buffer.from(photo.base64, "base64");
      const blob = await put(`promenade/${id}/${photo.slot}.${extensionFor(photo.mimeType)}`, bytes, {
        access: "public",
        contentType: photo.mimeType,
        addRandomSuffix: true,
      });
      saved.push({ slot: photo.slot, mimeType: photo.mimeType, url: blob.url });
    }
    return saved;
  } catch (error) {
    await deleteBlobUrls(saved.map((photo) => photo.url));
    if (error instanceof PromenadeError) throw error;
    console.error("promenade photo upload failed");
    throw new PromenadeError("We couldn't save those photos. Please try again.", 502);
  }
}

async function storeRedisPhotos(id: string, application: PromenadeSubmission): Promise<SavedPhoto[]> {
  const client = redis();
  const saved: SavedPhoto[] = [];
  try {
    for (const photo of application.photos) {
      const key = photoKey(id, photo.slot);
      await client.set(key, photo.base64);
      await assertNoExpiry(client, key);
      saved.push({ slot: photo.slot, mimeType: photo.mimeType, url: "", redisKey: key });
    }
    return saved;
  } catch (error) {
    for (const photo of saved) {
      if (photo.redisKey) await client.del(photo.redisKey);
    }
    if (error instanceof PromenadeError) throw error;
    console.error("promenade photo save failed");
    throw new PromenadeError("We couldn't save those photos. Please try again.", 502);
  }
}

async function deleteBlobUrls(urls: string[]): Promise<void> {
  const httpUrls = urls.filter((url) => url.startsWith("http"));
  if (httpUrls.length === 0) return;
  try {
    await del(httpUrls);
  } catch {
    console.error("promenade photo cleanup failed");
  }
}

export type SavedPromenadeApplication = {
  id: string;
  submittedAt: string;
  applicationTtl: number;
  indexTtl: number;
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
  photos: StoredPromenadePhoto[];
};

export async function savePromenadeApplication(
  application: PromenadeSubmission,
): Promise<SavedPromenadeApplication> {
  const id = crypto.randomUUID();
  const submitted = new Date();
  const submittedAt = submitted.toISOString();
  const photos = await storePhotos(id, application);
  const client = redis();
  const key = applicationKey(id);
  try {
    await client.hset(key, {
      id,
      submittedAt,
      submittedAtEastern: easternTimestamp(submitted),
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
      extraVendorBadge: "",
      photos: JSON.stringify(photos),
    });
    await assertNoExpiry(client, key);
    const applicationTtl = await client.ttl(key);
    await client.zadd(INDEX_KEY, { score: submitted.getTime(), member: id });
    await assertNoExpiry(client, INDEX_KEY);
    const indexTtl = await client.ttl(INDEX_KEY);
    if (applicationTtl !== -1 || indexTtl !== -1) {
      throw new PromenadeError("We couldn't save that application. Please try again.", 502);
    }
    return {
      id,
      submittedAt,
      applicationTtl,
      indexTtl,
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
      photos: photos.map(({ slot, mimeType, url }) => ({ slot, mimeType, url })),
    };
  } catch (error) {
    await client.del(key);
    await client.zrem(INDEX_KEY, id);
    await deleteBlobUrls(photos.map((photo) => photo.url));
    for (const photo of photos) {
      if (photo.redisKey) await client.del(photo.redisKey);
    }
    if (error instanceof PromenadeError) throw error;
    console.error("promenade redis save failed");
    throw new PromenadeError("We couldn't save that application. Please try again.", 502);
  }
}

export async function deletePromenadeApplication(id: string): Promise<void> {
  const saved = await readSaved(id);
  const client = redis();
  if (saved) {
    await deleteBlobUrls(saved.photos.map((photo) => photo.url));
    for (const photo of saved.photos) {
      if (photo.redisKey) await client.del(photo.redisKey);
    }
  }
  await client.del(applicationKey(id));
  await client.zrem(INDEX_KEY, id);
}

export async function promenadeKeyTtl(key: string): Promise<number> {
  return redis().ttl(key);
}

export function promenadeApplicationKey(id: string): string {
  return applicationKey(id);
}

export function promenadeIndexKey(): string {
  return INDEX_KEY;
}
