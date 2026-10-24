import { MAX_PHOTO_BYTES } from "@/lib/promenade-fields";

const START_EDGE = 1600;
const START_QUALITY = 0.8;

const WRONG_TYPE = "We can't use that photo. Please choose a JPG or PNG.";
const CANT_OPEN = "We can't open that photo. Please choose a JPG or PNG.";
const STILL_BIG = "That photo is still too big. Please choose a different one.";

function looksLikePhoto(file: File): boolean {
  const type = (file.type || "").toLowerCase();
  const name = file.name.toLowerCase();
  if (type === "image/svg+xml" || name.endsWith(".svg")) return false;
  if (type.startsWith("image/")) return true;
  return [".heic", ".heif", ".jpg", ".jpeg", ".png", ".webp", ".gif"].some((ext) =>
    name.endsWith(ext),
  );
}

async function decode(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  try {
    const bitmap = await createImageBitmap(file);
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      close: () => bitmap.close(),
    };
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return {
        source: img,
        width: img.naturalWidth,
        height: img.naturalHeight,
        close: () => URL.revokeObjectURL(url),
      };
    } catch (error) {
      URL.revokeObjectURL(url);
      throw error;
    }
  }
}

function render(source: CanvasImageSource, sw: number, sh: number, edge: number, quality: number): Promise<Blob | null> {
  const long = Math.max(sw, sh);
  const scale = long > edge ? edge / long : 1;
  const width = Math.max(1, Math.round(sw * scale));
  const height = Math.max(1, Math.round(sh * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.resolve(null);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(source, 0, 0, width, height);
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/jpeg", quality);
  });
}

async function shrink(source: CanvasImageSource, width: number, height: number): Promise<Blob | null> {
  let edge = START_EDGE;
  let quality = START_QUALITY;
  for (let attempt = 0; attempt < 10; attempt++) {
    const blob = await render(source, width, height, edge, quality);
    if (blob && blob.size > 0 && blob.size <= MAX_PHOTO_BYTES) return blob;
    if (quality > 0.55) quality = Math.round((quality - 0.1) * 100) / 100;
    else edge = Math.round(edge * 0.8);
    if (edge < 400) return null;
  }
  return null;
}

/** Resize in the browser and re-encode as JPEG so a phone photo fits the server limit. */
export async function preparePromenadePhoto(
  file: File,
): Promise<{ ok: true; file: File } | { ok: false; error: string }> {
  if (!file.size) return { ok: false, error: WRONG_TYPE };
  if (!looksLikePhoto(file)) return { ok: false, error: WRONG_TYPE };

  let decoded: Awaited<ReturnType<typeof decode>> | null = null;
  try {
    decoded = await decode(file);
    if (!decoded.width || !decoded.height) return { ok: false, error: CANT_OPEN };
    const blob = await shrink(decoded.source, decoded.width, decoded.height);
    if (!blob) return { ok: false, error: STILL_BIG };
    const base = file.name.replace(/\.[^.]+$/, "").replace(/[^\w.-]+/g, "-") || "photo";
    return { ok: true, file: new File([blob], `${base}.jpg`, { type: "image/jpeg" }) };
  } catch {
    return { ok: false, error: CANT_OPEN };
  } finally {
    decoded?.close();
  }
}
