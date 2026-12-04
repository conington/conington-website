import { MAX_IMAGE_BYTES } from "./constants";
import { GameError } from "./errors";

export type ParsedImage = {
  mime: "image/webp" | "image/jpeg";
  bytes: Buffer;
};

const DATA_URL =
  /^data:(image\/(?:webp|jpeg));base64,([A-Za-z0-9+/=\s]+)$/;

/** Reject anything that is not a modest WebP or JPEG. */
export function parseImage(value: unknown): ParsedImage {
  if (typeof value !== "string" || value.length > 220_000) {
    throw new GameError("That drawing is too big to keep.", 413);
  }
  const match = DATA_URL.exec(value.trim());
  if (!match) {
    throw new GameError("Use a WebP or JPEG drawing.", 400);
  }
  const mime = match[1] === "image/webp" ? "image/webp" : "image/jpeg";
  const bytes = Buffer.from(match[2].replace(/\s/g, ""), "base64");
  if (bytes.length === 0) {
    throw new GameError("That drawing was empty.", 400);
  }
  if (bytes.length > MAX_IMAGE_BYTES) {
    throw new GameError("That drawing is too big to keep.", 413);
  }
  if (!looksLike(mime, bytes)) {
    throw new GameError(mime === "image/webp" ? "That didn't look like a WebP." : "That didn't look like a JPEG.", 400);
  }
  return { mime, bytes };
}

function looksLike(mime: ParsedImage["mime"], bytes: Buffer): boolean {
  if (mime === "image/jpeg") {
    return bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8;
  }
  return (
    bytes.length > 12 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP"
  );
}
